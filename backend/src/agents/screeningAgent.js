const { randomUUID } = require('node:crypto');
const { AppError } = require('../utils/errors');
const { stripPII, stripContactDetails, countRedactions } = require('../utils/stripPII');
const { CandidateEvaluation, decisionForScore } = require('../schemas/screening');
const { ATS_SYSTEM_PROMPT, buildScreeningInput } = require('../prompts/atsPrompt');
const { draftInterviewInvite } = require('../tools/draftInterviewInvite');
const { pingDatabase } = require('../config/database');
const { ScreeningResult } = require('../models');

const CORRECTION = `\n\nCORRECTION
Your previous response was rejected because it did not match the required structure. Return every field, exactly three interview questions and an integer score from 0 to 100.`;

function createScreeningAgent({ env, gemini }) {
  // One evaluation, plus at most one correction if the output is structurally invalid.
  async function evaluate(run, contents) {
    const deadline = Date.now() + env.AI_TIMEOUT_MS;
    for (const systemInstruction of [ATS_SYSTEM_PROMPT, ATS_SYSTEM_PROMPT + CORRECTION]) {
      const elapsed = run.startTimer();
      run.record('MODEL_INVOKED', { name: env.GEMINI_ATS_MODEL, summary: 'Requested a structured candidate evaluation.' });
      try {
        const { data, usage } = await gemini.generateStructuredOutput({
          model: env.GEMINI_ATS_MODEL,
          systemInstruction,
          contents,
          schema: CandidateEvaluation,
          deadline,
        });
        run.addUsage(usage);
        run.record('MODEL_RESPONSE_RECEIVED', { name: env.GEMINI_ATS_MODEL, durationMs: elapsed() });
        run.record('STRUCTURED_OUTPUT_VALIDATED', { summary: 'The evaluation matches the required structure.' });
        return data;
      } catch (error) {
        run.addUsage(error.usage);
        run.record('MODEL_RESPONSE_RECEIVED', {
          name: env.GEMINI_ATS_MODEL,
          status: 'FAILED',
          durationMs: elapsed(),
          summary: error.code ?? 'INTERNAL_ERROR',
        });
        const canCorrect = error.code === 'AI_INVALID_OUTPUT' && systemInstruction === ATS_SYSTEM_PROMPT;
        if (!canCorrect) throw error;
      }
    }
  }

  async function saveScreening(run, record) {
    const elapsed = run.startTimer();
    try {
      await ScreeningResult.create(record);
    } catch (cause) {
      throw new AppError(503, 'DATABASE_ERROR', 'The screening result could not be saved.', { cause });
    }
    run.record('DATABASE_OPERATION_COMPLETED', { name: 'screening_results', durationMs: elapsed(), summary: 'Saved the screening result.' });
  }

  async function inviteCandidate(run, screening) {
    const elapsed = run.startTimer();
    run.toolInvoked('draftInterviewInvite');
    const { candidateEmail, roleTitle, interviewQuestions, screeningId } = screening;
    const outcome = await draftInterviewInvite(
      { candidateEmail, roleTitle, suggestedQuestions: interviewQuestions },
      { screeningId, traceId: run.traceId },
    );
    run.record(outcome.success ? 'TOOL_EXECUTED' : 'TOOL_FAILED', {
      name: 'draftInterviewInvite',
      status: outcome.success ? 'SUCCESS' : 'FAILED',
      durationMs: elapsed(),
      summary: outcome.success ? 'Saved a pending interview invitation. Nothing was sent.' : outcome.reason,
    });
    if (!outcome.success) return { inviteId: null, invitation: { status: 'FAILED', reason: outcome.reason } };
    if (outcome.created) run.record('INVITATION_CREATED', { name: outcome.inviteId });
    return { inviteId: outcome.inviteId, invitation: { status: outcome.status } };
  }

  return async function screenCandidate(run, { jobDescription, resumeText, candidateEmail }) {
    run.record('INPUT_VALIDATED');
    // Checked first so that an outage does not waste a paid evaluation.
    if (!(await pingDatabase())) {
      throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is currently unavailable.');
    }

    const resume = stripPII(resumeText);
    run.record('PII_SANITIZED', { summary: `Redacted ${countRedactions(resume)} personal details from the resume.` });

    const { decision: suggested, ...evaluation } = await evaluate(
      run,
      buildScreeningInput({ jobDescription: stripContactDetails(jobDescription), resumeText: resume }),
    );

    const decision = decisionForScore(evaluation.matchScore);
    if (decision !== suggested) {
      run.record('DECISION_NORMALIZED', {
        summary: `The model suggested ${suggested}; a score of ${evaluation.matchScore} means ${decision}.`,
      });
    }

    const screeningId = `SCR-${randomUUID()}`;
    const screening = { screeningId, ...evaluation, decision, model: env.GEMINI_ATS_MODEL };
    await saveScreening(run, { ...screening, traceId: run.traceId, candidateEmail });

    const invite =
      decision === 'SHORTLIST'
        ? await inviteCandidate(run, { ...screening, candidateEmail })
        : { inviteId: null, invitation: { status: 'NOT_REQUIRED' } };
    return { ...screening, ...invite };
  };
}

module.exports = { createScreeningAgent };

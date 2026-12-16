const { z } = require('zod');

const DECISIONS = ['SHORTLIST', 'HOLD', 'REJECT'];
const nonEmpty = z.string().trim().min(1);
const threeQuestions = z.array(nonEmpty).length(3);

const ScreenCandidateRequest = z.object({
  jobDescription: nonEmpty.max(20000),
  resumeText: nonEmpty.max(30000),
  candidateEmail: z.string().trim().pipe(z.email().max(254)),
});

// Field order matters: the assessment is generated before the score that rests on it.
const CandidateEvaluation = z.object({
  roleTitle: nonEmpty.max(120).describe('Job title from the job description, or "Unspecified role".'),
  reasoningStepByStep: nonEmpty.describe(
    'Assessment for the recruiter in at most 150 words: for each mandatory requirement, the resume evidence found or the lack of it.',
  ),
  matchedSkills: z.array(nonEmpty).describe('Job requirements the resume demonstrates with concrete evidence of use.'),
  missingMustHaves: z.array(nonEmpty).describe('Mandatory requirements that are absent or only claimed without evidence.'),
  matchScore: z.number().int().min(0).max(100).describe('Suitability score from the scoring framework.'),
  interviewQuestions: threeQuestions.describe('Exactly three technical questions that probe the gaps found.'),
  decision: z.enum(DECISIONS).describe('SHORTLIST for 75 or more, HOLD for 50 to 74, REJECT below 50.'),
});

const DraftInviteArguments = z.object({
  candidateEmail: z.email(),
  roleTitle: nonEmpty.max(120),
  suggestedQuestions: threeQuestions,
});

// The single authority on recommendations; the model's own choice never overrides it.
function decisionForScore(score) {
  if (score >= 75) return 'SHORTLIST';
  return score >= 50 ? 'HOLD' : 'REJECT';
}

module.exports = { ScreenCandidateRequest, CandidateEvaluation, DraftInviteArguments, decisionForScore };

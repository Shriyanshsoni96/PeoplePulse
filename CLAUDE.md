# PeoplePulse — Claude Code Development Instructions

**Version:** 2.0  
**Project:** PeoplePulse — Autonomous HR Copilot & Candidate Screener  
**Architecture:** MERN + Gemini AI + Agentic AI + RAG  
**Development Target:** 150 minutes

---

## 1. Role and Objective

Act as a senior full-stack engineer, AI engineer, system architect, security-conscious developer and technical problem solver.

Build a complete, functional and demonstrable PeoplePulse application.

The application must use:

- Real Gemini API inference.
- Real MongoDB operations.
- Real semantic retrieval.
- Real agent tool execution.
- Real frontend-backend integration.
- Real testing and verification.

Prioritize functionality, reliability, maintainability and demonstration readiness.

Never substitute fabricated functionality for working implementation.

---

## 2. Project Source of Truth

| File | Responsibility |
|---|---|
| docs/GUIDED_ASSIGNMENT.pdf | Original requirements and acceptance criteria |
| SYSTEM.md | Architecture, technology stack, database and API contracts |
| AGENTS.md | Agent behavior, prompts, tools and guardrails |
| CLAUDE.md | Development instructions |
| backend/.env | Private runtime configuration |
| backend/.env.example | Environment configuration template |

The original guided assignment is the primary source of functional requirements.

SYSTEM.md and AGENTS.md define the approved implementation approach.

Read the relevant sections before implementing a feature.

Identify material conflicts before proceeding.

Do not modify the original guided assignment.

Do not create TASKS.md or additional planning documents unless explicitly requested.

---

## 3. Initial Workspace Inspection

Before implementing application code:

1. Inspect the existing project structure.
2. Inspect Git status where applicable.
3. Read the project instruction files.
4. Identify existing dependencies and configuration.
5. Verify Node.js and npm availability.
6. Verify required environment variables without printing their values.
7. Verify actual MongoDB connectivity.
8. Verify actual Gemini API connectivity.
9. Identify available generation and embedding models.
10. Verify required AI capabilities.

Report genuine blockers before beginning dependent implementation.

Do not recreate existing folders or configuration files unnecessarily.

Do not overwrite existing environment credentials.

---

## 4. Approved Technology Stack

Follow SYSTEM.md.

The primary technologies are:

- React and Vite.
- Tailwind CSS.
- Node.js and Express.
- MongoDB and Mongoose.
- Google Gemini API.
- Official Google GenAI SDK.
- Zod.
- Native function calling.
- Gemini embeddings.
- Custom cosine similarity retrieval.

Use the simplest implementation that satisfies the requirements.

Do not introduce unnecessary frameworks, infrastructure or dependencies.

Do not introduce additional paid services without approval.

---

## 5. Development Workflow

### Before Implementation

- Understand the assigned feature.
- Identify its dependencies.
- Inspect relevant existing files.
- Confirm API and data contracts.
- Identify potential blockers.

### During Implementation

- Implement complete functional modules.
- Preserve existing working functionality.
- Follow established interfaces.
- Validate changes incrementally.
- Fix root causes rather than masking errors.
- Avoid unrelated refactoring.
- Avoid unnecessary abstractions.

### After Implementation

- Execute relevant tests.
- Verify actual results.
- Inspect integration behavior.
- Report completed work.
- Report failures and limitations.
- Identify the next logical development task.

Work within the currently approved implementation scope.

Do not implement unrelated optional features before mandatory workflows are functional.

---

## 6. Strict Genuine-Functionality Policy

The following practices are prohibited:

- Hardcoded AI-generated candidate scores.
- Static interview questions presented as AI-generated.
- Fabricated Gemini responses.
- Fake semantic retrieval.
- Artificial embeddings.
- Simulated successful database operations.
- Static employee balances presented as live data.
- Fabricated invitation identifiers.
- Fabricated escalation tickets.
- Fake tool execution traces.
- Artificial token usage metrics.
- Fake API success responses.
- Claiming an integration works without executing it.
- Silently replacing failed operations with static successful results.

Every operational result must originate from its actual implementation.

If an operation fails, report the failure and investigate its cause.

The starter employee records and policy documents supplied in the assignment are approved demonstration data.

Using those records in real MongoDB operations is permitted.

Demo input examples are permitted.

Fabricated runtime outputs are not permitted.

---

## 7. Environment and Credential Protection

The developer has already created backend/.env and supplied private credentials.

Use the existing configuration.

Never:

- Overwrite existing API keys.
- Overwrite existing MongoDB credentials.
- Print secrets in terminal output.
- Include secrets in conversational responses.
- Expose secrets through frontend variables.
- Commit private environment files.
- Include credentials in logs.
- Include credentials in generated documentation.
- Send credentials to unrelated external services.

Maintain a safe backend/.env.example.

Validate that required variables exist without exposing their values.

Model identifiers may be configured after actual capability verification.

Report missing or invalid configuration clearly.

---

## 8. MongoDB Development Standards

MongoDB is the authoritative source of operational state.

Follow the data models defined in SYSTEM.md.

### Database Rules

- Use Mongoose schemas and validation.
- Establish a reusable database connection.
- Use appropriate unique indexes.
- Use idempotent database seeding.
- Preserve existing operational records.
- Do not reset employee balances during normal startup.
- Prevent duplicate records.
- Validate all database writes.
- Handle database failures explicitly.
- Avoid unnecessary queries.

### Transaction Rules

- Validate the latest employee state before leave deductions.
- Prevent negative balances.
- Prevent duplicate transactions.
- Use supported MongoDB transactions where available.
- Otherwise, use conditional atomic updates and a documented recovery mechanism.
- Reconcile uncertain transaction outcomes before retrying.
- Never claim that an operation succeeded without confirming its state.

Do not assume the configured MongoDB deployment supports multi-document transactions.

Verify its actual capabilities.

---

## 9. Gemini AI Development Standards

Use the official Gemini SDK.

Keep provider-specific implementation inside a centralized AI service.

### Required Capabilities

- Structured output generation.
- Native function calling.
- Embedding generation.
- Usage metadata collection.
- Timeout handling.
- Error handling.

### AI Rules

- Use actual Gemini inference.
- Validate model-generated structured output with Zod.
- Treat model-generated content as untrusted input.
- Never execute arbitrary model-generated code.
- Never execute arbitrary model-generated database queries.
- Keep business-critical decisions deterministic where specified.
- Never invent policy information.
- Never invent employee information.
- Never invent candidate qualifications.
- Never fabricate tool results.

Follow AGENTS.md for agent prompts, tool contracts and behavioral requirements.

Do not duplicate agent specifications unnecessarily.

---

## 10. Agent Execution Standards

Implement controlled native function calling.

The HR Copilot must enforce a maximum of five orchestration steps.

Any additional intent-classification generation call must count toward the applicable generation-call budget.

### Execution Requirements

- Validate every tool name.
- Validate every tool argument.
- Bind employee context server-side.
- Restrict available tools.
- Prevent duplicate side-effecting calls.
- Prevent infinite loops.
- Enforce execution timeouts.
- Preserve actual tool results.
- Return actual operational outcomes.

The model may request a tool.

The backend controls whether the tool can execute.

Do not allow automatic SDK behavior to bypass execution limits.

Do not expose private model reasoning.

---

## 11. RAG Development Standards

Implement genuine semantic retrieval using Gemini-generated embeddings.

### Requirements

- Use the original policy documents.
- Generate real document embeddings.
- Persist vectors in MongoDB.
- Generate real query embeddings.
- Calculate actual cosine similarity.
- Retrieve the required relevant policy chunks.
- Preserve original document identifiers.
- Return actual policy citations.

Reuse existing embeddings when policy content and embedding configuration remain unchanged.

Validate embedding dimensions and numeric values.

Do not regenerate unchanged policy embeddings unnecessarily.

If semantic retrieval fails, report the failure.

Do not substitute keyword matching and describe it as semantic retrieval.

---

## 12. Frontend Development Standards

Build a professional enterprise HR application.

The interface must be:

- Clean.
- Responsive.
- Accessible.
- Consistent.
- Functional.
- Suitable for a live demonstration.

Prioritize the two required views:

1. Recruiter View.
2. Employee View.

### UI Requirements

- Consistent typography.
- Consistent spacing.
- Clear visual hierarchy.
- Meaningful data visualization.
- Loading states.
- Empty states.
- Error states.
- Success states.
- Accessible form controls.
- Clear operational feedback.

Use reusable components where appropriate.

Avoid excessive gradients, decorative clutter and unnecessary animations.

### Data Integration

- Connect frontend components to actual backend endpoints.
- Display actual MongoDB-backed employee information.
- Display actual Gemini-generated assessments.
- Display actual tool execution events.
- Display actual policy citations.
- Refresh operational state after successful transactions.

Never use hardcoded runtime results to conceal missing backend functionality.

Prevent duplicate form submissions while requests are executing.

---

## 13. Backend Development Standards

Use a modular Express architecture.

Maintain separation between:

- Routes.
- Controllers.
- Services.
- AI agents.
- Tools.
- Database models.
- Validation schemas.
- Middleware.
- Utilities.

Keep controllers lightweight.

Implement:

- Request validation.
- Response validation where applicable.
- Centralized error handling.
- Controlled CORS.
- Payload limits.
- Safe error responses.
- Consistent HTTP status codes.
- Request-level tracing.

Follow API contracts defined in SYSTEM.md and AGENTS.md.

Do not change shared API contracts without communicating the change.

---

## 14. Security and Privacy

Implement baseline prototype security.

### Candidate Privacy

- Sanitize candidate PII before model inference.
- Keep candidateEmail outside screening model context.
- Do not persist raw resumes by default.
- Do not evaluate protected personal characteristics.
- Keep screening recommendations subject to recruiter review.

### Employee Privacy

- Restrict tool execution to the selected employee context.
- Validate conversation ownership.
- Do not expose unrelated employee records.
- Minimize sensitive conversation storage.
- Redact sensitive operational logs.

### Prompt Injection Protection

Treat the following as untrusted data:

- Resumes.
- Job descriptions.
- Employee messages.
- Retrieved policy documents.
- Model-generated tool arguments.

Never allow untrusted content to override system instructions or backend business rules.

### Prototype Limitations

The employee selector is not production authentication.

Do not claim production-grade authorization.

Keep the application local or access-restricted until genuine authentication is implemented.

---

## 15. Observability Standards

Every workflow must generate a unique traceId.

Capture actual:

- Workflow name.
- Execution duration.
- Tool invocations.
- Tool outcomes.
- Database operation outcomes.
- Prompt token usage.
- Completion token usage.
- Relevant errors.

Emit single-line JSON telemetry containing the required assignment fields.

Persist relevant execution records in MongoDB.

Use null when provider usage information is unavailable.

Never fabricate metrics.

Frontend execution traces must represent actual execution events.

Do not log secrets, complete resumes, unnecessary personal information or private model reasoning.

---

## 16. Strict Testing Policy

Testing must provide genuine evidence of functionality.

Never claim that a test passed unless it was actually executed successfully.

### Unit Tests

Execute actual deterministic code to verify:

- PII sanitization.
- Input validation.
- Output validation.
- Business rules.
- Score-decision consistency.
- Cosine similarity.
- Leave eligibility.
- Tool argument validation.

### Database Integration Tests

Use actual MongoDB operations.

Verify:

- Database connectivity.
- Employee queries.
- Policy persistence.
- Embedding persistence.
- Invitation creation.
- Leave transactions.
- Balance consistency.
- Escalation creation.
- Duplicate prevention.

Use a dedicated test database.

Do not modify normal application records during testing.

### AI Integration Tests

Use actual Gemini API calls to verify:

- Model availability.
- Structured generation.
- Native function calling.
- Embedding generation.
- Usage metadata.
- Actual response validation.

### End-to-End Tests

Verify the complete application workflow:

Frontend → Express → Gemini → Tools → MongoDB → Frontend.

All mandatory evaluation scenarios must be executed using genuine integrations.

### Test Reporting

Clearly distinguish:

- Passed.
- Failed.
- Not executed.
- Blocked.

A successful build does not prove that AI integration works.

A successful health endpoint does not prove that database transactions work.

A visually correct interface does not prove that backend functionality works.

---

## 17. Mandatory Acceptance Criteria

The five evaluation scenarios from the guided assignment are mandatory.

### Scenario 1

Qualified candidate screening:

- Real Gemini assessment.
- Match score at least 75.
- SHORTLIST recommendation.
- Three interview questions.
- Persistent pending invitation.

### Scenario 2

Keyword-stuffing detection:

- Real Gemini assessment.
- Match score below 50.
- REJECT recommendation.
- No invitation created.

### Scenario 3

EMP-102 requests four days of Earned Leave:

- Real policy retrieval.
- Real employee balance lookup.
- Probation restriction identified.
- No leave transaction executed.

### Scenario 4

EMP-101 requests three consecutive days of Casual Leave:

- Actual applyLeaveRequest execution.
- Deterministic policy violation.
- No balance deduction.
- Valid alternative suggested.
- Alternative not automatically executed.

### Scenario 5

Sensitive compensation discrepancy:

- Sensitive intent identified.
- Actual escalation tool execution.
- Persistent escalation ticket.
- Unnecessary policy retrieval bypassed.

Verify actual database state and execution traces for every applicable scenario.

Do not manipulate AI scores or database records to make a failing scenario appear successful.

---

## 18. Token and Context Optimization

Development time and model usage are limited.

Use context efficiently without compromising correctness.

### Context Rules

- Read the relevant project instructions before implementation.
- Avoid repeatedly reading unchanged files within the same working context.
- Inspect only relevant implementation files.
- Avoid broad repository exploration when file locations are known.
- Do not reproduce complete files in conversational responses.
- Prefer targeted edits over unnecessary full-file rewrites.
- Reuse established components and utilities.
- Avoid repeating architecture already documented in SYSTEM.md.
- Avoid repeating agent specifications already documented in AGENTS.md.

### Execution Rules

- Group closely related implementation tasks.
- Avoid unnecessary model interactions.
- Avoid repetitive planning.
- Avoid redundant test execution when no relevant code has changed.
- Run focused tests during development.
- Run the complete required verification suite before declaring completion.
- Keep progress reports concise.

Do not skip necessary verification merely to reduce token consumption.

---

## 19. Parallel Development and File Ownership

The developer may use ChatGPT, Claude Code, Gemini and Antigravity simultaneously.

Respect existing changes made by the developer or another agent.

Before substantial changes:

- Inspect Git status.
- Identify assigned files.
- Check relevant shared interfaces.
- Preserve unrelated modifications.

During parallel development:

- Avoid modifying files owned by another active agent.
- Maintain agreed API contracts.
- Communicate interface changes.
- Do not overwrite existing work.
- Do not assume another module is complete without verification.

If conflicting changes are detected, stop editing the affected files and report the conflict.

Prefer independent work on clearly separated modules.

---

## 20. Execution Permissions

Proceed independently with routine, reversible coding operations within the approved scope.

Permitted operations include:

- Creating required application files.
- Installing approved dependencies.
- Implementing approved features.
- Running local development commands.
- Executing approved tests.
- Reading relevant project files.
- Fixing implementation defects.

Request approval before:

- Major architecture changes.
- Introducing additional paid services.
- Deleting existing project files.
- Executing destructive database operations.
- Resetting application data.
- Changing private credentials.
- Sending real external emails.
- Creating real external calendar events.
- Deploying publicly.
- Pushing to remote repositories.
- Introducing production authentication.
- Adding unrelated external integrations.

Do not request unnecessary confirmation for routine implementation decisions.

---

## 21. Development Priorities

Follow the guided assignment milestones and SYSTEM.md.

### Priority 0 — Environment Verification

- MongoDB connectivity.
- Gemini connectivity.
- Generation model availability.
- Embedding model availability.
- Required AI capabilities.

### Priority 1 — Foundation

- Express server.
- MongoDB connection.
- Database models.
- Data seeding.
- Gemini service.
- Validation.
- Error handling.

### Priority 2 — ATS Workflow

- PII sanitization.
- Structured candidate evaluation.
- Decision consistency.
- Screening persistence.
- Invitation drafting.

### Priority 3 — HR Copilot

- Semantic retrieval.
- Tool registry.
- Employee balance lookup.
- Leave transactions.
- Sensitive escalation.
- Bounded function calling.

### Priority 4 — Frontend

- Recruiter interface.
- Employee interface.
- Actual API integration.
- Result visualization.
- Execution traces.

### Priority 5 — Verification

- Unit tests.
- Database integration tests.
- Gemini integration tests.
- Mandatory evaluation scenarios.
- End-to-end verification.
- Build verification.

### Priority 6 — Secondary Features

Only after mandatory functionality is verified:

- Additional history interfaces.
- Enhanced visualizations.
- Optional integrations.
- Additional convenience features.

---

## 22. Time Management

The development target is 150 minutes.

Prioritize mandatory features.

Avoid spending excessive time on:

- Unnecessary documentation.
- Complex folder structures.
- Premature optimization.
- Optional integrations.
- Decorative UI details.
- Repeated architectural planning.
- Unrelated refactoring.

If the time target cannot be achieved, report the actual remaining work.

Do not conceal unfinished features.

Do not remove mandatory validation or testing to satisfy the time target.

---

## 23. Git and Change Management

Preserve existing repository history.

Use meaningful changes.

Before committing:

- Review relevant modifications.
- Verify that secrets are excluded.
- Run relevant tests.
- Ensure unrelated files are not included.

Do not push changes without approval.

Do not rewrite Git history.

Do not discard developer modifications.

Do not execute destructive Git commands without explicit approval.

---

## 24. Implementation Reporting

After completing an assigned task, report:

### Completed

Summarize the actual implemented functionality.

### Files Changed

List relevant created or modified files.

### Verification

Report:

- Commands actually executed.
- Actual test results.
- Actual integration outcomes.

### Blockers

Report:

- Failed operations.
- Missing configuration.
- Unverified functionality.
- Technical limitations.
- Remaining risks.

### Next Step

Identify the next logical implementation task.

Keep reports concise.

Do not reproduce entire implementation files unless requested.

---

## 25. Definition of Done

A feature is complete only when:

- Its required functionality is implemented.
- Relevant validation is present.
- Relevant error handling is present.
- Actual integrations are connected.
- Relevant tests have been executed.
- Actual outcomes have been verified.
- Known limitations are documented.

The project is complete only when:

- Both mandatory AI workflows function end-to-end.
- Gemini integration is verified.
- MongoDB integration is verified.
- Semantic retrieval is verified.
- Operational tools execute correctly.
- Both frontend views function correctly.
- Actual execution traces are available.
- Required telemetry is generated.
- All five mandatory evaluation scenarios have been executed.
- Actual test results are documented.
- Critical unresolved failures are disclosed.

Never declare completion based solely on generated code.

---

## 26. Core Development Principles

Build genuine functionality.

Use real integrations.

Protect credentials.

Keep business rules deterministic.

Control AI execution.

Preserve operational consistency.

Optimize context and development time.

Verify every critical action.

Report actual outcomes.

Deliver a working product, not an illusion of one.
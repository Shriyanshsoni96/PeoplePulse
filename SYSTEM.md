# PeoplePulse — System Architecture and Technical Specifications

**Version:** 2.0  
**Project:** Autonomous HR Copilot & Candidate Screener  
**Architecture:** Full-Stack MERN + Agentic AI + RAG  
**Development Budget:** 150 minutes  
**Primary Requirements:** docs/GUIDED_ASSIGNMENT.pdf

---

## 1. Product Overview

PeoplePulse is an AI-powered HR automation platform designed to streamline recruitment screening and employee self-service operations through intelligent agents, semantic policy retrieval and controlled business automation.

The application must use genuine AI inference, persistent database operations and real operational tool execution.

The application consists of two primary workflows:

1. Intelligent ATS Candidate Screener.
2. Employee Self-Service HR Copilot.

### Core Objectives

- Automate candidate resume evaluation.
- Identify demonstrated skills and missing requirements.
- Detect unsupported keyword stuffing.
- Generate targeted interview questions.
- Create persistent interview invitation records.
- Answer employee questions using company policies.
- Retrieve employee leave balances.
- Execute valid leave transactions.
- Escalate sensitive HR matters.
- Visualize actual agent tool execution.
- Monitor AI usage, latency and workflow performance.

---

## 2. Project Source of Truth

| File | Responsibility |
|---|---|
| docs/GUIDED_ASSIGNMENT.pdf | Original requirements, milestones and evaluation criteria |
| SYSTEM.md | Technical architecture and implementation specifications |
| AGENTS.md | Agent behavior, system prompts, tools and guardrails |
| CLAUDE.md | Development instructions and execution standards |
| backend/.env | Private runtime configuration |
| backend/.env.example | Public environment variable template |
| README.md | Setup and execution instructions |

The original guided assignment must remain unchanged.

Do not create a separate TASKS.md file.

Identify conflicting requirements before implementation.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React with Vite |
| Language | JavaScript |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui where appropriate |
| Icons | Lucide React |
| Backend | Node.js and Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Runtime AI Provider | Google Gemini API |
| AI SDK | @google/genai |
| AI Orchestration | Native function calling |
| Structured Validation | Zod |
| Embeddings | Gemini Embedding API |
| RAG | Custom semantic retrieval |
| Vector Similarity | Cosine similarity |
| Vector Persistence | MongoDB |
| State Management | React built-in state |
| Environment Management | dotenv |
| API Communication | REST and JSON |
| Testing | Vitest or Node.js test runner |
| API Verification | Postman or HTTP requests |
| Version Control | Git |

### Engineering Constraints

- Use the configured MongoDB database.
- Use the configured Gemini API.
- Do not substitute fake AI responses.
- Do not substitute fake database operations.
- Avoid unnecessary external frameworks.
- Do not introduce additional paid services without approval.
- Keep architecture modular but practical.
- Prioritize mandatory functionality over optional complexity.

---

## 4. High-Level System Architecture

```text
                         PEOPLEPULSE
                              |
                       React Frontend
                              |
                +-------------+-------------+
                |                           |
         Recruiter View              Employee View
                |                           |
                +-------------+-------------+
                              |
                          REST API
                              |
                       Express Backend
                              |
                    Validation Middleware
                              |
          +-------------------+-------------------+
          |                                       |
     ATS Controller                        HR Controller
          |                                       |
     Screening Agent                       HR Copilot Agent
          |                                       |
          +-------------------+-------------------+
                              |
                       Gemini AI Service
                              |
              +---------------+---------------+
              |                               |
       Structured Output               Function Calling
              |                               |
        Zod Validation                  Agent Runner
              |                         MAX_STEPS = 5
              |                               |
              +---------------+---------------+
                              |
                        Tool Registry
                              |
              +---------------+---------------+
              |                               |
         RAG Service                   Business Services
              |                               |
              +---------------+---------------+
                              |
                           Mongoose
                              |
                           MongoDB
                              |
                     Persistent Collections
                              |
                    Observability and Logs
```

The frontend must communicate exclusively with the backend.

The frontend must never communicate directly with Gemini using private API credentials.

---

## 5. Repository Architecture

```text
PeoplePulse/
|
|-- CLAUDE.md
|-- AGENTS.md
|-- SYSTEM.md
|-- README.md
|-- package.json
|-- .gitignore
|
|-- docs/
|   `-- GUIDED_ASSIGNMENT.pdf
|
|-- frontend/
|   |-- package.json
|   |-- index.html
|   |-- vite.config.js
|   |
|   `-- src/
|       |-- main.jsx
|       |-- App.jsx
|       |-- index.css
|       |
|       |-- components/
|       |   |-- layout/
|       |   |-- recruiter/
|       |   |-- employee/
|       |   `-- shared/
|       |
|       |-- pages/
|       |   |-- RecruiterView.jsx
|       |   `-- EmployeeView.jsx
|       |
|       |-- services/
|       |   `-- api.js
|       |
|       |-- hooks/
|       `-- utils/
|
`-- backend/
    |-- .env
    |-- .env.example
    |-- package.json
    |
    |-- src/
    |   |-- app.js
    |   |-- server.js
    |   |
    |   |-- config/
    |   |   |-- database.js
    |   |   |-- gemini.js
    |   |   `-- env.js
    |   |
    |   |-- models/
    |   |-- routes/
    |   |-- controllers/
    |   |-- agents/
    |   |-- prompts/
    |   |-- services/
    |   |-- tools/
    |   |-- schemas/
    |   |-- middleware/
    |   |-- utils/
    |   |
    |   `-- data/
    |       |-- mockHrData.js
    |       `-- seed.js
    |
    |-- scripts/
    |   |-- verifyMongoDB.js
    |   |-- verifyGemini.js
    |   `-- verifyEmbeddings.js
    |
    `-- tests/
```

This is an organizational blueprint.

Do not create unnecessary empty files or excessive abstractions merely to reproduce the proposed directory structure.

Preserve existing environment files and credentials.

---

## 6. Environment Configuration

Use the existing backend/.env file.

Required variables:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

MONGODB_URI=
MONGODB_DB_NAME=peoplepulse

AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=
GEMINI_EMBEDDING_MODEL=

MAX_AGENT_STEPS=5
AI_TIMEOUT_MS=30000
```

### Environment Rules

- Never overwrite existing credentials.
- Never print credential values.
- Never expose credentials through API responses.
- Never commit private environment files.
- Validate required configuration during startup.
- Keep model identifiers configurable.
- Verify actual model availability before selecting model identifiers.
- Keep MAX_AGENT_STEPS fixed at five for assignment compliance.

Frontend configuration:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Only public frontend configuration may use VITE-prefixed variables.

---

## 7. Database Architecture

### 7.1 Database Configuration

Database engine: MongoDB.

Database name:

```text
peoplepulse
```

Use Mongoose for:

- Database connectivity.
- Schema definitions.
- Data validation.
- Query execution.
- Index management.
- Persistent state management.

The application must connect to the MongoDB URI already supplied by the developer.

Support both MongoDB Atlas and local MongoDB through configuration.

### 7.2 Database Collections

| Collection | Responsibility |
|---|---|
| employees | Employee profiles and leave balances |
| policy_documents | Original company policies |
| policy_chunks | Policy excerpts and embeddings |
| screening_results | Candidate evaluation records |
| interview_invites | Pending interview invitations |
| leave_requests | Employee leave transactions |
| hr_escalations | HR escalation tickets |
| conversations | Employee conversation history |
| workflow_logs | Execution traces and usage metrics |

Store token usage and latency within workflow_logs instead of introducing an unnecessary separate metrics collection.

---

## 8. MongoDB Data Models

### 8.1 Employee Model

```javascript
{
  employeeId: String,
  name: String,
  role: String,
  department: String,
  onProbation: Boolean,

  leaveBalance: {
    CL: Number,
    EL: Number
  },

  createdAt: Date,
  updatedAt: Date
}
```

Constraints:

- employeeId must be unique.
- Leave balances must be non-negative.
- Employee records must be initialized from the original assignment dataset.
- Leave balances may only be modified through authorized business services.

### 8.2 Policy Document Model

```javascript
{
  documentId: String,
  title: String,
  content: String,
  contentHash: String,
  createdAt: Date,
  updatedAt: Date
}
```

Constraints:

- documentId must be unique.
- Preserve the original policy content.
- Use contentHash to identify document changes.
- Do not regenerate embeddings unnecessarily.

### 8.3 Policy Chunk Model

```javascript
{
  chunkId: String,
  documentId: String,
  title: String,
  content: String,
  embedding: [Number],
  embeddingModel: String,
  contentHash: String,
  createdAt: Date,
  updatedAt: Date
}
```

Constraints:

- chunkId must be unique.
- Every chunk must reference an existing policy document.
- Embeddings must originate from the configured Gemini embedding model.
- Reindex documents when content or embedding model changes.
- Validate vector dimensions before similarity calculations.

### 8.4 Screening Result Model

```javascript
{
  screeningId: String,
  traceId: String,
  candidateEmail: String,
  roleTitle: String,

  matchScore: Number,
  reasoningStepByStep: String,
  matchedSkills: [String],
  missingMustHaves: [String],
  interviewQuestions: [String],

  decision: String,
  inviteId: String,

  model: String,
  createdAt: Date
}
```

Constraints:

- screeningId must be unique.
- Match score must be between zero and 100.
- Interview questions must contain exactly three items.
- Decision must be SHORTLIST, HOLD or REJECT.
- Store only necessary candidate information.
- Do not persist raw resumes by default.
- Do not store private model reasoning.

### 8.5 Interview Invitation Model

```javascript
{
  inviteId: String,
  screeningId: String,
  candidateEmail: String,
  roleTitle: String,
  suggestedQuestions: [String],

  subject: String,
  message: String,

  status: String,

  createdAt: Date,
  updatedAt: Date
}
```

Initial status:

```text
PENDING
```

An invitation record represents a real internal draft.

It does not represent an email that has been sent or a calendar event that has been scheduled.

### 8.6 Leave Request Model

```javascript
{
  requestId: String,
  employeeId: String,
  leaveType: String,
  days: Number,
  startDate: Date,

  previousBalance: Number,
  remainingBalance: Number,

  status: String,
  traceId: String,

  createdAt: Date
}
```

Constraints:

- requestId must be unique.
- leaveType must be CL or EL.
- days must be a positive integer.
- startDate must be valid.
- Successful requests must correspond to actual employee balance updates.
- Failed transactions must not reduce employee balances.

### 8.7 HR Escalation Model

```javascript
{
  ticketId: String,
  employeeId: String,
  topic: String,
  summary: String,

  status: String,
  traceId: String,

  createdAt: Date,
  updatedAt: Date
}
```

Initial status:

```text
ESCALATED
```

Create a genuine MongoDB record for each successful escalation.

Do not claim that a human HR representative received a notification unless a real notification integration confirms delivery.

### 8.8 Conversation Model

```javascript
{
  conversationId: String,
  employeeId: String,

  messages: [
    {
      role: String,
      content: String,
      traceId: String,
      createdAt: Date
    }
  ],

  createdAt: Date,
  updatedAt: Date
}
```

Rules:

- Maintain separate conversations for each employee.
- Bound conversation history sent to Gemini.
- Do not accept client-generated tool results as authoritative history.
- Minimize storage of sensitive conversation content.
- Do not persist private model reasoning.

### 8.9 Workflow Log Model

```javascript
{
  traceId: String,
  workflow: String,
  status: String,

  latencyMs: Number,
  promptTokens: Number,
  completionTokens: Number,

  toolsInvoked: [String],

  executionTrace: [
    {
      step: Number,
      type: String,
      name: String,
      status: String,
      durationMs: Number,
      summary: String
    }
  ],

  errorCode: String,
  createdAt: Date
}
```

Record actual execution data.

Never fabricate telemetry.

---

## 9. Database Initialization and Seeding

Use the exact employee records and policy documents from the guided assignment.

Required employee records:

| Employee ID | Name | Department | Probation | CL | EL |
|---|---|---|---|---:|---:|
| EMP-101 | Aarav Sharma | Engineering | No | 3 | 10 |
| EMP-102 | Meera Nair | Product | Yes | 2 | 0 |

Required policy documents:

- DOC-LEAVE
- DOC-HYBRID
- DOC-TRAVEL

### Seeding Rules

- Seed missing records only.
- Use idempotent database initialization.
- Do not create duplicate employee records.
- Do not overwrite existing leave balances during normal startup.
- Do not replace existing operational records.
- Generate embeddings only for missing or changed policy content.
- Provide a documented seed command.

Expected command:

```bash
npm run seed
```

The original assignment dataset is legitimate demonstration data.

Using it in a real MongoDB database is required for the prototype and does not constitute fake database functionality.

---

## 10. Gemini AI Integration

### 10.1 AI Service

Create a centralized Gemini service.

Required capabilities:

```javascript
generateStructuredOutput()
generateWithTools()
generateEmbedding()
verifyConnection()
```

Use the official Gemini SDK.

Keep provider-specific implementation details isolated from controllers and business services.

### 10.2 Model Selection

The generation model must support:

- Structured output.
- Native function calling.
- Reliable instruction following.
- Usage metadata where available.

The embedding model must support:

- Document embeddings.
- Query embeddings.
- Compatible vector dimensions.

Select models based on actual availability to the configured API key.

Do not assume model availability.

### 10.3 AI Responsibilities

Gemini is responsible for:

- Understanding job descriptions.
- Analyzing sanitized resumes.
- Evaluating candidate qualifications.
- Identifying unsupported keyword claims.
- Generating interview questions.
- Understanding employee intent.
- Selecting authorized tools.
- Generating semantic embeddings.
- Interpreting tool results.
- Producing grounded responses.
- Identifying sensitive HR matters.

### 10.4 Deterministic Backend Responsibilities

Gemini must not directly control:

- Database writes.
- Employee balance calculations.
- Leave eligibility.
- Transaction validation.
- Tool authorization.
- Unique identifier generation.
- Execution step limits.
- Score-to-decision consistency.
- Telemetry generation.

These operations must be controlled by backend code.

---

## 11. Intelligent ATS Architecture

### 11.1 Endpoint

```http
POST /api/screen-candidate
```

### 11.2 Input

```json
{
  "jobDescription": "Job requirements",
  "resumeText": "Candidate resume",
  "candidateEmail": "candidate@example.com"
}
```

### 11.3 Execution Pipeline

```text
Receive Request
       |
Validate Input
       |
Remove Candidate PII
       |
Send Sanitized Content to Gemini
       |
Generate Structured Evaluation
       |
Validate Response with Zod
       |
Enforce Score-Decision Consistency
       |
Persist Screening Result
       |
Is Candidate Shortlisted?
       |
       +-- Yes --> Draft Invitation
       |                 |
       |           Persist Invitation
       |
       +-- No ---> Skip Invitation
       |
Record Workflow Trace
       |
Return Actual Result
```

### 11.4 Required Structured Output

```json
{
  "reasoningStepByStep": "Evidence-based assessment summary",
  "matchScore": 85,
  "matchedSkills": ["React", "JavaScript"],
  "missingMustHaves": ["Automated testing"],
  "interviewQuestions": [
    "Question 1",
    "Question 2",
    "Question 3"
  ],
  "decision": "SHORTLIST"
}
```

The values above illustrate the response structure only.

Runtime values must be generated through genuine Gemini evaluation.

### 11.5 Decision Rules

| Score | Recommendation |
|---|---|
| 75–100 | SHORTLIST |
| 50–74 | HOLD |
| 0–49 | REJECT |

The decision must remain a recruiter-review recommendation.

Do not automatically perform irreversible hiring actions.

### 11.6 Invitation Execution

For shortlisted candidates:

- Invoke draftInterviewInvite.
- Generate an invitation identifier.
- Create an invitation draft.
- Persist the invitation in MongoDB.
- Associate the invitation with its screening result.
- Return the actual invitation identifier.

Prevent duplicate invitation creation for the same screening operation.

---

## 12. Employee HR Copilot Architecture

### 12.1 Endpoint

```http
POST /api/hr-copilot
```

### 12.2 Input

```json
{
  "employeeId": "EMP-101",
  "message": "Employee request",
  "conversationId": "Optional conversation identifier"
}
```

### 12.3 Execution Pipeline

```text
Employee Request
       |
Validate Employee Context
       |
Load Relevant Conversation History
       |
Understand Intent Using Gemini
       |
Sensitive HR Matter?
       |
       +-- Yes --> Escalation Tool
       |
       +-- No ---> Bounded Agent Loop
                         |
                    Gemini Tool Call
                         |
                    Validate Arguments
                         |
                    Execute Actual Tool
                         |
                    Return Tool Result
                         |
                    Continue or Finish
       |
Persist Relevant Conversation
       |
Record Execution Trace
       |
Return Grounded Response
```

### 12.4 Agent Execution Rules

- Maximum five orchestration steps.
- Use actual Gemini function calling.
- Validate every tool request.
- Restrict tools to authorized operations.
- Prevent repeated side-effecting calls.
- Stop execution safely when the limit is reached.
- Do not fabricate tool responses.
- Preserve actual database state if AI response generation fails.

Detailed prompts and behavioral specifications are defined in AGENTS.md.

---

## 13. Operational Tool Architecture

### Tool Registry

| Tool | Responsibility | Connected Resource |
|---|---|---|
| draftInterviewInvite | Create pending interview draft | MongoDB |
| searchHrPolicies | Semantic policy retrieval | Gemini Embeddings and MongoDB |
| getEmployeeLeaveBalance | Retrieve current employee information | MongoDB |
| applyLeaveRequest | Validate and execute leave transaction | MongoDB |
| escalateToHrPartner | Create escalation ticket | MongoDB |

### Tool Execution Requirements

Every tool must provide:

- Tool name.
- Tool description.
- Input validation schema.
- Authorized execution function.
- Structured success response.
- Structured failure response.
- Execution telemetry.

The backend must execute tools.

Gemini may request a tool but must never execute arbitrary database operations.

---

## 14. Leave Transaction Consistency

Leave transactions must enforce deterministic business rules.

Required checks:

- Employee exists.
- Employee context is valid.
- Leave type is supported.
- Requested days are positive.
- Start date is valid.
- Available balance is sufficient.
- Casual Leave does not exceed two consecutive days.
- Employees on probation cannot request Earned Leave.
- Earned Leave exceeding three days requires seven days of advance notice.
- Employee explicitly requested the transaction.

### Database Consistency

Prefer MongoDB transactions when the configured deployment supports them.

Otherwise, implement conditional atomic balance updates with an idempotent request identifier and a documented recovery mechanism for leave-record persistence.

Do not assume standalone MongoDB supports multi-document transactions.

Never claim multi-document atomicity when the configured database does not provide it.

### Successful Transaction

- Validate business rules.
- Deduct the correct leave balance.
- Persist the leave request.
- Return the actual updated balance.
- Record the execution event.

### Failed Transaction

- Return a structured policy violation.
- Preserve the original employee balance.
- Do not report success.
- Allow the agent to suggest a valid alternative.
- Require a separate employee request before executing an alternative transaction.

---

## 15. RAG Architecture

### 15.1 Knowledge Base

Use the exact policy documents supplied in the guided assignment.

Do not invent additional company policies.

### 15.2 Indexing Pipeline

```text
Load Original Policy Documents
              |
Persist Policy Documents in MongoDB
              |
Split into Meaningful Chunks
              |
Generate Real Gemini Embeddings
              |
Validate Embedding Dimensions
              |
Persist Chunks and Vectors
              |
Semantic Index Available
```

### 15.3 Retrieval Pipeline

```text
Employee Query
       |
Generate Query Embedding
       |
Load Relevant Stored Vectors
       |
Calculate Cosine Similarity
       |
Rank Policy Chunks
       |
Retrieve Top Two Relevant Chunks
       |
Return Original Excerpts and Document IDs
       |
Provide Grounded Context to Gemini
```

### 15.4 Retrieval Requirements

- Use genuine Gemini-generated embeddings.
- Persist document vectors in MongoDB.
- Use compatible embedding models.
- Preserve original policy excerpts.
- Preserve document identifiers.
- Retrieve only relevant context.
- Avoid unnecessary embedding generation.
- Handle embedding failures explicitly.

For the small assignment dataset, calculate cosine similarity in the backend.

MongoDB Atlas Vector Search is not required for the initial implementation.

Do not substitute keyword matching and describe it as semantic retrieval.

If embedding generation fails, report the actual failure.

---

## 16. REST API Architecture

### Core Endpoints

| Method | Endpoint | Responsibility |
|---|---|---|
| GET | /api/health | Backend availability |
| GET | /api/health/readiness | Database and AI readiness |
| POST | /api/screen-candidate | Candidate evaluation |
| POST | /api/hr-copilot | Employee AI assistance |
| GET | /api/employees | Demo employee selector |
| GET | /api/employees/:employeeId | Employee profile and balance |
| GET | /api/screening-results | Previous screening records |
| GET | /api/screening-results/:screeningId | Individual assessment |
| GET | /api/interview-invites | Pending invitation records |
| GET | /api/employees/:employeeId/leave-requests | Employee leave history |
| GET | /api/conversations/:conversationId | Employee conversation history |
| GET | /api/workflows/:traceId | Workflow execution trace |

History endpoints are secondary to the two mandatory AI workflows.

Implement them after the core workflows are functional if development time is limited.

### Standard Success Response

```json
{
  "success": true,
  "traceId": "Actual trace identifier",
  "data": {}
}
```

For candidate screening, preserve the assignment's required evaluation fields at the top level of the response.

### Standard Error Response

```json
{
  "success": false,
  "traceId": "Actual trace identifier",
  "error": {
    "code": "ERROR_CODE",
    "message": "Safe error description"
  }
}
```

### HTTP Status Codes

| Code | Purpose |
|---|---|
| 200 | Successful operation |
| 201 | Resource created |
| 400 | Invalid request |
| 404 | Resource not found |
| 409 | State or transaction conflict |
| 413 | Payload too large |
| 429 | Rate limit exceeded |
| 500 | Internal error |
| 502 | AI provider failure |
| 503 | Required service unavailable |

A handled business-policy violation may return HTTP 200 with a valid conversational explanation.

---

## 17. Frontend Architecture

### 17.1 Application Layout

Create a unified enterprise HR application with two primary views:

- Recruiter View.
- Employee View.

Use shared navigation and application components.

### 17.2 Recruiter View

Required functionality:

- Job description input.
- Resume text input.
- Candidate email input.
- Candidate analysis action.
- Loading and error states.
- Match score visualization.
- Screening recommendation.
- Matched skills.
- Missing requirements.
- Assessment explanation.
- Three generated interview questions.
- Interview invitation status.
- Actual invitation identifier.
- Agent execution trace.
- Processing time.

Secondary functionality:

- Previous screening history.
- Candidate assessment details.
- Pending invitation history.
- Demo input examples.

Demo examples may provide input data only.

They must never provide fabricated AI results.

### 17.3 Employee View

Required functionality:

- Employee selector.
- Employee profile.
- Department information.
- Probation status.
- Actual Casual Leave balance.
- Actual Earned Leave balance.
- AI chat interface.
- Policy citations.
- Actual tool execution timeline.
- Leave transaction results.
- HR escalation confirmation.
- Loading and error states.

Secondary functionality:

- Conversation history.
- Previous leave requests.
- Suggested employee questions.

Refresh employee balances after successful leave transactions.

### 17.4 Frontend Layout

```text
+----------------------------------------------------------+
| PeoplePulse             Recruiter View | Employee View   |
+----------------------------------------------------------+
|                                                          |
|                  Active Workflow                         |
|                                                          |
|  Main Interaction Area          Results / Agent Activity |
|                                                          |
+----------------------------------------------------------+
| Backend Status | AI Status | Workflow Information        |
+----------------------------------------------------------+
```

### 17.5 Design System

Use a professional enterprise SaaS visual language.

- Neutral background.
- White content surfaces.
- Slate or navy typography.
- Indigo or blue primary accent.
- Green success indicators.
- Amber warning indicators.
- Red error indicators.
- Consistent spacing.
- Accessible contrast.
- Responsive layouts.
- Meaningful loading states.
- Clear data visualization.

Use reusable components where appropriate.

Avoid unnecessary animations, excessive gradients and decorative elements that reduce usability.

### 17.6 State Management

Use React built-in state management.

- useState for local interaction state.
- useEffect for synchronization where appropriate.
- Custom hooks for reusable API operations.

Do not introduce Redux unless a genuine requirement arises.

MongoDB remains the authoritative source of operational state.

---

## 18. Authentication and Authorization Scope

For the initial guided-assignment prototype, use the provided employee selector and separate recruiter and employee views.

This is a demonstration mechanism, not production authentication.

Rules:

- Validate employee identifiers.
- Bind operational tool execution to the selected employee context.
- Prevent cross-employee conversation access within the application workflow.
- Do not expose unrelated employee records to Gemini.
- Clearly document the absence of production identity verification.

Do not introduce JWT authentication or external identity providers before approval.

The application must remain local or otherwise access-restricted until genuine authentication and authorization are implemented.

---

## 19. External Connector Scope

The mandatory prototype uses real internal database-backed operational tools.

Potential external integrations:

| Integration | Purpose |
|---|---|
| Gmail | Send interview invitations |
| Google Calendar | Schedule interviews |
| n8n | External workflow automation |
| HRMS | Employee system integration |

These integrations require separate approval and configuration.

Do not implement simulated external integrations and present them as functional.

A pending interview invitation in MongoDB is not a sent email.

An escalation record in MongoDB is not proof of human notification.

---

## 20. Security Architecture

Implement:

- Server-side credential management.
- Environment variable validation.
- Zod request validation.
- MongoDB schema validation.
- Controlled CORS.
- Request payload limits.
- Deterministic candidate PII sanitization.
- Prompt injection protection.
- Authorized tool execution.
- Employee context validation.
- Safe error handling.
- Sensitive log redaction.

### Data Privacy

- Do not send unnecessary candidate identifiers to Gemini.
- Keep candidateEmail outside the screening model context.
- Do not store raw resumes by default.
- Do not log sensitive employee conversations.
- Do not expose private model reasoning.
- Do not expose API keys or database credentials.
- Use demonstration data for testing.

Treat all user messages, resumes, job descriptions and retrieved documents as untrusted data.

---

## 21. Observability Architecture

Generate a unique trace identifier for every workflow request.

Capture:

- Workflow name.
- Execution status.
- Processing duration.
- Actual prompt token usage.
- Actual completion token usage.
- Invoked tools.
- Tool execution status.
- Policy violations.
- Database operation outcomes.
- Relevant error codes.

Required telemetry format:

```json
{
  "traceId": "Actual trace identifier",
  "workflow": "ATS_SCREENING",
  "latencyMs": 1250,
  "promptTokens": 450,
  "completionTokens": 180,
  "toolsInvoked": [
    "draftInterviewInvite"
  ]
}
```

Numeric values above are illustrative.

Runtime telemetry must reflect actual execution.

Emit single-line JSON logs and persist relevant workflow records in MongoDB.

Use null for unavailable provider usage metadata.

Never generate artificial token counts, latency measurements or execution events.

---

## 22. Genuine Testing Policy

All reported testing must represent actual executed verification.

### Prohibited Practices

- Hardcoded candidate evaluation responses.
- Fake Gemini responses presented as live AI output.
- Fake semantic retrieval results.
- Simulated successful database writes.
- Artificial tool execution traces.
- Fabricated token usage.
- Claiming unexecuted tests passed.
- Hiding API or database failures.
- Replacing failed live operations with static success responses.

### Testing Environment

Use a dedicated test database, such as:

```text
peoplepulse_test
```

Do not modify normal application records during automated testing.

Use the configured MongoDB server with a separate test database.

### Unit Tests

Execute real deterministic code for:

- PII sanitization.
- Input validation.
- Score-decision consistency.
- Cosine similarity.
- Leave eligibility.
- Balance validation.
- Probation restrictions.
- Advance-notice restrictions.
- Tool argument validation.

### Database Tests

Verify actual MongoDB operations:

- Database connectivity.
- Employee creation.
- Employee retrieval.
- Policy persistence.
- Embedding persistence.
- Invitation creation.
- Leave balance updates.
- Leave transaction persistence.
- Escalation creation.
- Failed transaction state preservation.

### AI Integration Tests

Execute actual Gemini API calls to verify:

- Generation model availability.
- Structured response generation.
- Function calling.
- Embedding generation.
- Usage metadata.
- Invalid response handling.

### End-to-End Tests

Verify the complete interaction:

```text
Frontend
   |
Express API
   |
Gemini AI
   |
Tool Execution
   |
MongoDB
   |
Actual Response
   |
Frontend Result
```

The five mandatory assignment scenarios must be verified against genuine Gemini and MongoDB integrations.

Record actual outcomes.

Report failures honestly.

---

## 23. Mandatory Acceptance Scenarios

### Scenario 1 — Qualified Candidate

Verify:

- Actual Gemini candidate evaluation.
- Match score at least 75.
- SHORTLIST recommendation.
- Exactly three generated interview questions.
- Persistent screening record.
- Persistent pending invitation record.

### Scenario 2 — Keyword Stuffing

Verify:

- Actual Gemini analysis of unsupported keyword claims.
- Match score below 50.
- REJECT recommendation.
- No invitation creation.

### Scenario 3 — RAG and Tool Chaining

EMP-102 requests four days of Earned Leave.

Verify:

- Actual semantic policy retrieval.
- Actual employee database query.
- Probation restriction identified.
- Leave request refused.
- No leave transaction executed.
- Employee balance remains unchanged.

### Scenario 4 — Tool Self-Correction

EMP-101 requests three consecutive days of Casual Leave with a valid start date.

Verify:

- Actual policy retrieval.
- Actual leave balance query.
- applyLeaveRequest invocation.
- Deterministic policy violation.
- No balance modification.
- Alternative of two CL and one EL suggested.
- Alternative not executed automatically.

### Scenario 5 — Sensitive Escalation

Employee reports an offer letter salary discrepancy.

Verify:

- Sensitive intent identified.
- Direct escalation tool execution.
- Persistent escalation ticket.
- Actual ticket identifier returned.
- Unnecessary policy retrieval bypassed.

---

## 24. Development Execution Strategy

### Phase 0 — Environment Verification

Before application development:

- Inspect existing project files.
- Verify Node.js and npm.
- Verify MongoDB connectivity.
- Verify Gemini API connectivity.
- Identify available generation models.
- Identify available embedding models.
- Verify required AI capabilities.
- Report genuine blockers.

Do not overwrite backend/.env.

### Phase 1 — Foundation

Implement:

- Express server.
- MongoDB connection.
- Mongoose models.
- Environment validation.
- Database seeding.
- Gemini service.
- Health endpoints.
- Error handling.

### Phase 2 — ATS Workflow

Implement:

- Candidate input validation.
- PII sanitization.
- Gemini structured evaluation.
- Zod output validation.
- Score-decision consistency.
- Screening persistence.
- Invitation drafting and persistence.

### Phase 3 — HR Copilot

Implement:

- Policy embedding generation.
- MongoDB vector persistence.
- Semantic retrieval.
- Tool registry.
- Employee balance retrieval.
- Leave transactions.
- HR escalation.
- Native function calling.
- Bounded agent loop.

### Phase 4 — Frontend

Implement:

- Shared application layout.
- Recruiter interface.
- Employee interface.
- API integration.
- Result visualization.
- Agent activity visualization.
- Error and loading states.

### Phase 5 — Verification

Execute:

- Deterministic unit tests.
- Actual MongoDB integration tests.
- Actual Gemini integration tests.
- All five mandatory evaluation scenarios.
- Frontend build verification.
- Manual end-to-end verification.

### Phase 6 — Demonstration Preparation

Prepare:

- Verified demonstration inputs.
- Actual workflow results.
- Database evidence.
- Execution logs.
- Architecture explanation.
- Known limitations.

---

## 25. Development Time Budget

| Phase | Target |
|---|---:|
| Environment verification | 10 minutes |
| Backend foundation and database | 20 minutes |
| ATS workflow | 25 minutes |
| HR Copilot and RAG | 35 minutes |
| Frontend development | 30 minutes |
| Integration and verification | 25 minutes |
| Demonstration preparation | 5 minutes |
| Total | 150 minutes |

Parallel development is permitted where file ownership and API contracts are clearly defined.

Do not sacrifice mandatory business validation to satisfy the time target.

If development exceeds the target, report the actual time taken.

---

## 26. Development Commands

Provide documented commands for:

```bash
npm install
npm run dev
npm run seed
npm run test
npm run build
```

Also provide environment verification commands or scripts for:

```text
MongoDB connectivity
Gemini connectivity
Embedding generation
```

Root development commands should simplify running the complete application.

Document the actual implemented commands in README.md.

---

## 27. Definition of Done

The application is complete only when:

- MongoDB connectivity is verified.
- Gemini connectivity is verified.
- Database schemas are implemented.
- Starter records are persisted.
- Candidate screening uses actual Gemini inference.
- Structured outputs are validated.
- Interview invitation records are persisted.
- Semantic retrieval uses actual embeddings.
- HR Copilot uses actual function calling.
- Leave transactions enforce deterministic rules.
- Employee balances reflect actual database state.
- Escalation records are persisted.
- Both frontend views are functional.
- Execution traces reflect real operations.
- Usage metrics reflect actual provider data.
- All mandatory scenarios have been executed.
- Actual test outcomes are documented.
- Known limitations are disclosed.

Do not declare completion based solely on generated code, successful compilation or a visually polished frontend.

---

## 28. Final Engineering Principles

AI interprets.

RAG grounds.

Tools execute.

MongoDB persists.

Deterministic business logic protects.

Validation verifies.

Observability explains.

Testing proves.

Build a genuine, reliable and demonstrable AI-powered product.
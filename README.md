# PeoplePulse

Autonomous HR copilot and candidate screener. React, Express, MongoDB and Gemini.

**Status:** working prototype with a recruiter workspace and an employee copilot.

## Setup

Requires Node.js 22 or later, a MongoDB replica set (Atlas works) and a Gemini API key.

```bash
npm run install:all
cp backend/.env.example backend/.env   # then fill in MONGODB_URI and GEMINI_API_KEY
npm run seed
npm run index:policies
npm run dev
```

The API runs on http://localhost:5000 and the web app on http://localhost:5173.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run the API and web app together |
| `npm run seed` | Add missing starter records. Safe to repeat: leave balances are never reset |
| `npm run index:policies` | Embed policies for search. Safe to repeat: unchanged policies are skipped |
| `npm test` | Unit tests, plus integration tests against the `peoplepulse_test` database |
| `npm run test:ai` | Live Gemini tests (uses API quota) |
| `npm --prefix backend run eval:screening` | Score synthetic candidates with real Gemini calls (uses API quota) |
| `npm --prefix backend run eval:copilot` | Run the HR scenarios with real Gemini calls, resetting balances in `peoplepulse_test` only |
| `MONGODB_DB_NAME=peoplepulse_test npm run dev` | Run the app on the test database, to try leave requests without touching the demo balances (Bash syntax) |
| `npm run build` | Build the web app |
| `npm run verify:mongo` | Check MongoDB connectivity and transactions |
| `npm run verify:gemini` | Check Gemini generation, function calling and embeddings |

## Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | The API process is running |
| `GET /api/health/readiness` | MongoDB and Gemini status; 503 if either is unavailable |
| `GET /api/employees` | Employee names, roles and departments |
| `GET /api/employees/:employeeId` | One employee, with probation status and leave balances |
| `POST /api/screen-candidate` | Screen a resume. Body: `jobDescription`, `resumeText`, `candidateEmail` |
| `POST /api/hr-copilot` | Ask the HR copilot. Body: `employeeId`, `message`, optional `conversationId` |

Readiness reports the last known Gemini status and when it was checked. When that is out of date it looks up model metadata, which never generates content.

## Prototype assumptions

The company policies do not say the following. They are decisions made for this prototype, not official policy:

- Leave cannot start in the past.
- Leave cannot overlap leave that is already approved.
- Every calendar day counts as a leave day, including weekends.
- Leave is submitted only if the employee's message contains a date, or the previous exchange named that exact start date. Otherwise the server refuses the submission and the copilot asks.
- "Today" is the current date in India (Asia/Kolkata).
- The two-day Casual Leave limit applies to each request, as the policy is worded, so two back-to-back requests are allowed.

## Time limits

One AI workflow may take up to 30 seconds (`AI_TIMEOUT_MS`). A single Gemini attempt is abandoned after 12 seconds (`AI_ATTEMPT_TIMEOUT_MS`) and retried if time remains.

## Limitations

- Screening results are advice for a recruiter. Interview invitations are saved drafts; nothing is sent.
- Personal details are removed from resumes by pattern matching, which can miss unusual formats.
- The employee selector is for demonstration, not authentication. The API listens on localhost only.
- If Node has only loopback DNS servers, the API uses public DNS (8.8.8.8, 1.1.1.1) for its own process.

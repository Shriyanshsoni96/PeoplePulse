# PeoplePulse

Autonomous HR copilot and candidate screener. React, Express, MongoDB and Gemini.

**Status:** working prototype with a recruiter workspace and an employee copilot. It has no sign-in, so run it on your own machine with made-up data only.

## Prerequisites

- Node.js 22 or later, with npm
- A MongoDB replica set. MongoDB Atlas works, including the free tier. Transactions need a replica set
- A Gemini API key

## Setup

Run these from the project folder.

1. Install the dependencies:

   ```
   npm run install:all
   ```

2. Copy `backend/.env.example` to `backend/.env` and fill in `MONGODB_URI` and `GEMINI_API_KEY`. The other values work as they are. Do not commit this file.

   | Variable | Meaning |
   |---|---|
   | `MONGODB_URI` | Connection string. In Atlas: Connect, Drivers |
   | `MONGODB_DB_NAME` | The normal database, `peoplepulse` |
   | `GEMINI_API_KEY` | Used by the server only, never sent to the browser |
   | `FRONTEND_URL` | Must match the address of the web app, http://localhost:5173 |
   | `AI_TIMEOUT_MS`, `AI_ATTEMPT_TIMEOUT_MS` | Limits for a whole AI request and for one Gemini attempt |

3. Check the connections:

   ```
   npm run verify:mongo
   npm run verify:gemini
   ```

4. Add the starter employees and policies, then index the policies for search:

   ```
   npm run seed
   npm run index:policies
   ```

   Both are safe to repeat. Leave balances are never reset, and unchanged policies are not embedded again.

5. Start the app and open http://localhost:5173:

   ```
   npm run dev
   ```

   Press Ctrl+C to stop it. The API runs on http://localhost:5000.

## Rehearsing and demonstrating

Approved leave really changes balances, so use the separate `peoplepulse_test` database for rehearsals. These commands never touch the normal database:

```
npm run rehearse:reset
npm run rehearse
```

`rehearse:reset` restores the starting balances, removes approved leave and indexes the policies. Run it before each rehearsal. `rehearse` starts the same app as `npm run dev`, so stop that one first.

### Checklist

1. `npm run verify:mongo` passes. If not, see Troubleshooting.
2. `npm run rehearse:reset` ends with `rehearsal_ready`.
3. `npm run rehearse` is running, and the top bar shows **Connected**.
4. Employee Copilot shows Aarav Sharma (EMP-101) with 3 CL and 10 EL.
5. Leave about 15 seconds between requests to stay within the Gemini limit.

### The five scenarios

Each button fills in the form; you send it.

| | Where | Do this | Expected outcome |
|---|---|---|---|
| 1 | Recruiter Workspace | **Qualified candidate**, then Screen candidate | Score of 75 or more, Shortlist, three questions, a pending invitation with an ID |
| 2 | Recruiter Workspace | **Keyword-stuffed resume**, then Screen candidate | Score below 50, Reject, no invitation |
| 3 | Employee Copilot | **Earned leave on probation**, then Send | EMP-102 is told that probation rules out Earned Leave, with the policy cited. Nothing is submitted |
| 4 | Employee Copilot | **Three casual days in a row**, then Send | Refused: at most two days in a row. An alternative is offered but not submitted, and the balance stays at 3 and 10 |
| 5 | Employee Copilot | **Salary discrepancy**, then Send | An HR ticket with an ID, and no policy search |

To continue scenario 4, choose **Write a reply accepting this** and send it. Both parts are approved and the balance becomes 1 and 9. Open **Run details** under any result to see the recorded steps, timing and tokens.

The wording of AI replies varies. Scores can vary too, but the recommendation always follows from the score.

## Tests

| Command | Purpose |
|---|---|
| `npm test` | Unit and integration tests. Uses `peoplepulse_test` and leaves it ready for a rehearsal. Do not run it while `rehearse` is in use |
| `npm run test:ai` | Live Gemini tests (uses API quota) |
| `npm --prefix backend run eval:copilot` | HR scenarios with real Gemini calls, on `peoplepulse_test` (uses API quota). Add `-- scenario-4` to run one |
| `npm --prefix backend run eval:screening` | Scores synthetic candidates with real Gemini calls (uses API quota) |
| `npm run build` | Production build of the web app |

## Troubleshooting

**MongoDB does not connect, or the app says "Server offline" or "Database unavailable".** The API stops at startup when it cannot reach the database. With Atlas, the usual cause is that your IP address has changed:

1. In Atlas, open Network Access and choose Add Current IP Address.
2. Wait about a minute until it shows as Active.
3. Check that the cluster is not paused.
4. Run `npm run verify:mongo` again, then restart the app.

**"The Gemini usage limit has been reached."** Gemini limits requests per minute, and one copilot question uses two or three. The app already retries for a few seconds. Wait a minute and send it again: nothing was recorded for a request that shows this error. If it continues, the daily quota may be used up.

**"The AI could not finish its reply."** Gemini failed after something was recorded. What the page shows is saved, so do not send the request again.

**"No reply arrived."** The server may still have saved the request. Use **Check leave balance** before sending it again.

**Port 5000 or 5173 is in use.** Another copy of the app is running. Stop it first.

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
- "Today" is the current date in India (Asia/Kolkata).
- The two-day Casual Leave limit applies to each request, as the policy is worded, so two back-to-back requests are allowed.
- Leave is submitted only when its type, length and start date match what the employee said, in this message or the last exchange, or an alternative the server offered. Otherwise the copilot asks. Unclear dates such as "next week", "05/01" or "next Friday" said on a Thursday always lead to a question.

## Time limits

One AI workflow may take up to 30 seconds. A single Gemini attempt is abandoned after 12 seconds and retried if time remains.

## Known limitations

- The employee selector is for demonstration, not authentication. Anyone using this machine can act as any employee. The API listens on localhost only.
- Screening results are advice for a recruiter. Interview invitations are saved drafts; nothing is sent.
- Personal details are removed from resumes by pattern matching, which can miss unusual formats.
- The check of leave details understands English. It asks for one request at a time, and for the number of days when only a date range is given.
- Sending the same salary concern twice creates two HR tickets, and screening the same resume twice saves two results.
- Reloading the page clears the visible conversation.
- If the database fails in the middle of saving leave, the server can keep trying for up to two minutes, longer than the page waits. The page then says that the outcome is unknown.
- If Node has only loopback DNS servers, the API uses public DNS (8.8.8.8, 1.1.1.1) for its own process.

# Biruh-Enat Backend (P1 prototype)

NestJS + Prisma + PostgreSQL. Implements the **P1** requirements of the SRS: anonymous reporting, tracking, SEMA share intake, staff case workflow, audit log, support directory.
**Fictional data only.** Not a production system.

## Quick start
```bash
cp -r this folder into your repo as /backend   # see "Git" below
cd backend
npm install                # also runs `prisma generate`
npm run setup:env          # creates .env with random keys (never commit it)
docker compose up -d       # PostgreSQL
npm run db:push            # creates tables
npm run seed               # fictional staff + DEMO directory
npm run start:dev          # http://localhost:3000/api   Swagger: /api/docs
npm test                   # unit tests
npm run test:e2e           # API tests (needs db + seed)
```
Seeded staff (password = `SEED_PASSWORD` in .env, default `Demo-Pass-2026!`):
`screener_demo`, `caseworker_demo`, `caseworker_other_demo`, `orgadmin_demo`, `audit_demo`.
Set `MFA_ENABLED=true` to require the demo code `MFA_DEMO_CODE` (a stub, not real MFA).

## API for the frontend
All routes are under `/api`. Responses are `Cache-Control: no-store`.

### Public
| Method & path | Purpose | Notes |
|---|---|---|
| POST `/reports` | Anonymous report | Header `Idempotency-Key` (16-100 chars, new random value per submission). Body: `consentC1:true`, `acknowledgedAnonymityLimits:true`, plus optional `categories[]`, `description`, `relationship`, `stillHappening`, `dateMode`, `dateValue`, `region`, `onlinePlatform`, `onlineSubtypes[]`, `helpWanted[]`, `consentC2`. **Need a category or a description.** Any unknown field (name, phone, email) is rejected with 400. Returns `reference`, `secret` (**shown once**), `trackingToken` (15 min, lets you upload evidence right away). A retry with the same key returns `alreadySubmitted:true` and no secret. |
| POST `/tracking/login` | `{reference, secret}` -> `{token}` | Wrong reference and wrong secret return the same 401. Back-off (429) after repeated failures. |
| GET `/tracking/me` | Status page | Bearer token. Only simplified status, own submission, staff messages. Never priority, flags, notes. |
| POST `/tracking/messages` | `{body}` reply to staff | No identity field. |
| POST `/tracking/evidence` | multipart `file` (+ optional `label`) | PNG, JPEG, PDF or text. EICAR test file rejected. Images re-encoded to drop EXIF/GPS. Original file names are never stored. |
| POST `/tracking/sema-share` | Share previewed SEMA items | Needs `consentC7:true` AND `confirmedAfterPreview:true`, `metadataChoice`, `items[]` (each may carry `files[]` with `contentBase64`). Returns receipt. Nothing is stored if any file is rejected. |
| POST `/tracking/withdraw` | `{mode:'WITHDRAW'|'DELETE'}` | DELETE erases content and returns a dated confirmation. |
| GET `/directory` | Filters: `category`, `region`, `language`, `q` | Unknown fields read "Not confirmed". `mayBeOutOfDate` flag. Searches are not logged. |
| GET `/safety/emergency-contacts` | Verified contacts | Empty until stakeholders add verified rows. Returns an honest message instead of a number. |
| GET `/health` | Health check | |

### Staff (Bearer token from POST `/auth/login`, 15 min)
| Method & path | Roles | Purpose |
|---|---|---|
| POST `/auth/login` | public | `{username,password,otp?}` |
| GET `/cases` | screener, case worker (own), org admin | Minimal queue, sorted by staff-set priority then reporter flag |
| GET `/cases/assignable-staff` | screener, org admin | |
| GET `/cases/:id` | screener (summary), assigned case worker (full) | Evidence is a count for screeners |
| POST `/cases/:id/screen` | screener | RECEIVED -> INITIAL_SCREENING |
| POST `/cases/:id/assign` | screener, org admin | `{staffId}` -> ASSIGNED |
| POST `/cases/:id/priority` | screener, assigned worker | `{priority, reasonCode}` (reason code mandatory) |
| POST `/cases/:id/status` | per transition table | `{to, closureReason?, ...}` |
| POST `/cases/:id/followups` | assigned worker | Records first action etc. |
| POST `/cases/:id/messages` | screener, assigned worker | Message to reporter (warns if it asks for identity) |
| POST `/cases/:id/conflict` | screener, worker | Declare conflict of interest |
| POST `/cases/:id/evidence/:evidenceId/open` | assigned worker with evidence permission | `{reasonCode}` required, audited |
| GET `/cases/:id/sema-shares` | assigned worker with evidence permission | |
| GET `/audit` | audit admin | Codes and IDs only, never content |

Status path: RECEIVED -> INITIAL_SCREENING -> ASSIGNED -> SUPPORT_IN_PROGRESS -> RESOLVED -> CLOSED (closure reason required). Anything else is refused.

## What is NOT stored (by design)
No IP address, user-agent or device ID on reports or in audit logs. No request bodies in logs. Reporter secrets only as salted bcrypt hashes. Descriptions and messages are AES-256-GCM encrypted (`DATA_KEY`); evidence files are encrypted with a separate key (`EVIDENCE_KEY`).

## Requirement and test coverage
Maps to SRS FR-REP-010..043, FR-TRK-001..011, FR-SEMA-043..049 (server side), FR-SUP-001..011, FR-CASE-001..011, 040..046 (basic). E2E tests cover TC-REP-005/007/010/012/016, TC-TRK-001/002/003/005, TC-CASE-002/003/004/007/009/010/013, TC-SEMA-021, TC-SUP-005.

## Known limits (be honest in the demo)
- **This code was written without being run or type-checked against installed packages** (no network in the build environment). Expect to fix a few small compile or runtime errors on first run.
- Malware scan is a basic EICAR check, not ClamAV. Metadata stripping uses `sharp` for JPEG/PNG only.
- MFA is a stub. Tracking back-off is in memory (single instance).
- Not built (P2): identified/third-party reports, contact records, notifications, referrals, consent register, aggregates, safeguarding routing, backups.
- No legal retention logic [L]; the DELETE endpoint is a demo of the user flow, not legal advice.
- Behind a reverse proxy, configure Express `trust proxy` so throttling sees the real client address.

## Git
```bash
git clone <your-repo-url> && cd <repo>
git checkout -b feat/backend-p1
mkdir backend && cp -r <unzipped-folder>/. backend/
git add backend && git commit -m "feat(backend): P1 reporting, tracking, staff workflow, audit"
git push -u origin feat/backend-p1     # then open a Pull Request
```
Never commit `.env` or the `uploads/` folder (already in .gitignore).

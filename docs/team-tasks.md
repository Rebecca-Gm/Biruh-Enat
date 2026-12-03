# Biruh-Enat + SEMA: Team Task Plan

**Version 0.1 draft · 1 December 2026 · Team of 3 · Hackathon prototype**

> **Prototype notice.** Fictional demo data only. This plan covers building a hackathon prototype, not a production service. Items marked **[REVIEW]** need qualified review before any real use.

Reads together with: `security.md`, `security-react-implementation.md`, `test.md`, Documents 1 to 3, and the Combined Project Ideation.

---

## 1. What we are building (short)

**Biruh-Enat** helps people affected by gender-based violence (GBV), especially online abuse, to document what happened, report by choice, and connect with support.

| Part | What it is | Where data lives |
|---|---|---|
| **SEMA** | Private evidence vault in the browser: incidents, files, timeline, hashes, local PDF export | User's device only (encrypted) |
| **Reporting** | Report form, tracking by reference and secret | Server (PostgreSQL + evidence folder) |
| **Response** | Staff dashboard: screen, triage, assign, update status, audit log | Server |

**Stack:** React + TypeScript (Vite) · Dexie/IndexedDB · Web Crypto · NestJS · PostgreSQL + Prisma · Vitest · Jest + Supertest · Playwright.

**The one rule that shapes the team split:** SEMA evidence never reaches the server unless the user selects, previews and confirms (API-07). That makes SEMA nearly independent of the backend, so Person 1 can work almost alone, and the only shared contract with the backend is API-07.

---

## 2. Roles at a glance

| | **Person 1: SEMA and Crypto** | **Person 2: Backend and Database** | **Person 3: Reporting UI, Staff UI, QA and Demo** |
|---|---|---|---|
| **Main folder** | `src/sema/` | `server/` | `src/pages/`, `src/components/`, `e2e/` |
| **Owns** | Everything on the user's device | Everything on the server | Everything users and staff see on the reporting side, plus quality |
| **Biggest risk** | Crypto mistakes, lost-data edge cases | Staff access rules, audit coverage | Integration delays, overclaiming wording |
| **Docs owned** | `security-react-implementation.md` | `security.md`, API docs | `test.md`, `team-tasks.md`, demo script |
| **Tests owned** | S, V, F, H in `test.md` | A, D, X in `test.md` | W, E in `test.md`, rehearsal |
| **Demo part** | Vault, timeline, hash, share preview | Live API, audit explanation | Report, tracking, staff flow, pitch |

---

## 3. Person 1: SEMA and Crypto

### 3.1 Mission

Build the private, local-first vault so a person can document incidents without reporting anything, with encryption that really protects what is stored and honest wording about its limits.

### 3.2 Tasks

Each task lists what to build, what "done" means, and what it depends on.

| # | Task | Done when | Depends on |
|---|---|---|---|
| 1.1 | **Crypto module** (`sema/crypto.ts`): key derivation, AES-GCM seal/open, SHA-256 | Tests S-01 to S-10 pass; key is non-extractable; fresh IV per call | none |
| 1.2 | **Dexie database** (`sema/db.ts`): `meta`, `incidents`, `files` tables, ciphertext only | V-08 passes: no plaintext marker found in any table | 1.1 |
| 1.3 | **Vault context** (`VaultContext.tsx`): create, unlock, lock, in-memory key | V-01 to V-03 pass | 1.1, 1.2 |
| 1.4 | **Auto-lock**: idle timer plus lock when tab is hidden | V-04, V-05 pass; key reference dropped on lock | 1.3 |
| 1.5 | **Setup screen**: passphrase rules, passphrase-loss and monitored-device warnings | V-06, V-07, W-08 pass | 1.3 |
| 1.6 | **Incident create/edit**: optional title, platform, category, notes; date exact, approximate or "not sure" | Incident saved sealed; reopens correctly after unlock | 1.3 |
| 1.7 | **File import** (`fileCheck.ts`): signature check, 10 MB cap, hash, seal, store | F-01 to F-07 pass | 1.1, 1.6 |
| 1.8 | **Timeline view**: chronological, links incidents to files, shows hash with the "does not prove authenticity" note | Two fictional incidents show correctly; W-09 passes | 1.6, 1.7 |
| 1.9 | **Share flow** (`ShareConfirm.tsx`): select, preview, confirm, send | H-01 to H-07 pass; no network call before final confirm | 1.8, **contract C-2** |
| 1.10 | **Local PDF export**: summary from selected records only | E-02 passes; PDF lists exactly the selected items | 1.8 |
| 1.11 | **Preservation guide screen** (demo placeholder content, marked as needing review) | Shown in SEMA; labelled as demo | none |
| 1.12 | **Own tests and fixes** | All P0 S, V, F, H tests pass | all above |

### 3.3 Detailed notes

- **Passphrase and recovery:** there is no recovery. Say so before setup. Do not add a "forgot passphrase" button that implies recovery.
- **Metadata:** put titles, notes, filenames and file-to-incident links inside the sealed payload. Plain columns hold only random IDs.
- **PBKDF2 iterations:** use the production value in the app and a low value only in tests.
- **Previews:** build blob URLs from decrypted bytes with the detected MIME only, and revoke them when closing.
- **Do not write your own crypto.** Use Web Crypto only.
- **Wording:** say "encrypted on this device" about SEMA; never "secure" about the whole platform.

### 3.4 What Person 1 gives to others

| To | What | When |
|---|---|---|
| Person 3 | `DemoBanner`/design tokens agreed jointly; SEMA routes mounted in the app shell | Phase 1 |
| Person 2 | The exact API-07 payload shape (contract C-2) | Phase 1 |
| Person 3 | A short SEMA demo script (steps and what to say about the hash) | Phase 4 |

### 3.5 What Person 1 needs from others

| From | What | Why |
|---|---|---|
| Person 2 | Working API-07 (or a stub that accepts the agreed payload) | To finish task 1.9 |
| Person 3 | App shell, router, shared components | To mount SEMA screens |

---

## 4. Person 2: Backend and Database

### 4.1 Mission

Build the NestJS API and PostgreSQL schema so the reporting and staff flows work, access control is enforced on the server for every request, and every state change and sensitive read is audited.

### 4.2 Tasks

| # | Task | Done when | Depends on |
|---|---|---|---|
| 2.1 | **Schema and migrations**: 11 tables, constraints, cascades, partial unique index for one active assignee | D-01 to D-09 pass | none |
| 2.2 | **Seed script**: fictional staff, reports, assignments, blocks, services, synthetic evidence | `npm run seed` rebuilds all in under a minute | 2.1 |
| 2.3 | **Project scaffolding**: modules, validation pipe, uniform error filter, config from environment | Unknown fields rejected; errors never show stack traces (A-29) | none |
| 2.4 | **Crypto helpers**: secure random reference and secret, Argon2id/bcrypt hash, constant-time compare, signed tokens | A-12, A-47 pass | 2.3 |
| 2.5 | **API-01, API-10**: safety info and service directory | A-01, A-30 to A-32 pass | 2.1 |
| 2.6 | **API-02**: report intake with idempotency, consent rules, audit | A-02 to A-12 pass | 2.1, 2.4 |
| 2.7 | **API-03, API-04**: tracking session and view with uniform failure and throttling | A-13 to A-18, X-01, X-02 pass | 2.6 |
| 2.8 | **API-11, API-12**: staff login, simulated MFA, sessions | A-40 to A-48 pass | 2.4 |
| 2.9 | **Staff guards**: role, assignment, `case_access_blocks`, evidence permission flag; 404 for unavailable cases | X-03, X-04 pass | 2.8 |
| 2.10 | **API-13 to API-18**: queue, case, triage, assignment, status, case-worker list | A-50 to A-64 pass | 2.9 |
| 2.11 | **Audit**: write on every state change and sensitive read; **API-23** read endpoint | A-73, A-74, X-19 pass | 2.3 |
| 2.12 | **API-06, API-07**: upload with signature, size cap, random keys, checksum, simulated scan/strip; SEMA share with C-7 | A-20 to A-24, X-05, X-06 pass | 2.6 |
| 2.13 | **API-19, API-20**: evidence metadata and content (reason code, attachment, `nosniff`) | A-65 to A-70 pass | 2.9, 2.12 |
| 2.14 | **API-08, API-09**: withdrawal and deletion, files removed from disk | A-25 to A-27, D-01, D-02 pass | 2.6 |
| 2.15 | **Hardening**: throttling, `no-store`, headers, CORS, body limits | X-07, X-09, X-12, X-13, X-20 pass | 2.3 |
| 2.16 | **API-05, API-21, API-22** (stretch) | A-19, A-71, A-72 pass | 2.10 |
| 2.17 | **Own tests and fixes** | All P0 A, D, X tests pass | all above |

### 4.3 Detailed notes

- **Authorisation is always server-side.** A hidden button is not security. Every `/staff/reports/{id}/...` route checks the caller against the report.
- **Return 404, not 403,** when a report is outside the caller's scope.
- **Evidence IDOR:** in API-20, confirm that evidence `{eid}` belongs to report `{id}`.
- **Audit rows hold no sensitive text:** who, when, action, reason code only.
- **Never log:** secrets, passwords, tokens, MFA codes, descriptions, filenames.
- **Demo MFA code and token secret** come from environment variables, never committed.
- **Label simulated parts** in responses and docs: MFA, scan, strip, viewer sandbox.

### 4.4 What Person 2 gives to others

| To | What | When |
|---|---|---|
| Person 3 | **Endpoint list or OpenAPI file** (contract C-1) | Start of Phase 1 |
| Person 3 | Seed accounts and their roles | Phase 1 |
| Person 1 | API-07 (or a stub) | Phase 2 |
| Person 3 | Running API with test data | Start of Phase 3 |
| All | Reset script for the demo database | Phase 4 |

### 4.5 What Person 2 needs from others

| From | What | Why |
|---|---|---|
| Person 1 | Final share payload shape | To implement API-07 |
| Person 3 | Feedback from real integration (field names, error shapes) | To fix contract mismatches early |

---

## 5. Person 3: Reporting UI, Staff UI, QA and Demo

### 5.1 Mission

Build everything a reporter and staff member sees outside SEMA, make sure the whole prototype is honest in its wording, and own testing and the final demo.

### 5.2 Tasks

| # | Task | Done when | Depends on |
|---|---|---|---|
| 3.1 | **App shell**: router, layout, design tokens, `DemoBanner`, `QuickExit` (if kept) | Banner on every backend-connected screen (W-01) | none |
| 3.2 | **API client and mocks**: `api/client.ts` plus mock responses matching contract C-1 | UI works against mocks | C-1 |
| 3.3 | **Safety info page** | W-11 passes; no hardcoded numbers | 3.1 |
| 3.4 | **Report form**: categories, dates, consents, anonymity-limits text, clear privacy explanation | W-07 passes; validation matches API-02 | 3.2 |
| 3.5 | **Show-once secret screen** | Cannot continue until acknowledged; secret cleared from state; W-10 passes | 3.4 |
| 3.6 | **Tracking page**: reference + secret entry, status label, counts, one generic failure message | E-03, E-04 pass | 3.2 |
| 3.7 | **Service directory**: demo entries, "may be out of date" label | A-30 to A-32 shown correctly in UI | 3.2 |
| 3.8 | **Staff login and demo-MFA screens** with visible "demo code" hint | E-05 login steps work | 3.2 |
| 3.9 | **Staff queue and case view**: queue-safe fields only, flags, details | E-05 works against real API | 3.8 |
| 3.10 | **Triage, assignment and status screens**; "not available" handling for 404 | E-05, E-06, E-11 pass | 3.9 |
| 3.11 | **Evidence screens** (reporter upload, staff metadata, content with reason code) | E-08 passes | 3.9 |
| 3.12 | **Audit log view** | E-07 passes | 3.8 |
| 3.13 | **Switch from mocks to the real API** | All screens work against the running backend | Person 2 Phase 3 |
| 3.14 | **Wording review**: run the grep helper and read every screen | W-01 to W-11 pass | all UI |
| 3.15 | **Playwright end-to-end tests** | E-01 to E-12 pass (P0 first) | 3.13 |
| 3.16 | **Test coordination**: results log, defect list, P0 sweep | `test.md` section 12 criteria met | all |
| 3.17 | **Demo script, rehearsals, pitch, backup video** | Two clean timed rehearsals | all |

### 5.3 Detailed notes

- **Build against mocks first.** Do not wait for the backend.
- **One generic tracking failure message.** Do not branch the UI on 401 versus 404 for tracking.
- **Staff UI role guard is cosmetic.** The server decides.
- **No `dangerouslySetInnerHTML`.** Render descriptions as text with `pre-wrap`.
- **Wording must match reality:** simulated parts are labelled "demo" or "simulated".
- **Never use real data** in screenshots, fixtures or videos.

### 5.4 What Person 3 gives to others

| To | What | When |
|---|---|---|
| Person 2 | Contract feedback after first real calls | Phase 3 |
| All | Defect list and P0 status | Phase 4 |
| All | Demo script and rehearsal schedule | Phase 4 |

### 5.5 What Person 3 needs from others

| From | What | Why |
|---|---|---|
| Person 2 | Endpoint list (C-1), seed accounts, running API | To build and test |
| Person 1 | SEMA demo steps and wording | For the demo script |

---

## 6. Contracts: what must be agreed together

Settle these in the first working session and write them into the repo. Changes after that need all three people's agreement.

| ID | Contract | Owner | Agreed with | Contents |
|---|---|---|---|---|
| **C-1** | API contract | Person 2 | Person 3 | Endpoint list or OpenAPI: paths, methods, request and response fields (camelCase), status codes, error format |
| **C-2** | API-07 SEMA share payload | Person 1 | Person 2 | Manifest fields (`mimeType`, `sizeBytes`, `fingerprintSha256`, `clientItemId`), C-7 consent (`textVersion`), file upload format |
| **C-3** | Error format | Person 2 | Person 3 | One generic shape: status code plus short code, no internals |
| **C-4** | Auth transport | Person 2 | Person 3 | HttpOnly cookie vs bearer token, CSRF header name if cookies |
| **C-5** | Seed data | Person 2 | All | Staff usernames, roles, report states, synthetic files |
| **C-6** | Shared wording | Person 3 | All | Demo banner text, anonymity-limits text, "do not say" table |
| **C-7** | Env variables | Person 2 | All | Names only (API base URL, MFA code, token secret); real values never committed |

### 6.1 Example contract: API-07 payload (C-2) **[to confirm]**

```json
{
  "consents": { "c7": true, "textVersion": "v1", "language": "en" },
  "manifest": [
    {
      "clientItemId": "tmp-1",
      "mimeType": "image/png",
      "sizeBytes": 20480,
      "fingerprintSha256": "<hex>"
    }
  ]
}
```

Files go as multipart parts alongside the manifest. `clientItemId` is echoed in the receipt only and not stored (Document 3, section 2.4). Person 1 and Person 2 confirm the exact shape before task 1.9 starts.

---

## 7. How the work fits together

### 7.1 Dependency map

```
Person 1 (SEMA)            Person 2 (Backend)             Person 3 (UI + QA)
-----------------          ------------------             ------------------
crypto, db, vault   --\    schema, seed          --\      shell, banner, mocks
incidents, import      \   API-02,03,04,10,01     \       report form, tracking
timeline                \  staff login, guards     \      staff screens (mocks)
                         \ API-13..18, audit        \
share flow  <----- C-2 ---> API-07  <----------------\--- switch to real API
PDF export                 API-06,19,20,08,09          \   E2E tests, wording sweep
                                                        \
                    all three: P0 test sweep -> rehearsals -> demo
```

### 7.2 Phases

| Phase | Goal | Person 1 | Person 2 | Person 3 |
|---|---|---|---|---|
| **1. Setup** | Agree contracts, get skeletons running | 1.1, 1.2, 1.5; agree C-2 | 2.1, 2.2, 2.3; publish C-1 | 3.1, 3.2; review C-1 |
| **2. Core** | Core flows work alone | 1.3, 1.4, 1.6 to 1.8 | 2.4 to 2.8, 2.11 | 3.3 to 3.8 (mocks) |
| **3. Connect** | Everything talks to everything | 1.9, 1.10 | 2.9, 2.10, 2.12 to 2.14 | 3.9 to 3.13 |
| **4. Harden** | Tests, security, wording | 1.12 | 2.15, 2.17 | 3.14 to 3.16 |
| **5. Final** | Demo ready | Rehearse | Rehearse, reset script | 3.17 lead |

### 7.3 Integration points (where things can go wrong)

| Point | Risk | Prevention |
|---|---|---|
| UI vs API field names | Silent mismatches | C-1 as a shared file; Person 3 reports mismatches as soon as found |
| Error handling | UI shows raw errors | C-3; UI maps every error to a generic message |
| Auth transport | Cookies blocked by CORS or SameSite | Decide in C-4 on day 1; test early |
| API-07 | Payload drift | C-2 written down; one test fixture shared by both |
| Seed data | Tests and demo disagree | C-5; one seed script, one reset command |
| Wording | Overclaims creep in | C-6 and Person 3's sweep |

---

## 8. Working agreements

### 8.1 Git workflow

- One repository, `main` always runs.
- Branch per task: `p1/vault-unlock`, `p2/api-02`, `p3/report-form`.
- Small pull requests; **another person reviews** each one. Security-sensitive changes (crypto, guards, uploads, audit) need a review from at least one other person, ideally Person 2 for frontend crypto and Person 1 for backend crypto helpers.
- Never commit: `.env`, real secrets, real data, personal screenshots.
- Commit `.env.example` with fake values only.

### 8.2 Communication rhythm

| When | What | Who |
|---|---|---|
| Start of each work block (10 min) | What I finished, what I'm doing, what blocks me | All |
| Contract change | Post in the shared chat, update the file, get both affected owners to agree | Owner of the contract |
| End of each phase (20 min) | Integration check: run the whole path, list defects | All |
| Blocked more than 30 minutes | Ask immediately; don't wait for the next check-in | Whoever is blocked |

### 8.3 Definition of done (for any task)

- [ ] Code merged to `main` through a reviewed pull request
- [ ] Matching tests from `test.md` pass
- [ ] No secrets, real data or sensitive text in code, logs or screenshots
- [ ] Simulated features are labelled as simulated
- [ ] Wording follows the "do not say" table
- [ ] Documentation updated if behaviour or contracts changed

### 8.4 Safety rules for the whole team

- **Fictional data only.** No real survivor stories or real evidence, even for testing.
- **Do not write your own crypto.** Use vetted libraries.
- **Do not claim** "secure", "anonymous", "MFA-protected", "scanned", "tamper-proof", "legally compliant" or "deleted forever".
- **Do not invent** contacts, phone numbers or availability. Everything in the service directory is a labelled demo placeholder.
- **Anything legal, safeguarding or trauma-related is marked [REVIEW]**, not decided by the team.

---

## 9. Example: one report through the whole team

This shows how all three people's work meets in a single demo path.

1. **Person 1:** the user documents threatening messages in SEMA, with a synthetic screenshot and hash, entirely on the device.
2. **Person 1:** the user chooses to share one item; the share flow previews it and asks for confirmation. *(Contract C-2.)*
3. **Person 3:** the user fills in the report form and sees the anonymity-limits text. *(Contract C-1.)*
4. **Person 2:** API-02 stores the report, hashes the secret, writes an audit row, and returns the reference and secret once.
5. **Person 3:** the show-once screen requires acknowledgement; the tracking page then shows "received".
6. **Person 2:** staff login with the demo MFA code; queue returns only queue-safe fields; audit logs `queue.viewed`.
7. **Person 3:** staff screen shows the case, triage and assignment.
8. **Person 2:** the assignment and status endpoints enforce role, scope and blocks, and write audit rows.
9. **Person 3:** the reporter's tracking page shows the new status label.
10. **Person 3 and Person 2:** the audit log screen shows every step from the audit endpoint.

---

## 10. Risks and fallback

| Risk | Likelihood | Effect | Fallback |
|---|---|---|---|
| Backend behind schedule | Medium | UI blocked | Person 3 keeps working against mocks; Person 1 helps with audit view and throttling |
| Staff access rules buggy | Medium | Security failure in demo | Fewer roles; test X-03 and X-04 early; cut stretch features |
| Contract mismatch late | Medium | Integration delay | C-1 and C-2 fixed in Phase 1; Person 3 integrates incrementally |
| Crypto edge cases | Low | Lost-data bug | Property tests S-01 to S-10; fixed demo passphrase for rehearsal only |
| Live demo fails | Medium | Embarrassing | Recorded backup video; reset script; rehearse twice |
| Overclaiming wording | Medium | Misleading judges | Person 3's wording sweep; "do not say" table in the review checklist |

### Cut plan (in order, from Document 3)

1. Stretch features: mailbox and conflict blocks (API-05, 21, 22).
2. Staff evidence viewing (API-19, 20).
3. Withdrawal and deletion (API-08, 09).
4. Evidence upload and SEMA share (API-06, 07); SEMA stays a fully local demo.

**Never cut:** audit writes, the generic error format, `no-store` caching, the demo banner, honest wording.

---

## 11. Workload balance

Person 2 carries the most risk. If the team is uneven:

| Move | From | To |
|---|---|---|
| Audit log view (3.12) is already Person 3; keep it there | n/a | n/a |
| Throttling and security headers (2.15) | Person 2 | Person 1 once SEMA is done |
| Seed script (2.2) | Person 2 | Person 3 |
| Evidence screens (3.11) | Person 3 | Person 1 once SEMA is done |

Person 1 usually finishes SEMA earliest and is the best person to take extra tasks from Phase 3 onward.

---

## 12. Demo roles

| Part of the demo | Presenter | Support |
|---|---|---|
| Problem and idea | Person 3 | none |
| SEMA walkthrough (vault, incident, hash, share preview) | Person 1 | Person 3 clicks |
| Report, secret, tracking | Person 3 | Person 2 watches the API |
| Staff review, assign, status | Person 3 | Person 2 explains access rules |
| Audit log and honesty (what is simulated) | Person 2 | Person 1 adds limits |
| Close and next steps | Person 3 | All |

Everyone knows the "simulated" list: MFA, malware scan, metadata stripping, evidence viewer sandbox. Anyone can be asked about it.

---

## 13. Checklists

### Before first integration (end of Phase 2)

- [ ] C-1 to C-7 written in the repo
- [ ] Person 2's API runs locally with seed data
- [ ] Person 3's UI works against mocks
- [ ] Person 1's vault locks and unlocks and shows no plaintext in storage

### Before the demo (end of Phase 4)

- [ ] All P0 tests in `test.md` pass
- [ ] All P0 security tests pass, results logged
- [ ] Wording sweep complete
- [ ] Cut-plan items removed from UI and docs if dropped
- [ ] Reset script works
- [ ] Two timed rehearsals done
- [ ] Backup video recorded

---

*End of team-tasks.md. Reassign tasks if the team's skills or time change; keep the contracts in section 6 fixed.*

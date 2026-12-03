# Biruh-Enat + SEMA: Traceability Matrix

**Who builds what, mapped to SRS requirements, API contract, database, security controls and tests**

**Version 0.1 draft · 1 December 2026 · Hackathon prototype**

> **Prototype notice.** Fictional demo data only. This matrix maps a hackathon prototype, not a production service. It makes no claim of production security, privacy protection or legal compliance. Items marked **[REVIEW]** need qualified review before any real use.

**Sources:** Document 1 (API IDs API-01 to API-23), Document 2 (11 tables), Document 3 (API-database mapping and SRS IDs), `security.md`, `security-react-implementation.md`, `test.md`, `team-tasks.md`.

**Honest limit:** SRS IDs below are copied only from Document 3. Where the provided documents do not list an SRS ID (mostly SEMA's local features), the row says so instead of guessing. See section 9.

---

## 1. How to read this file

| Symbol | Meaning |
|---|---|
| **P1** | Person 1: SEMA and Crypto |
| **P2** | Person 2: Backend and Database |
| **P3** | Person 3: Reporting UI, Staff UI, QA and Demo |
| R / W / D | Reads / inserts or updates / deletes (Document 3 key) |
| **+ audit** | The operation also inserts one row in `audit_events` |
| T1 to T10 | Threat IDs from `security.md` section 2.2 |
| Task numbers | From `team-tasks.md` (1.x = P1, 2.x = P2, 3.x = P3) |
| Test IDs | From `test.md` (S, V, F, H, A, D, X, W, E) |

**Chain of traceability for every feature:**

`SRS requirement → API operation → database table(s) → security control → test → owner`

---

## 2. Master matrix: API operation by operation

### 2.1 Reporter-side operations (API-01 to API-10)

| API | Endpoint | Backend owner | UI owner | Tables (R/W/D) | SRS IDs | Security controls (`security.md`) | Threats | Tests |
|---|---|---|---|---|---|---|---|---|
| 01 | GET `/safety-info` | P2 (2.5) | P3 (3.3) | none; config file (empty contacts in demo) | FR-REP-004, FR-SUP-011, C-05 | No hardcoded numbers (6) | none | A-01, W-11 |
| 02 | POST `/reports` | P2 (2.6) | P3 (3.4, 3.5) | W `reports`, `incident_details`, `report_credentials`, `consent_records`; R `reports` (idempotency); + audit | FR-REP-010 to 015, 017, 031 to 034, 040 to 043 | 5.1 secret hashing, 5.2 intake validation, idempotency, uniform errors | T3, T7 | A-02 to A-12, X-10, X-11, X-19, W-07, W-10 |
| 03 | POST `/tracking/session` | P2 (2.7) | P3 (3.6) | R `reports`, `report_credentials`; throttle counters in memory | FR-TRK-001 to 003, FR-GEN-007 | 5.1 uniform failure, constant-time compare, throttle, signed session | T3 | A-13 to A-15, X-01, X-02, X-07, E-04 |
| 04 | GET `/tracking/report` | P2 (2.7) | P3 (3.6) | R `reports`, `incident_details`, `evidence_files` (count), `mailbox_messages` (unread count) | FR-TRK-004, 005 | 5.1 never return priority, flags, assignments, audit; `no-store` | T3, T7 | A-16 to A-18, A-28, X-09 |
| 05 | GET `/tracking/messages` (stretch) | P2 (2.16) | P3 (stretch) | R and W `mailbox_messages` (sets `is_read`) | FR-TRK-004 | Session scoped to one report | T3 | A-19 |
| 06 | POST `/tracking/evidence` | P2 (2.12) | P3 (3.11) | W `evidence_files`; file to evidence folder; + audit | FR-REP-020, 021 | 5.3 signature allowlist, size cap, random key, safe storage; scan/strip **simulated** | T5 | A-20 to A-22, X-05, X-06 |
| 07 | POST `/tracking/sema-shares` | P2 (2.12) | **P1** (1.9) | W `evidence_files` (source `sema_share`), `consent_records` (C-7); files to evidence folder; + audit | FR-SEMA-043 to 047, 049 | 5.3 as API-06; explicit share boundary (4); C-7 required | T5, T8 | A-23, A-24, H-01 to H-07, E-09 |
| 08 | POST `/tracking/withdrawal` | P2 (2.14) | P3 (see gap G-1) | R and W `reports` (`status`, `closure_reason`, `closed_at`); + audit | FR-TRK-011, FR-CASE-010 | Session scoped to one report | T3 | A-25, E-10 |
| 09 | DELETE `/tracking/report` | P2 (2.14) | P3 (see gap G-1) | D `reports` (cascades to `incident_details`, `report_credentials`, `consent_records`, `evidence_files`, `mailbox_messages`, `assignments`, `case_access_blocks`); files removed from disk; W `audit_events` | FR-TRK-011, DR-003 | Cascade; audit survives; no "deleted forever" wording (6) | T3 | A-26, A-27, D-01, D-02, E-10 |
| 10 | GET `/services` | P2 (2.5) | P3 (3.7) | R `service_entries` (hidden rows excluded) | FR-SUP-001 to 006 | Demo placeholders labelled | none | A-30 to A-32 |

### 2.2 Staff-side operations (API-11 to API-23)

| API | Endpoint | Backend owner | UI owner | Tables (R/W/D) | SRS IDs | Security controls (`security.md`) | Threats | Tests |
|---|---|---|---|---|---|---|---|---|
| 11 | POST `/staff/auth/login` | P2 (2.8) | P3 (3.8) | R `staff_accounts`; failure writes audit | FR-CASE-046 | 5.4 password hash, uniform failure, throttle | T6 | A-40 to A-42, A-47, A-48, X-07 |
| 12 | POST `/staff/auth/mfa` | P2 (2.8) | P3 (3.8) | R `staff_accounts` (roles, permission flag); success or failure writes audit; code from config | FR-CASE-046 | 5.4 MFA **simulated** (fixed demo code from env) | T6 | A-43 to A-46, X-17 |
| 13 | GET `/staff/reports` | P2 (2.10) | P3 (3.9) | R `reports`, `incident_details` (categories, relationship), `evidence_files` (exists), `assignments` (scope), `case_access_blocks`; + audit `queue.viewed` | FR-CASE-001, 004, 007 | 5.5 role, assignment scope, block check (R-3), queue-safe fields only | T4 | A-50 to A-52, X-04, E-05, E-11 |
| 14 | GET `/staff/reports/{id}` | P2 (2.10) | P3 (3.9) | R `reports`, `incident_details`, `assignments`, `staff_accounts`, `case_access_blocks`, `evidence_files` (count); + audit `case.opened` | FR-CASE-001, 007, 041 | 5.5 404 not 403, blocks regardless of role | T4 | A-53 to A-55, X-03 |
| 15 | PATCH `/staff/reports/{id}/triage` | P2 (2.10) | P3 (3.10) | R and W `reports` (priority and flag columns); + audit | FR-CASE-003, 004 | 5.5 role check | T4 | A-56, A-57 |
| 16 | POST `/staff/reports/{id}/assignment` | P2 (2.10) | P3 (3.10) | R `reports`, `staff_accounts`, `case_access_blocks`; W `assignments` (end old, insert new), `reports` (`status`); + audit | FR-CASE-006, 007, 010 | 5.5 role, block check; partial unique index (one active assignee) | T4 | A-58 to A-60, D-04 |
| 17 | PATCH `/staff/reports/{id}/status` | P2 (2.10) | P3 (3.10) | R `reports`, `assignments`; W `reports` (`status`, `closure_reason`, `closed_at`); + audit | FR-CASE-010, 011 | 5.5 assignment or role; valid transitions | T4 | A-61 to A-63, E-06 |
| 18 | GET `/staff/case-workers` | P2 (2.10) | P3 (3.10) | R `staff_accounts`, `case_access_blocks` (optional filter) | FR-CASE-007 | 5.5 role | T4 | A-64 |
| 19 | GET `/staff/reports/{id}/evidence` | P2 (2.13) | P3 (3.11) | R `evidence_files`, `assignments`, `staff_accounts` (permission); + audit | FR-CASE-040 | 5.5 evidence-permission flag, assignment scope | T4 | A-65, A-66 |
| 20 | GET `/staff/reports/{id}/evidence/{eid}/content` | P2 (2.13) | P3 (3.11) | R `evidence_files`, `assignments`, `staff_accounts`; file read from disk; W `audit_events` (with reason code) | FR-CASE-040, AC-19 | 5.5 reason code required; `eid` must belong to `id` (IDOR); 5.3 attachment + `nosniff`; viewer sandbox **simulated** | T4, T5 | A-67 to A-70, X-03, X-06 |
| 21 | POST `/staff/reports/{id}/messages` (stretch) | P2 (2.16) | P3 (stretch) | R `assignments`; W `mailbox_messages`; + audit | FR-TRK-004 | 5.5 assignment scope | T4 | A-71 |
| 22 | POST `/staff/reports/{id}/conflict-declaration` (stretch) | P2 (2.16) | P3 (stretch) | W `assignments` (`ended_at`), `case_access_blocks`; + audit | FR-CASE-006 | 5.5 block creation | T4 | A-72 |
| 23 | GET `/staff/audit-events` | P2 (2.11) | P3 (3.12) | R `audit_events`, `staff_accounts`; + audit `audit.viewed` | FR-CASE-044, AC-20 | 5.6 audit read restricted by role; insert-only by convention | T10 | A-73, A-74, X-19, E-07 |

**Applies to every operation:** uniform error format (A-29), `Cache-Control: no-store` (A-28, X-09), valid session on all `/staff/*` routes (A-75), audit rows contain no sensitive text (X-19, X-08).

---

## 3. Database mapping

All tables are owned by **P2** (tasks 2.1, 2.2). SEMA's local stores belong to **P1**.

### 3.1 Server tables (PostgreSQL, 11 tables)

| Table | Purpose | Written by | Read by | Key constraints and security notes | SRS anchors (Document 3) | Tests |
|---|---|---|---|---|---|---|
| `reports` | Core record and status machine | API-02, 08, 15, 16, 17 | API-03, 04, 08, 13 to 17 | `reference` unique and random; `idempotency_key` unique; `status`, `priority`, flags, `closure_reason`, `closed_at`; priority and flags never shown to reporters | FR-REP-010 to 015, FR-TRK-001 to 005, FR-CASE-003, 004, 010 | A-02, A-05, D-05, D-06, D-09 |
| `incident_details` | Sensitive answers, kept apart from queue-safe fields | API-02 | API-04, 13, 14 | Cascades on report delete; free text stored as text, output-encoded | FR-REP-010 to 015, FR-CASE-001 | A-02, D-01, X-10, X-11 |
| `report_credentials` | Only place the secret hash lives | API-02 | API-03 | Argon2id/bcrypt hash only; never plaintext | FR-REP-034, FR-TRK-001 to 003 | A-12, A-13 |
| `consent_records` | C-1 gating and C-7 share record | API-02, 07 | audit and checks | C-1 must be true; C-2 row only if true; C-7 with scope and text version | FR-REP-031, FR-SEMA-045 | A-02 to A-04, A-24 |
| `evidence_files` | Upload and SEMA-share metadata | API-06, 07 | API-04, 13, 14, 19, 20 | Random `object_key`; `server_checksum_sha256`; `client_fingerprint_sha256`; `scan_result`, `metadata_stripped` (simulated); file removed on delete | FR-REP-020, 021, FR-SEMA-043 to 047, FR-CASE-040 | A-20 to A-22, A-26 |
| `mailbox_messages` (stretch) | Staff-to-reporter messages | API-05, 21 | API-04, 05 | `direction` check constraint; `reporter_to_staff` kept for P2 (R-4) | FR-TRK-004 | A-19, A-71, D-07 |
| `staff_accounts` | Staff identity, roles, evidence permission | seed, admin only | API-11, 12, 14, 16, 18 to 23 | Password hash; deactivated not deleted (`RESTRICT`) | FR-CASE-046, FR-CASE-007 | A-40 to A-47, D-03 |
| `assignments` | Case-scoped access | API-16, 22 | API-13, 14, 16, 17, 19 to 22 | Partial unique index: one active assignee; cascades on report delete | FR-CASE-007, FR-CASE-010 | A-58 to A-60, D-04 |
| `case_access_blocks` (stretch) | Conflict blocks, regardless of role | API-22 | API-13, 14, 16, 18, 22 | Checked by queue and case open (R-3) | FR-CASE-006 | A-52, A-54, A-59 |
| `service_entries` | Demo support directory | seed | API-10 | `last_verified_date`; hidden flag; demo placeholders | FR-SUP-001 to 006 | A-30 to A-32 |
| `audit_events` | Who, when, what, reason code | every state-changing or access endpoint | API-23 | No FK on `record_id` (survives deletion); no sensitive text; insert-only by convention; app user without UPDATE/DELETE if possible; **not tamper-evident** | FR-CASE-044, FR-REP-032, AC-20 | A-73, A-74, D-02, D-08, X-19 |

### 3.2 Relationship and rule checks (Document 3, section 4)

| Rule | Where enforced | Owner | Test |
|---|---|---|---|
| Report children cascade on delete | Prisma schema / SQL | P2 (2.1) | D-01 |
| Everything referencing `staff_accounts` is `RESTRICT` | Schema | P2 (2.1) | D-03 |
| `audit_events.record_id` has no foreign key | Schema | P2 (2.1) | D-02 |
| One active assignee per report | Partial unique index | P2 (2.1) | D-04, A-60 |
| Idempotency key unique | Unique index | P2 (2.1) | D-05, A-05 |
| Migration builds all 11 tables from empty | Prisma migrate | P2 (2.1) | D-09 |

### 3.3 Not database tables (Document 3, section 1)

| Structure | Used by | Owner | Security note |
|---|---|---|---|
| Emergency-contact config (empty in demo) | API-01 | P2 | No hardcoded numbers |
| In-memory throttle counters | API-03, 11 | P2 | Reset on restart; not shared across instances (L-G) |
| Signed session tokens | API-03, 12 | P2 | Secret from environment |
| Evidence folder on disk | API-06, 07, 20 | P2 | Outside public path; random names |
| Demo MFA code | API-12 | P2 | From environment; labelled demo |

### 3.4 SEMA local stores (Dexie/IndexedDB, device only)

| Store | Content | Owner | Security notes | SRS | Tests |
|---|---|---|---|---|---|
| `meta` | Salt, iterations, sealed check value | P1 (1.2, 1.3) | Unique salt per vault; iteration count stored | SEMA SRS IDs not in provided docs (see 9) | V-01 to V-03 |
| `incidents` | Sealed incident payloads (title, date mode, platform, category, notes, file IDs) | P1 (1.2, 1.6) | Ciphertext only; random IDs; no plaintext metadata | same | V-08 |
| `files` | Sealed file payloads (name, mime, size, SHA-256, bytes) | P1 (1.2, 1.7) | Fresh IV per seal; hash is not proof of authenticity | same | V-08, F-06 |

Nothing in SEMA touches the server except API-07, and only after select, preview and confirm.

---

## 4. Person-by-person mapping

### 4.1 Person 1: SEMA and Crypto

| Task | What | API link | Tables / stores | SRS | Security controls | Threats | Tests |
|---|---|---|---|---|---|---|---|
| 1.1 | Crypto module | none | none | see 9 | AES-GCM, PBKDF2/Argon2, fresh IV, non-extractable key (4) | T1, T2 | S-01 to S-10 |
| 1.2 | Dexie DB, ciphertext only | none | `meta`, `incidents`, `files` | see 9 | No plaintext metadata (4) | T1 | V-08, V-09 |
| 1.3 | Vault context (create, unlock, lock) | none | `meta` | see 9 | Key in memory only; clean failure | T1, T2 | V-01 to V-03 |
| 1.4 | Auto-lock | none | none | see 9 | Idle and hidden-tab lock (4) | T1 | V-04, V-05, E-12 |
| 1.5 | Setup screen and warnings | none | none | see 9 | Passphrase-loss and monitored-device warnings | T1, T2 | V-06, V-07, W-08 |
| 1.6 | Incident create/edit | none | `incidents` | see 9 | Sealed payload | T1 | V-08, E-01 |
| 1.7 | File import | none | `files` | see 9 | Signature + size check, hash, original untouched | T5 (local), T8 | F-01 to F-07 |
| 1.8 | Timeline | none | `incidents`, `files` | see 9 | Hash note: no authenticity proof | none | W-09, E-01 |
| 1.9 | Share flow | **API-07** (contract C-2) | server `evidence_files`, `consent_records` (C-7) | FR-SEMA-043 to 047, 049 | No auto-upload; select, preview, confirm | T8 | H-01 to H-07, A-23, A-24, E-09 |
| 1.10 | Local PDF export | none | none | see 9 | Selected records only | T8 | E-02 |
| 1.11 | Preservation guide (demo content) | none | none | FR-SEMA-036 wording noted for review | Labelled as needing review | none | W-02 |
| 1.12 | Own tests | none | none | none | all of the above | all P1 | S, V, F, H P0 |

### 4.2 Person 2: Backend and Database

| Task | What | API link | Tables | SRS | Security controls | Threats | Tests |
|---|---|---|---|---|---|---|---|
| 2.1 | Schema, migrations | all | all 11 | DR-003 and others in Document 2 | Cascades, RESTRICT, partial unique index, no audit FK | T4, T10 | D-01 to D-09 |
| 2.2 | Seed script | all | all | none | Fictional data only | none | D-09, E-all |
| 2.3 | Scaffolding, validation, error filter | all | none | FR-GEN-007 (per Document 3 for tracking) | Reject unknown fields, uniform errors, env config | T7 | A-08, A-29, X-16 |
| 2.4 | Crypto helpers | 02, 03, 11, 12 | `report_credentials`, `staff_accounts` | FR-REP-034, FR-CASE-046 | Secure random, Argon2id/bcrypt, constant-time, signed tokens | T3, T6 | A-12, A-47, X-02 |
| 2.5 | Safety info, services | 01, 10 | `service_entries` | FR-REP-004, FR-SUP-001 to 006, 011, C-05 | Demo placeholders | none | A-01, A-30 to A-32 |
| 2.6 | Report intake | 02 | `reports`, `incident_details`, `report_credentials`, `consent_records` | FR-REP-010 to 015, 017, 031 to 034, 040 to 043 | Validation, idempotency, consent gating | T3 | A-02 to A-12 |
| 2.7 | Tracking | 03, 04 | `reports`, `report_credentials`, `incident_details`, `evidence_files`, `mailbox_messages` | FR-TRK-001 to 005 | Uniform failure, throttle, safe response | T3 | A-13 to A-18, X-01 |
| 2.8 | Staff login and MFA | 11, 12 | `staff_accounts` | FR-CASE-046 | Hash, throttle, simulated MFA | T6 | A-40 to A-48 |
| 2.9 | Staff guards | 13 to 23 | `staff_accounts`, `assignments`, `case_access_blocks` | FR-CASE-006, 007 | Role, assignment, block, permission flag; 404 | T4 | X-03, X-04 |
| 2.10 | Queue to case-worker list | 13 to 18 | `reports`, `incident_details`, `assignments`, `case_access_blocks`, `staff_accounts`, `evidence_files` | FR-CASE-001, 003, 004, 006, 007, 010, 011, 041 | Scope and block checks | T4 | A-50 to A-64 |
| 2.11 | Audit writes and read | all, 23 | `audit_events` | FR-CASE-044, FR-REP-032, AC-20 | Insert-only, no sensitive text | T10 | A-73, A-74, X-19 |
| 2.12 | Upload and SEMA share | 06, 07 | `evidence_files`, `consent_records` | FR-REP-020, 021, FR-SEMA-043 to 047, 049 | Signature, size, random keys, checksum | T5 | A-20 to A-24, X-05 |
| 2.13 | Evidence view | 19, 20 | `evidence_files`, `assignments`, `staff_accounts` | FR-CASE-040, AC-19 | Reason code, IDOR check, attachment, `nosniff` | T4, T5 | A-65 to A-70 |
| 2.14 | Withdrawal, deletion | 08, 09 | `reports` + cascade | FR-TRK-011, DR-003, FR-CASE-010 | Cascade, file cleanup, audit kept | T3 | A-25 to A-27, D-01, D-02 |
| 2.15 | Hardening | all | none | none | Throttle, `no-store`, headers, CORS, body limits | T3, T6, T7 | X-07, X-09, X-12, X-13, X-20 |
| 2.16 | Stretch endpoints | 05, 21, 22 | `mailbox_messages`, `assignments`, `case_access_blocks` | FR-TRK-004, FR-CASE-006 | Scope checks | T4 | A-19, A-71, A-72 |
| 2.17 | Own tests | all | all | none | all of the above | all P2 | A, D, X P0 |

### 4.3 Person 3: Reporting UI, Staff UI, QA and Demo

| Task | What | API link | Tables behind it | SRS | Security / honesty controls | Threats | Tests |
|---|---|---|---|---|---|---|---|
| 3.1 | App shell, banner | none | none | none | Demo banner everywhere (8) | none | W-01 |
| 3.2 | API client and mocks | all (contract C-1) | none | none | `no-store`, generic errors, no secrets in URLs | T7 | X-09 |
| 3.3 | Safety info page | 01 | none | FR-REP-004, FR-SUP-011, C-05 | No hardcoded numbers | none | W-11 |
| 3.4 | Report form | 02 | `incident_details`, `consent_records` | FR-REP-010 to 015, 031 to 033 | Anonymity-limits text, C-1 gating | T3 | W-07, E-03 |
| 3.5 | Show-once secret | 02 response | `report_credentials` (hash only) | FR-REP-034, 043 | Acknowledge, then clear from state | T2 | W-10, E-03 |
| 3.6 | Tracking page | 03, 04 | `reports`, counts | FR-TRK-001 to 005 | One generic failure message | T3 | E-03, E-04 |
| 3.7 | Service directory | 10 | `service_entries` | FR-SUP-001 to 006 | "May be out of date" label | none | A-30 to A-32 |
| 3.8 | Staff login, MFA screens | 11, 12 | `staff_accounts` | FR-CASE-046 | Visible "demo code" hint | T6 | E-05 |
| 3.9 | Staff queue, case view | 13, 14 | `reports`, `incident_details`, `assignments` | FR-CASE-001, 004, 007, 041 | 404 handled as "not available"; role guard cosmetic only | T4 | E-05, E-11 |
| 3.10 | Triage, assignment, status | 15, 16, 17, 18 | `reports`, `assignments` | FR-CASE-003, 004, 006, 007, 010, 011 | Server decides; UI shows only allowed actions | T4 | E-05, E-06, E-11 |
| 3.11 | Evidence screens | 06, 19, 20 | `evidence_files` | FR-REP-020, 021, FR-CASE-040 | Reason code before request; download as attachment | T4, T5 | E-08 |
| 3.12 | Audit log view | 23 | `audit_events` | FR-CASE-044, AC-20 | Role-restricted | T10 | E-07 |
| 3.13 | Switch mocks to real API | all | all | none | Contract C-1 confirmed | none | E-all |
| 3.14 | Wording review | none | none | C-06, SR-002, C-05 | "Do not say" table | none | W-01 to W-11 |
| 3.15 | Playwright E2E | all | all | none | all journeys | all | E-01 to E-12 |
| 3.16 | Test coordination | none | none | none | Results log, P0 sweep | all | all |
| 3.17 | Demo, pitch, backup video | none | none | none | "Simulated" list known by all | none | rehearsal |

---

## 5. SRS coverage by owner

Grouped by SRS ID ranges that appear in Document 3.

| SRS IDs | Topic | API | Backend (P2) | UI (P3) | SEMA (P1) |
|---|---|---|---|---|---|
| FR-REP-004, FR-SUP-011, C-05 | Safety info, no hardcoded contacts | 01 | 2.5 | 3.3 | none |
| FR-REP-010 to 015, 017 | Report content | 02 | 2.6 | 3.4 | none |
| FR-REP-031 to 034 | Consent, secret handling | 02 | 2.6 | 3.4, 3.5 | none |
| FR-REP-040 to 043 | Intake rules | 02 | 2.6 | 3.4, 3.5 | none |
| FR-REP-020, 021 | Evidence upload | 06 | 2.12 | 3.11 | none |
| FR-TRK-001 to 003, FR-GEN-007 | Tracking session | 03 | 2.7 | 3.6 | none |
| FR-TRK-004, 005 | Tracking view, no internal fields | 04, 05 | 2.7, 2.16 | 3.6 | none |
| FR-TRK-011, DR-003 | Withdrawal and deletion | 08, 09 | 2.14 | gap G-1 | none |
| FR-SEMA-043 to 047, 049 | SEMA share | 07 | 2.12 | none | 1.9 |
| FR-SEMA-036 | Electronic evidence wording | none | none | 3.14 review | 1.11 |
| FR-SUP-001 to 006 | Service directory | 10 | 2.5 | 3.7 | none |
| FR-CASE-046 | Staff authentication | 11, 12 | 2.8 | 3.8 | none |
| FR-CASE-001, 004, 007 | Queue and scope | 13, 14, 18 | 2.10 | 3.9, 3.10 | none |
| FR-CASE-003 | Triage | 15 | 2.10 | 3.10 | none |
| FR-CASE-006 | Blocks regardless of role | 13, 14, 16, 22 | 2.9, 2.10, 2.16 | 3.9 | none |
| FR-CASE-010, 011 | Assignment and status | 16, 17 | 2.10 | 3.10 | none |
| FR-CASE-040, AC-19 | Evidence viewing | 19, 20 | 2.13 | 3.11 | none |
| FR-CASE-041 | Case view | 14 | 2.10 | 3.9 | none |
| FR-CASE-044, AC-20 | Audit | 23 and all | 2.11 | 3.12 | none |

---

## 6. Security control ownership

| Control (`security.md`) | Status | Implemented by | Verified by | Tests |
|---|---|---|---|---|
| SEMA AES-GCM, key derivation, fresh IV (4) | Implemented | P1 (1.1) | P1 | S-01 to S-08 |
| SEMA ciphertext-only storage (4) | Implemented | P1 (1.2) | P1, P3 | V-08, V-09 |
| SEMA auto-lock (4) | Implemented | P1 (1.4) | P1 | V-04, V-05, E-12 |
| SEMA file checks and hashing (4) | Implemented | P1 (1.7) | P1 | F-01 to F-07, S-09 |
| Explicit share boundary (4) | Implemented | P1 (1.9) | P1, P3 | H-01 to H-07 |
| Tracking secret hash, random reference (5.1) | Implemented | P2 (2.4, 2.6) | P2 | A-12, X-02 |
| Uniform tracking failure, throttling (5.1) | Implemented (in-memory) | P2 (2.7, 2.15) | P2, P3 | A-14, A-15, X-01, E-04 |
| Intake validation, idempotency (5.2) | Implemented | P2 (2.6) | P2 | A-05 to A-10 |
| Upload allowlist, size cap, random keys (5.3) | Implemented | P2 (2.12) | P2 | A-20 to A-22, X-05, X-06 |
| Malware scan, metadata strip (5.3) | **Simulated** | P2 (2.12) | P3 wording | W-04 |
| Staff password hash, throttle (5.4) | Implemented | P2 (2.8) | P2 | A-40 to A-48 |
| Staff MFA (5.4) | **Simulated** | P2 (2.8) | P3 wording | A-43 to A-46, W-04 |
| Role, scope, block, permission checks, 404 (5.5) | Implemented | P2 (2.9, 2.10, 2.13) | P2, P3 | A-50 to A-70, X-03, X-04 |
| Evidence viewer sandbox (5.5) | **Simulated** | P2 (2.13) | P3 wording | W-04 |
| Audit writes and read (5.6) | Implemented | P2 (2.11) | P2, P3 | A-73, A-74, X-19, E-07 |
| Audit tamper-evidence (5.6) | **Not implemented** | none | P3 wording | W-05 |
| `no-store`, headers, CORS, body limits (5.7) | Implemented | P2 (2.15), P3 (frontend headers) | P2, P3 | A-28, X-09, X-12, X-13 |
| Secrets in environment (5.8) | Implemented | P2, all | P2 | X-14 |
| Logging rules (5.9) | Implemented | P2 | P2 | X-08, A-48 |
| Frontend XSS and CSP rules (React guide 10, 11) | Implemented | P3 | P3 | X-11, X-12 |
| Honest wording and demo banner (security.md 8) | Implemented | P3 (3.1, 3.14) | P3 | W-01 to W-11 |
| Encryption at rest on server | **Not implemented** | none | all (wording) | W-02 |
| Key separation, passphrase recovery, backups | **Not implemented** | none | all (wording) | W-02, W-05 |

---

## 7. Contract mapping

| Contract | What | Owner | Agreed with | APIs | Tables | Needed before task |
|---|---|---|---|---|---|---|
| **C-1** | Endpoint list or OpenAPI, field names, status codes | P2 | P3 | 01 to 23 | all | 3.2, 3.4 onward |
| **C-2** | SEMA share payload (manifest, C-7 consent, multipart files) | P1 | P2 | 07 | `evidence_files`, `consent_records` | 1.9, 2.12 |
| **C-3** | Generic error format | P2 | P3 | all | none | 3.2 |
| **C-4** | Auth transport (cookie or bearer, CSRF header) | P2 | P3 | 03, 11, 12 | none | 3.6, 3.8 |
| **C-5** | Seed data (roles, reports, files) | P2 | all | 11 to 23 | `staff_accounts`, `reports`, `assignments`, `case_access_blocks`, `evidence_files`, `service_entries` | 2.2, 3.15 |
| **C-6** | Shared wording (banner, anonymity limits, "do not say") | P3 | all | none | none | 3.1, 3.14 |
| **C-7** | Environment variable names | P2 | all | 03, 11, 12 | none | 2.3 |

---

## 8. Integration order mapped to dependencies

| Step | Dependency satisfied | Unblocks |
|---|---|---|
| Schema + seed (2.1, 2.2) | Tables exist | Every API task |
| C-1, C-3 published | Field names and errors fixed | P3 mocks and forms |
| API-02, 03, 04 (2.6, 2.7) | Reports and tracking work | Show-once and tracking UI (3.5, 3.6) |
| API-11, 12 (2.8) | Staff sessions | Staff screens (3.8 to 3.12), guards (2.9) |
| Guards (2.9) | Scope rules exist | API-13 to 18, 19, 20 |
| Audit (2.11) | Audit writes exist | Every endpoint's "done" |
| C-2 agreed | Payload fixed | API-07 (2.12) and share flow (1.9) |
| API-07 live | Share path works | E-09 |
| All P0 tests | Prototype consistent | Rehearsals |

---

## 9. Gaps and open items found while mapping

| ID | Gap or note | Effect | Suggested action | Owner |
|---|---|---|---|---|
| **G-1** | `team-tasks.md` has no UI task for **withdrawal and deletion** (API-08, 09) | Backend built with no screen; E-10 cannot run | Add to task 3.6 (tracking page) or a new task 3.6b | P3 |
| **G-2** | No UI task for **mailbox** (API-05) or **staff messages and conflict declaration** (API-21, 22) | These are stretch; fine if cut | Mark as cut with the stretch tables, or add small screens | P3 |
| **G-3** | SEMA local features (vault, timeline, hash, export) have **no SRS IDs in the documents provided**, except FR-SEMA-036 and FR-SEMA-043 to 049 | Cannot show full SRS traceability for P1's tasks | Copy the FR-SEMA IDs from the SRS into section 4.1 | P1 |
| **G-4** | Some SRS IDs appear only in Document 3 (for example DR-003, AC-19, AC-20, FR-GEN-007) | Requirement text not in these files | Check text against the SRS before the demo | All |
| **G-5** | **R-5**: audit `record_id` holds the internal UUID while FR-REP-032 says no identifiers | Interpretation risk **[REVIEW]** | Keep documented; confirm with reviewers | P2 |
| **G-6** | **R-6 / AMB-03**: lost API-02 response means a lost secret | UX **[REVIEW]** | Keep 409 explanation; show-once screen warns (3.5) | P2, P3 |
| **G-7** | **R-2**: safety-flag value history is not kept | Known limitation against FR-CASE-003 | State in the demo limits list | P2 |
| **G-8** | FR-REP-065 (minors, mandatory reporting) is **excluded** | Not built | Mention as out of scope **[REVIEW]** | P3 |
| **G-9** | AMB-01 to AMB-15 (Document 1) and Document 2 section 6.1 list deliberate deviations from the SRS | Matrix assumes these are accepted | Keep the list visible in the repo | P2 |
| **G-10** | `security.md` and the React guide assume Argon2id/bcrypt and PBKDF2 settings are team decisions | Library choice not fixed in the documents | Record the chosen libraries in C-7 or a decisions file | P1, P2 |

---

## 10. Effect of the cut plan on this matrix

| Cut step (Document 3) | Tables dropped | Endpoints dropped | Tasks removed | Tests removed |
|---|---|---|---|---|
| 1. Stretch features | `mailbox_messages`, `case_access_blocks` | 05, 21, 22 (and block checks in 13, 14, 16, 18) | 2.16 and block logic in 2.10 | A-19, A-52, A-54, A-59, A-71, A-72, D-07 |
| 2. Staff evidence viewing | none | 19, 20 | 2.13, part of 3.11 | A-65 to A-70, E-08 (staff part) |
| 3. Withdrawal and deletion | none | 08, 09 | 2.14, UI per G-1 | A-25 to A-27, E-10, D-01 (still tests other cascades) |
| 4. Evidence upload and SEMA share | `evidence_files` | 06, 07 | 2.12, 1.9, evidence UI | A-20 to A-24, H-01 to H-07, E-09, F tests stay (local) |

**Never cut:** audit writes, the generic error format, `no-store` caching, the demo banner, honest wording.

If step 4 is taken, SEMA stays a fully local demo, so P1's tasks 1.1 to 1.8, 1.10 and 1.11 remain.

---

## 11. Review checklist for this matrix

- [ ] Every API (01 to 23) has a backend owner, a UI or client owner, and at least one test.
- [ ] Every table has an owner, at least one writing and one reading operation, and a test.
- [ ] Every Implemented control has an owner and a test; every Simulated control is labelled in the UI (W-04).
- [ ] Every contract (C-1 to C-7) has an owner and a deadline task.
- [ ] Gaps G-1 to G-10 are assigned and tracked.
- [ ] SRS IDs added for SEMA tasks (G-3).

*End of traceability-matrix.md.*

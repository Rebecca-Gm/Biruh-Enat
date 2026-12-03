# Biruh-Enat + SEMA: Security

**Version 0.1 draft · 30 November 2026 · Hackathon prototype**

> **Prototype notice.** Fictional demo data only. This document describes the security design of a hackathon prototype, not a production service. It makes no claim of production security, privacy protection or legal compliance. Items marked **[REVIEW]** need qualified review before any real use.

Reads together with: Combined Project Ideation, Document 1 (API, IDs API-01 to API-23), Document 2 (database, 11 tables), Document 3 (API-database mapping).

---

## 1. Scope and security goals

The system has two parts with different trust models:

| Part | Where data lives | Trust model |
|---|---|---|
| **SEMA** (private evidence companion) | The user's device only (IndexedDB), encrypted | The server never sees SEMA evidence by default |
| **Biruh-Enat reporting backend** (NestJS + PostgreSQL) | Server database and evidence folder | Server is trusted only as far as this document states |

**Security goals for the prototype**

1. SEMA evidence stays on the device unless the user deliberately shares it (API-07 is the only crossing point).
2. A reporter can track their own report without creating an identity, and cannot see anyone else's.
3. Staff see only what their role and case assignment allow.
4. Every state change and every access to sensitive data leaves an audit record.
5. The prototype never claims protections it does not have.

**Out of scope:** emergency response, real malware scanning, real MFA, production hosting, legal compliance.

---

## 2. Assets and threats

### 2.1 Assets

| # | Asset | Why it matters |
|---|---|---|
| A1 | SEMA vault (incidents, file blobs, hashes) | Most sensitive personal content, held locally |
| A2 | Report content (`incident_details`, `evidence_files`) | Describes abuse; could expose the reporter |
| A3 | Tracking credentials (`reports.reference`, `report_credentials.secret_hash`) | Whoever holds them can see the report and delete it |
| A4 | Staff accounts, sessions, roles | Gate access to every case |
| A5 | Audit log (`audit_events`) | Evidence of who did what |

### 2.2 Main threats

| ID | Threat | Affects | Primary controls |
|---|---|---|---|
| T1 | Device or account is monitored or shared | A1, A3 | User guidance only; cannot be solved in software (see 7) |
| T2 | Lost or stolen passphrase or tracking secret | A1, A3 | Warn before setup; no recovery in prototype |
| T3 | Guessing or enumerating report references | A2, A3 | Random references, uniform errors, throttling |
| T4 | Staff over-access or guessing another report ID (IDOR) | A2, A4 | Server-side role, assignment and block checks on every route |
| T5 | Malicious or oversized upload | A2 | Allowlist, signature check, size cap, safe storage |
| T6 | Credential stuffing or brute force on staff login | A4 | Throttling, hashed passwords, MFA (simulated) |
| T7 | Secrets or sensitive text leaking through logs or caches | A2, A3 | Logging rules, `no-store` caching |
| T8 | Accidental sharing from SEMA | A1 | No automatic upload; select, preview, confirm |
| T9 | Third-party script or dependency compromise | All | No analytics or ad scripts; pinned, reviewed dependencies |
| T10 | Tampering with or deleting audit records | A5 | Insert-only by convention (not tamper-proof) |

---

## 3. Control status at a glance

Every control below is in exactly one of three states. The UI and demo script must not describe a simulated or missing control as real.

| State | Meaning |
|---|---|
| **Implemented** | Real code that actually enforces the control |
| **Simulated** | Looks like the control in the demo but is not the real thing |
| **Not implemented** | Absent; listed so nobody assumes it exists |

| Control | State |
|---|---|
| SEMA local encryption (AES-GCM, PBKDF2/Argon2 key derivation) | Implemented |
| SHA-256 file hashing | Implemented |
| Hashed tracking secrets | Implemented |
| Role-based and case-scoped staff access | Implemented |
| Audit writes on state changes and access | Implemented |
| `Cache-Control: no-store` on sensitive responses | Implemented |
| Generic error format | Implemented |
| In-memory request throttling | Implemented (resets on restart) |
| Staff MFA | **Simulated** (fixed demo code, API-12) |
| Malware scanning of uploads | **Simulated** (API-06, 07) |
| Metadata stripping of uploads | **Simulated** (API-06, 07) |
| Evidence viewer sandbox | **Simulated** (API-20) |
| Encryption at rest on the server | **Not implemented** |
| Separate key store or key separation | **Not implemented** |
| Tamper-evident audit log | **Not implemented** |
| Secret recovery or vault passphrase recovery | **Not implemented** |
| Backup, retention and verified deletion | **Not implemented** |
| Penetration test | **Not implemented** |

---

## 4. SEMA (local-first vault) controls

| Control | Requirement |
|---|---|
| Encryption | AES-GCM via the Web Crypto API for incident fields **and** file blobs |
| Key derivation | PBKDF2 (high iteration count) or Argon2 if a vetted library is used; **unique random salt per vault** |
| Nonces | A fresh random 96-bit IV for every encryption operation; never reused with the same key |
| Key handling | Never store the passphrase or an unprotected key in `localStorage`, IndexedDB, source code or logs; hold the derived key in memory only |
| Locking | Auto-lock after inactivity; wipe the in-memory key on lock |
| Metadata | Minimise plaintext metadata in IndexedDB; encrypt titles, notes and filenames, not just file contents |
| Hashing | SHA-256 computed at import; the UI states a hash detects later changes but **does not prove authorship, authenticity or legal admissibility** |
| Originals | The source file is never modified or moved |
| Sharing boundary | No automatic upload. The user selects records, previews the summary, reads what will be shared and who may access it, then confirms (API-07) |
| Dependencies | No third-party analytics or advertising scripts; lock dependency versions; review before adding any |
| Passphrase loss | Explain **before setup** that data may be unrecoverable |

---

## 5. Reporting backend controls

### 5.1 Tracking credentials (API-02, API-03, API-04)

- **Reference:** random, non-sequential, enough entropy that it cannot be enumerated. Never derive it from the internal UUID, a counter or a timestamp.
- **Secret:** long, random, server-generated; returned **once** in the API-02 response and never again.
- **Storage:** only a slow salted hash (Argon2id, or bcrypt as a fallback) in `report_credentials.secret_hash`. Plaintext secret is never stored or logged.
- **Comparison:** constant-time.
- **Uniform failure:** a wrong reference and a wrong secret return the **same** status, body and similar timing, so references cannot be confirmed.
- **Throttling:** per-IP and per-reference counters (in memory). Limitation: counters reset on restart and do not work across multiple instances.
- **Session token (API-03):** signed, short-lived, scoped to one report, sent so it is not readable by page scripts (HttpOnly cookie, or a short-lived bearer token held in memory).
- **Reporter responses (API-04):** must never return `priority`, flags, assignments or audit data (FR-TRK-005).

### 5.2 Report intake (API-02)

- `Idempotency-Key` required; a repeat returns 409 and the existing reference, never a new secret.
- Strict server-side validation of every field (types, lengths, enums, ISO dates); reject unknown fields.
- Consent C-1 must be true or the request fails; C-2 and C-7 rows are created only when the user agreed.
- Parameterised queries or Prisma only; no string-built SQL.
- Free-text fields are stored as plain text and **output-encoded** when rendered; never rendered as HTML.

### 5.3 Evidence upload (API-06, API-07)

Because scanning and stripping are simulated, these basic controls are what actually protect the server:

| Control | Detail |
|---|---|
| Type allowlist | Small fixed list (e.g. PNG, JPEG, PDF), **checked by file signature**, not by extension or the client's MIME header |
| Size cap | Hard per-file and per-report limits |
| Filename | Never used for storage; random `object_key`; original name not trusted or echoed unsafely |
| Location | Evidence folder outside any publicly served path |
| Integrity | Server computes `server_checksum_sha256`; client fingerprint stored separately for comparison |
| Download | Served only through API-20, as `Content-Disposition: attachment`, with `X-Content-Type-Options: nosniff`; never rendered inline |
| Scan and strip | Recorded as `scan_result` and `metadata_stripped` but **labelled simulated** everywhere |
| Cleanup | Deleting a report (API-09) also removes the files from disk |

### 5.4 Staff authentication (API-11, API-12)

- Passwords stored with Argon2id or bcrypt; never logged.
- Login failure and MFA failure write audit events; response does not reveal which of username or password was wrong.
- Throttle repeated failures per account and per IP.
- **MFA is simulated:** a fixed code from configuration. It must come from an environment variable, never be committed, and be labelled "demo" in the UI.
- Staff are deactivated, not deleted (FK is `RESTRICT`).
- Staff session tokens: short expiry, signed with a secret from environment configuration, invalidated on logout and on deactivation.

### 5.5 Staff authorisation (API-13 to API-23)

Authorisation is enforced **on the server for every request**, never by hiding UI.

| Check | Where |
|---|---|
| Valid staff session and MFA completed | All `/staff/*` routes |
| Role permits the action | Every route (e.g. only permitted roles may use API-16, API-17, API-19, API-20, API-23) |
| Case-worker scope: report is assigned to this person | API-13, 14, 17, 19, 20, 21 |
| No active `case_access_blocks` row for this person and report | API-13, 14, 16, 18, 22 (blocks apply **regardless of role**, finding R-3) |
| Evidence-view permission flag on the account | API-19, 20 |
| Reason code supplied | API-20 (evidence content) |

Rules:

- A report the caller may not see returns **404**, not 403, so existence is not revealed.
- Never trust a report ID, evidence ID or staff ID from the client without checking it belongs to the caller's allowed scope (IDOR protection). In API-20, confirm the evidence `{eid}` belongs to report `{id}`.
- Only one active assignee per report (partial unique index).

### 5.6 Audit log (API-23)

- Written on every state change and every sensitive read (`queue.viewed`, `case.opened`, evidence content views, `audit.viewed`).
- Records who, when, action, and reason code; **no descriptions, secrets, filenames or personal details**.
- Insert-only by convention: the application has no update or delete path for `audit_events`.
- `record_id` has no foreign key so the log survives report deletion.
- **Limitation:** not tamper-evident; anyone with database access can alter it. Do not call it "tamper-proof".

### 5.7 HTTP and platform hardening

- HTTPS in any shared deployment; HSTS where possible.
- `Cache-Control: no-store` on all reporter and staff responses.
- Security headers: `Content-Security-Policy` (no inline scripts), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` (or CSP `frame-ancestors`).
- CORS restricted to the known frontend origin; no wildcard.
- Request body size limits; rate limits on all public endpoints.
- Generic error format: no stack traces, SQL errors or internal IDs in responses.
- Run the database user with least privilege (no superuser); the app user cannot `UPDATE` or `DELETE` on `audit_events` if the database setup allows.
- Dependencies: lockfile committed, CI audit step, no unreviewed packages.

### 5.8 Secrets and configuration

- All secrets (token signing key, demo MFA code, database URL) in environment variables.
- `.env` is gitignored; commit only `.env.example` with fake values.
- Demo values are labelled as demo and rotated before any shared deployment.

### 5.9 Logging

Never log: tracking secrets, passwords, tokens, MFA codes, incident descriptions, evidence filenames or contents, `Authorization` headers. Application logs record request ID, route, status code and timing only.

---

## 6. Privacy-related security rules

- **Data minimisation:** collect only what the form needs; all fields except consent are optional where the SRS allows.
- **No automatic disclosure:** no automatic contact with authorities, family or organisations.
- **Separation:** sensitive answers live in `incident_details`, apart from queue-safe fields shown to staff (FR-CASE-001, 007).
- **Aggregated views:** if analytics are added later, suppress exact locations and small groups. Not part of this prototype.
- **No hardcoded emergency numbers** or invented contacts (C-05, FR-SUP-011).
- **Deletion wording:** API-09 deletes database rows and files in the prototype; backups and copies are not modelled, so the UI must not say "deleted forever".

---

## 7. Known limitations

| Ref | Limitation | Effect |
|---|---|---|
| L-A | Monitored or shared device | SEMA encryption does not protect against spyware, a keylogger or someone watching the screen. The app must not claim to hide itself or defeat spyware. |
| L-B | Anonymity is not untraceability | IP address, browser, network and **file metadata** can identify a person. Anonymous submission is not guaranteed anonymity (SRS C-06, SR-002). |
| L-C | R-5 | API-02 audit `record_id` holds the internal UUID. Interpreted as "no personal identifiers". **[REVIEW]** |
| L-D | R-6 / AMB-03 | If the API-02 response is lost, the secret is lost; the user must start a new report. **[REVIEW]** UX |
| L-E | R-2 | Safety-flag value history is not kept; only current flags on `reports`. |
| L-F | No server encryption at rest | Anyone with database or disk access can read report content. |
| L-G | In-memory throttling | Resets on restart; not shared between instances. |
| L-H | Simulated MFA, scanning, stripping, viewer sandbox | Provide no real protection. |
| L-I | Audit log not tamper-evident | Can be altered by a privileged database user. |
| L-J | No passphrase recovery | A forgotten SEMA passphrase means unrecoverable data. |
| L-K | SHA-256 hash | Detects later change only; says nothing about authenticity or admissibility. |

---

## 8. Claims we must not make

| Do not say or imply | Because |
|---|---|
| "Secure", "encrypted", "protected" about the **server** | No encryption at rest or key separation |
| "End-to-end encrypted" | Not true for reports; SEMA is local encryption only |
| "Anonymous" without the limits statement | Anonymity is not untraceability |
| "Malware-scanned", "metadata removed" | Both simulated |
| "MFA-protected" | Fixed demo code |
| "Tamper-proof audit log" | Insert-only by convention |
| "Legally compliant", "GDPR-like", "meets the Personal Data Protection Proclamation" | No legal review done |
| "Report to the authorities", "we will respond" | No real service exists |
| A hotline or emergency number | None may be hardcoded |
| "Deleted forever" | Backups and recipients not modelled |
| "Evidence is legally admissible" / "proves authenticity" | A hash proves neither |
| "Hides itself", "defeats spyware", "undetectable" | Not true and unsafe |

The UI shows a persistent **"Demo: fictional data only"** marker on every screen that touches the backend.

---

## 9. Security test checklist (before the demo)

- [ ] SEMA: lock, reopen, and confirm IndexedDB holds no plaintext incident text or file bytes.
- [ ] SEMA: encrypt twice with the same key and confirm the IVs differ.
- [ ] Wrong passphrase gives a clean failure, not a crash or partial data.
- [ ] Tracking: wrong reference and wrong secret return identical responses.
- [ ] Tracking: repeated failures get throttled.
- [ ] A reporter session for report A cannot read, withdraw or delete report B.
- [ ] A case worker cannot open an unassigned report, and an active block hides it even from a permitted role.
- [ ] Requesting evidence `{eid}` under the wrong report `{id}` fails.
- [ ] Staff routes reject requests with no session, expired session, or MFA not completed.
- [ ] Upload: wrong signature, oversized file and renamed `.exe` are rejected.
- [ ] Evidence downloads as an attachment, never inline.
- [ ] No secrets, descriptions or filenames appear in logs.
- [ ] Responses include `no-store` and the security headers.
- [ ] No hardcoded secrets in the repository; `.env` is ignored.
- [ ] Every state-changing endpoint writes exactly one audit row.
- [ ] Error responses expose no stack traces or SQL.

---

## 10. Required review before any real deployment **[REVIEW]**

| Area | Reference |
|---|---|
| Data protection law, retention, deletion, cross-border hosting | L-01, L-04, L-08, L-10 (Proclamation 1321/2024) |
| Mandatory reporting and minors | L-02, L-03; FR-REP-065 (excluded) |
| Electronic evidence wording | L-05; FR-SEMA-036 |
| GBV case-management procedures, safe contact, intimate-image handling | G-01 to G-04 |
| Encryption, key management, authentication, real MFA, throttling parameters, penetration test | NFR-SEC-06, G-SEC-6; ASM-07 |
| Privacy impact assessment | SRS 14.6 step 5 |
| Trauma-informed wording and safe-communication review | Counsellors and GBV organisations |

---

## 11. Reporting a security problem

No contact has been set up for this prototype. **[TODO]** Add a team-controlled address before the demo; do not invent one.

*End of security.md.*

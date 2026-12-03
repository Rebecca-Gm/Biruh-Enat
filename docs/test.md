# Biruh-Enat + SEMA: Test Plan

**Version 0.1 draft · 1 December 2026 · Hackathon prototype**

> **Prototype notice.** Fictional demo data only. Passing these tests shows the prototype behaves as designed. It does not show production security, privacy protection or legal compliance. Items marked **[REVIEW]** need qualified review before any real use.

Reads together with: `security.md`, `security-react-implementation.md`, Document 1 (API-01 to API-23), Document 2 (11 tables), Document 3 (API-database mapping).

---

## 1. Goals and scope

**Goals**

1. Prove the one complete demo path works end to end, repeatably.
2. Prove the security controls that are marked **Implemented** really work.
3. Prove the controls marked **Simulated** are labelled as simulated everywhere, and that nothing claims more than the code does.
4. Catch regressions quickly while building under hackathon time pressure.

**In scope:** SEMA local vault, reporting API (API-01 to API-23), staff dashboard, database rules, UI wording.

**Out of scope:** load testing, real penetration testing, accessibility certification, legal review, real MFA or malware scanning.

**Test data rule:** only fictional data and synthetic files. Never real survivor stories, real screenshots or real personal details. Not in tests, fixtures, screenshots or logs.

---

## 2. Test levels and tools

| Level | What it covers | Suggested tool |
|---|---|---|
| Unit (frontend) | crypto, file checks, hashing, helpers | Vitest + `fake-indexeddb` |
| Component | forms, SecretOnce, ShareConfirm, banners | Vitest + React Testing Library |
| Unit (backend) | services, guards, validators | Jest |
| API / integration | endpoints against a real test PostgreSQL | Jest + Supertest |
| Database | constraints, cascades, indexes | SQL or Prisma tests on a test DB |
| End to end | full journeys in a browser | Playwright |
| Security checks | access control, enumeration, uploads, headers | Jest/Supertest + Playwright + manual |
| Demo rehearsal | the exact demo script | Manual, timed |

**Environment:** a separate test database, recreated before each run, with seed data (fictional). Test config uses its own demo MFA code and token secret, never the demo or deployed values.

**Priority labels:** **P0** must pass before the demo. **P1** should pass. **P2** nice to have.

---

## 3. Seed data needed

| Item | Detail |
|---|---|
| Staff accounts | `intake_lead`, `case_worker_a`, `case_worker_b`, `auditor`, `viewer_no_evidence` (permission flag off), one deactivated account |
| Reports | at least 4 fictional reports in different statuses; one with evidence; one with a `case_access_blocks` row for `case_worker_a` |
| Assignments | `case_worker_a` assigned to report 1; `case_worker_b` to report 2 |
| Evidence files | 3 synthetic files: valid PNG, valid PDF, and a text file renamed `.png` for negative tests |
| Services | a few `service_entries` marked as demo placeholders, one hidden, one with an old `last_verified_date` |

---

## 4. SEMA frontend tests

### 4.1 Crypto (unit)

| ID | Test | Expected | Pri |
|---|---|---|---|
| S-01 | Seal then open with the same key | Original bytes returned | P0 |
| S-02 | Open with a different key | Throws | P0 |
| S-03 | Flip one byte of ciphertext, then open | Throws (GCM auth failure) | P0 |
| S-04 | Seal the same data twice | Two different IVs, two different ciphertexts | P0 |
| S-05 | IV length | 12 bytes | P1 |
| S-06 | Derive key twice with same passphrase and salt | Both decrypt each other's output | P0 |
| S-07 | Derive key with different salts | Cannot decrypt each other's output | P0 |
| S-08 | `deriveKey` result | Key is non-extractable (`exportKey` rejects) | P0 |
| S-09 | `sha256Hex` of a known vector (`"abc"`) | `ba7816bf...15ad` (standard test vector) | P0 |
| S-10 | Hash of the same file imported twice | Same hash | P1 |

Example:

```ts
import { describe, it, expect } from "vitest";
import { deriveKey, seal, open, randomBytes, sha256Hex } from "../sema/crypto";

describe("crypto", () => {
  it("rejects tampered ciphertext", async () => {
    const key = await deriveKey("correct horse battery staple", randomBytes(16), 1000);
    const sealed = await seal(key, new TextEncoder().encode("hello"));
    new Uint8Array(sealed.ct)[0] ^= 0xff;
    await expect(open(key, sealed)).rejects.toThrow();
  });

  it("uses a fresh IV every time", async () => {
    const key = await deriveKey("pass-phrase-1234", randomBytes(16), 1000);
    const data = new TextEncoder().encode("same");
    const a = await seal(key, data);
    const b = await seal(key, data);
    expect(new Uint8Array(a.iv)).not.toEqual(new Uint8Array(b.iv));
  });

  it("matches the SHA-256 test vector", async () => {
    const h = await sha256Hex(new TextEncoder().encode("abc"));
    expect(h).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
```

Use a low iteration count (for example 1000) **only in tests** for speed; assert separately that the production constant is at least the intended value:

```ts
expect(PBKDF2_ITERATIONS).toBeGreaterThanOrEqual(600_000);
```

### 4.2 Vault behaviour (component)

| ID | Test | Expected | Pri |
|---|---|---|---|
| V-01 | Create vault, lock, unlock with correct passphrase | Succeeds | P0 |
| V-02 | Unlock with wrong passphrase | One generic failure message, still locked | P0 |
| V-03 | After lock, call `getKey()` | Throws "locked" | P0 |
| V-04 | Idle timer (fake timers, advance 5 min) | Vault locks | P0 |
| V-05 | Fire `visibilitychange` with `document.hidden = true` | Vault locks | P1 |
| V-06 | Setup screen | Shows passphrase-loss and monitored-device warnings before accepting a passphrase | P0 |
| V-07 | Short passphrase | Rejected with a hint | P1 |
| V-08 | Inspect IndexedDB after saving an incident | No plaintext title, notes, filename or file bytes anywhere | P0 |
| V-09 | Inspect `localStorage` and `sessionStorage` | Contain no passphrase, key, or incident text | P0 |

Check V-08 by dumping every Dexie table and searching the JSON and raw bytes for a distinctive marker string you saved (for example `ZZ-MARKER-123`). The marker must not appear.

### 4.3 File import (unit)

| ID | Test | Expected | Pri |
|---|---|---|---|
| F-01 | Valid PNG, JPEG, PDF | Accepted, correct MIME detected | P0 |
| F-02 | Text file renamed `.png` | Rejected (type) | P0 |
| F-03 | `.exe` renamed `.pdf` | Rejected (type) | P0 |
| F-04 | Empty file | Rejected (size) | P1 |
| F-05 | File over 10 MB | Rejected (size) | P0 |
| F-06 | Import then compare stored hash to a fresh hash of the original | Equal | P0 |
| F-07 | Original source file | Untouched (no write attempted) | P1 |

### 4.4 Sharing boundary (component + network)

| ID | Test | Expected | Pri |
|---|---|---|---|
| H-01 | Open share flow | Nothing pre-selected, no "share all" | P0 |
| H-02 | Reach preview with 1 incident ticked | Preview lists exactly that item | P0 |
| H-03 | Confirm button before ticking the consent checkbox | Disabled | P0 |
| H-04 | Run the whole flow with the network inspector open | **No** request to the API until the final confirm | P0 |
| H-05 | Payload sent vs preview shown | Identical content | P0 |
| H-06 | API returns an error | Generic message, local data intact, no silent retry | P1 |
| H-07 | Cancel at any step | Nothing sent, selection cleared | P0 |

---

## 5. Reporting API tests

All use Supertest against a test database. "Uniform failure" means same status code and same response body shape.

### 5.1 Public: safety info, reports, tracking (API-01 to API-09)

| ID | API | Test | Expected | Pri |
|---|---|---|---|---|
| A-01 | 01 | GET `/safety-info` | 200; emergency contacts empty in demo; no hardcoded number | P0 |
| A-02 | 02 | Valid report with C-1 true | 201; returns reference and secret once; rows in `reports`, `incident_details`, `report_credentials`, `consent_records`; one audit row | P0 |
| A-03 | 02 | C-1 false or missing | Rejected; nothing written | P0 |
| A-04 | 02 | C-2 false | 201; **no** C-2 consent row | P1 |
| A-05 | 02 | Same `Idempotency-Key` twice | Second is 409; **no new secret**; one report only | P0 |
| A-06 | 02 | Missing `Idempotency-Key` | Rejected | P1 |
| A-07 | 02 | Empty description | 201; `incomplete` is true | P1 |
| A-08 | 02 | Unknown extra field in body | Rejected | P1 |
| A-09 | 02 | `dateFrom` / `dateTo` valid and invalid ISO | Valid stored; invalid rejected | P1 |
| A-10 | 02 | Oversized text field | Rejected | P1 |
| A-11 | 02 | Response body | Contains no internal UUID, no `priority`, no flags | P0 |
| A-12 | 02 | Database check | `secret_hash` is a hash; the plaintext secret appears nowhere in the DB | P0 |
| A-13 | 03 | Correct reference + secret | Session token issued | P0 |
| A-14 | 03 | Wrong secret vs wrong reference | **Uniform failure** (same status and body) | P0 |
| A-15 | 03 | Repeated failures past the limit | Throttled (429) | P0 |
| A-16 | 04 | Tracking view | Returns reference, date, status label, counts; **never** `priority`, flags, assignments, audit data | P0 |
| A-17 | 04 | Session for report A requests report B | Refused; no data from B | P0 |
| A-18 | 04 | No token or expired token | Refused | P0 |
| A-19 | 05 | Read messages | Messages returned and `is_read` set | P2 |
| A-20 | 06 | Valid upload | Stored with random `object_key`; checksum computed; audit row | P0 |
| A-21 | 06 | Wrong signature, wrong type, oversized | Rejected; no file on disk, no row | P0 |
| A-22 | 06 | Filename like `../../x.png` | Not used for storage; file lands in the evidence folder only | P0 |
| A-23 | 07 | SEMA share with C-7 | `evidence_files` row (source `sema_share`) + C-7 `consent_records` + audit | P1 |
| A-24 | 07 | Missing C-7 | Rejected | P0 |
| A-25 | 08 | Withdrawal | `status`, `closure_reason`, `closed_at` set; audit row | P1 |
| A-26 | 09 | Delete report | Report and all child rows gone; files gone from disk; audit row **remains** | P0 |
| A-27 | 09 | Deleted reference used again | Same uniform failure as a wrong secret | P1 |
| A-28 | all | Sensitive responses | `Cache-Control: no-store` present | P0 |
| A-29 | all | Any error | Generic format; no stack trace, SQL, or internal IDs | P0 |

### 5.2 Services (API-10)

| ID | Test | Expected | Pri |
|---|---|---|---|
| A-30 | List services | Hidden entries excluded | P1 |
| A-31 | Entry with an old `last_verified_date` | `mayBeOutOfDate` is true | P1 |
| A-32 | Demo placeholders | Clearly labelled as demo | P0 |

### 5.3 Staff authentication (API-11, API-12)

| ID | Test | Expected | Pri |
|---|---|---|---|
| A-40 | Correct login | Proceeds to MFA step only (no full session yet) | P0 |
| A-41 | Wrong password vs unknown username | Uniform failure; failure audit row | P0 |
| A-42 | Repeated failures | Throttled | P0 |
| A-43 | Correct MFA demo code | Full session issued; audit row | P0 |
| A-44 | Wrong MFA code | Refused; failure audit row | P0 |
| A-45 | Staff route with login done but MFA not completed | Refused | P0 |
| A-46 | Deactivated account | Cannot log in; existing session stops working | P0 |
| A-47 | Password in DB | Argon2/bcrypt hash, never plaintext | P0 |
| A-48 | Logs | No passwords, tokens, or MFA codes | P0 |

### 5.4 Staff cases (API-13 to API-23)

| ID | API | Test | Expected | Pri |
|---|---|---|---|---|
| A-50 | 13 | Intake lead lists queue | Sees queue-safe fields only (no description); audit `queue.viewed` | P0 |
| A-51 | 13 | Case worker lists queue | Only reports assigned to them | P0 |
| A-52 | 13 | Case worker with an active block on report X | X absent from queue | P0 |
| A-53 | 14 | Case worker opens an unassigned report | **404** | P0 |
| A-54 | 14 | Staff with a block opens that report, any role | **404** (blocks apply regardless of role, R-3) | P0 |
| A-55 | 14 | Authorised open | Full case; audit `case.opened` | P0 |
| A-56 | 15 | Triage update | Priority and flags change; audit row | P0 |
| A-57 | 15 | Role without triage right | 403 | P0 |
| A-58 | 16 | Assign to a case worker | Old assignment ended, new inserted, status updated; audit | P0 |
| A-59 | 16 | Assign to a worker with a block | Refused | P1 |
| A-60 | 16 | Two assignments racing | Exactly one active assignee (partial unique index) | P0 |
| A-61 | 17 | Valid status change | Updates status, closure fields; audit | P0 |
| A-62 | 17 | Invalid transition | Rejected | P1 |
| A-63 | 17 | Not assigned and not permitted | Refused | P0 |
| A-64 | 18 | List case workers | Blocked workers filtered when the filter is used | P2 |
| A-65 | 19 | Evidence metadata, permission on | Returned; audit | P0 |
| A-66 | 19 | Permission flag off (`viewer_no_evidence`) | Refused | P0 |
| A-67 | 20 | Content with reason code | Served as `attachment` with `nosniff`; audit row **with reason code** | P0 |
| A-68 | 20 | No reason code | Rejected | P0 |
| A-69 | 20 | **Evidence ID from report B under report A's URL** | Refused (IDOR) | P0 |
| A-70 | 20 | Unassigned case worker | Refused | P0 |
| A-71 | 21 | Staff message on assigned report | Row created; audit | P2 |
| A-72 | 22 | Conflict declaration | Assignment ended, block created; audit | P2 |
| A-73 | 23 | Audit read by permitted role | Entries returned; `audit.viewed` written | P0 |
| A-74 | 23 | Audit read by case worker | 403 | P0 |
| A-75 | all staff | No session / expired session | Refused | P0 |

---

## 6. Database tests

| ID | Test | Expected | Pri |
|---|---|---|---|
| D-01 | Delete a report | Cascades to `incident_details`, `report_credentials`, `consent_records`, `evidence_files`, `mailbox_messages`, `assignments`, `case_access_blocks` | P0 |
| D-02 | After D-01 | `audit_events` rows for that report still exist (no FK on `record_id`) | P0 |
| D-03 | Delete a staff account that is referenced | Blocked (`RESTRICT`) | P0 |
| D-04 | Insert two active assignments for one report | Second fails (partial unique index) | P0 |
| D-05 | Duplicate `idempotency_key` | Unique violation | P0 |
| D-06 | Duplicate `reports.reference` | Unique violation | P1 |
| D-07 | `mailbox_messages.direction` outside allowed values | Rejected | P2 |
| D-08 | App database user | Cannot `UPDATE` or `DELETE` on `audit_events` (if set up) | P1 |
| D-09 | Migration run on an empty database | Creates all 11 tables with indexes | P0 |

---

## 7. Security tests

Run these on top of the functional tests. Most reuse the API tests above; this section adds the ones that need active probing.

| ID | Threat | Test | Expected | Pri |
|---|---|---|---|---|
| X-01 | T3 enumeration | Compare responses and timings for 100 random references vs 100 wrong secrets on a real reference | Same status and body; no meaningful timing gap | P0 |
| X-02 | T3 guessing | Check generated references | Random, not sequential, not derived from UUID or time | P0 |
| X-03 | T4 IDOR | For every `/staff/reports/{id}/...` route, call with another report's ID and with a random UUID | Refused or 404; never data | P0 |
| X-04 | T4 forced browsing | Call each staff route with each role in the seed set | Matches the role table in `security.md` 5.5 | P0 |
| X-05 | T5 upload | Polyglot file (valid PNG header plus script), double extension, null byte in name, zero-byte file | Rejected, or stored safely and served only as attachment | P0 |
| X-06 | T5 upload | Open the evidence URL directly in a browser | Downloads, never renders | P0 |
| X-07 | T6 brute force | 20 rapid wrong logins | Throttled | P0 |
| X-08 | T7 logging | Run the full demo, then search logs for the secret, passwords, tokens, a distinctive description string, and file names | None found | P0 |
| X-09 | T7 caching | Check headers on all authenticated responses | `no-store` | P0 |
| X-10 | Injection | SQL meta-characters and `<script>` in every text field | Stored as text, rendered as text, no execution | P0 |
| X-11 | XSS | Save `<img src=x onerror=alert(1)>` as description, view in tracking and staff views | Displayed literally; no alert | P0 |
| X-12 | Headers | Scan built frontend and API responses | CSP, `nosniff`, `Referrer-Policy`, `X-Frame-Options` as in the guides | P0 |
| X-13 | CORS | Request from a different origin | Blocked; no wildcard | P0 |
| X-14 | Secrets in repo | Search the repo and history for the demo MFA code, token secret, database URL | None committed; `.env` ignored | P0 |
| X-15 | Dependencies | `npm audit` on both projects | No unreviewed high or critical issues | P1 |
| X-16 | Errors | Force a 500 (bad input, stopped DB) | Generic body, no stack trace | P0 |
| X-17 | Session | Reuse a staff token after logout and after deactivation | Refused | P0 |
| X-18 | CSRF (if cookies) | State-changing request without the CSRF header | Refused | P0 |
| X-19 | Audit coverage | Call every state-changing endpoint once | Exactly one audit row each, no sensitive text in it | P0 |
| X-20 | Rate limits | Hammer a public endpoint | 429 after the limit | P1 |

Record the result of every P0 security test in section 10.

---

## 8. Honesty and wording tests

These check that the UI never claims more than the code does. Do them by walking every screen and reading every string.

| ID | Check | Expected | Pri |
|---|---|---|---|
| W-01 | Demo banner on every screen that touches the backend | Present | P0 |
| W-02 | Search all strings for "secure", "encrypted", "protected" | Used only about SEMA's local vault, never the server | P0 |
| W-03 | Search for "anonymous" | Always with the limits statement nearby | P0 |
| W-04 | Search for "scanned", "removed metadata", "MFA" | Each appears with "demo" or "simulated" | P0 |
| W-05 | Search for "tamper", "forever", "legally", "admissible", "authentic" | No overclaims | P0 |
| W-06 | Search for phone numbers and "24/7" | None | P0 |
| W-07 | Report form | Shows the anonymity limits statement and states the service is a demo | P0 |
| W-08 | SEMA setup | Shows passphrase-loss and monitored-device warnings | P0 |
| W-09 | Hash display | States it does not prove authorship or authenticity | P1 |
| W-10 | Secret screen | States the secret is shown once and cannot be recovered | P0 |
| W-11 | Safety info page | Says it is not an emergency service; no hardcoded number | P0 |

Quick grep helper:

```bash
grep -rniE "secure|encrypted|protected|anonymous|tamper|forever|legally|admissible|24/7|hotline" src/ \
  --include="*.tsx" --include="*.ts" | grep -v "\.test\."
```

Review every hit by hand.

---

## 9. End-to-end tests (Playwright)

| ID | Journey | Steps | Pri |
|---|---|---|---|
| E-01 | **Document privately** | Create vault, add an incident with unknown date, import a synthetic PNG, see timeline and hash, lock, unlock, still there | P0 |
| E-02 | **Export locally** | Select one incident, preview, export the PDF; PDF contains only the selected items | P0 |
| E-03 | **Report and track** | Fill the form with C-1, submit, see the secret once, acknowledge, track with reference and secret, see status | P0 |
| E-04 | **Wrong tracking secret** | Enter a wrong secret | One generic message | P0 |
| E-05 | **Staff review** | Staff login, MFA with demo code, see queue, open a case, triage, assign | P0 |
| E-06 | **Status update** | Assigned worker changes status; the reporter's tracking view shows the new label | P0 |
| E-07 | **Audit trail** | Auditor opens the audit log; entries from E-05 and E-06 are present | P0 |
| E-08 | **Evidence upload and staff view** | Reporter uploads a file; permitted staff view metadata, then content with a reason code | P1 |
| E-09 | **SEMA share** | Select, preview, confirm; the report receives it; the C-7 record exists | P1 |
| E-10 | **Withdraw and delete** | Withdraw, then delete; tracking no longer works; audit remains | P1 |
| E-11 | **Case worker isolation** | `case_worker_b` cannot see or open `case_worker_a`'s case | P0 |
| E-12 | **Auto-lock** | Leave the vault idle with a short test timeout; it locks and requires the passphrase | P1 |

E2E tests use a fresh seeded database and the test MFA code. Take screenshots only of fictional data.

---

## 10. Traceability

| Area | API IDs | Test IDs |
|---|---|---|
| Report intake | API-02 | A-02 to A-12, X-10, X-11 |
| Tracking | API-03, 04 | A-13 to A-18, X-01, X-02 |
| Reporter evidence | API-06, 07 | A-20 to A-24, X-05, X-06 |
| Withdraw / delete | API-08, 09 | A-25 to A-27, D-01, D-02, E-10 |
| Staff login | API-11, 12 | A-40 to A-48, X-07, X-17 |
| Staff queue and cases | API-13 to 18 | A-50 to A-64, X-03, X-04 |
| Staff evidence | API-19, 20 | A-65 to A-70, X-03 |
| Audit | API-23 | A-73, A-74, X-19, E-07 |
| SEMA vault | local | S-01 to S-10, V-01 to V-09 |
| SEMA files and sharing | local, API-07 | F-01 to F-07, H-01 to H-07 |
| Honesty | all | W-01 to W-11 |

**Known issues to retest (from Document 3):** R-3 (blocks in API-13/14, tests A-52 and A-54), R-5 (UUID in audit `record_id`, check manually and confirm it is documented), R-6 (lost secret, test A-05 returns 409 with the explanation).

---

## 11. Demo rehearsal

Run the demo story from the ideation document at least twice, on a clean seeded database, timed:

1. Fictional scenario: threatening messages online. Open SEMA, create the vault, add an incident, attach a synthetic screenshot, show the timeline and the hash.
2. Say aloud what the hash does and does not prove.
3. Lock and unlock the vault.
4. Select and preview a summary; show that nothing is sent without confirmation.
5. Submit a fictional report; save the secret; track it.
6. Staff side: log in with the demo MFA code, screen the report, assign it, update the status.
7. Show the audit log.

**Rehearsal checks**

- [ ] The demo banner is visible in every screenshot or screen share.
- [ ] No real data, real names, real screenshots anywhere.
- [ ] The presenter says "simulated" for MFA, scanning and metadata stripping.
- [ ] Reset script restores the seed data in under a minute.
- [ ] A backup plan exists (recorded video) in case the live demo fails.

---

## 12. Entry and exit criteria

**Start testing a feature when:** it is merged, builds, and the test database migrates cleanly.

**Ready for demo when:**

- [ ] All **P0** tests in sections 4 to 9 pass.
- [ ] All **P0** security tests (section 7) pass, with results recorded below.
- [ ] All **P0** honesty tests (section 8) pass.
- [ ] No open defect that blocks the demo path.
- [ ] Two clean rehearsals completed.
- [ ] Cut-plan items (Document 3, section 5) that were dropped are also removed from the UI and the test list.

**Defect severity**

| Severity | Meaning | Example |
|---|---|---|
| Blocker | Demo path breaks, or data exposure | Case worker sees another case; secret in logs |
| High | A control marked Implemented does not work | Uniform failure not uniform |
| Medium | Overclaiming wording, wrong status label | UI says "secure" about the server |
| Low | Cosmetic | Layout glitch |

Blockers and High defects must be fixed or the feature cut before the demo.

---

## 13. Results log

Copy this table into the repo and fill it in.

| Run date | Tester | Build / commit | P0 passed | P0 failed | Security P0 passed | Notes |
|---|---|---|---|---|---|---|
| | | | | | | |

**Failed test record**

| Test ID | What happened | Severity | Owner | Fixed in |
|---|---|---|---|---|
| | | | | |

---

## 14. Suggested commands

```bash
# Frontend
npm run test            # Vitest unit + component
npm run test:e2e        # Playwright

# Backend
npm run test            # Jest unit
npm run test:e2e        # Supertest against test DB

# Security hygiene
npm audit
grep -rn "dangerouslySetInnerHTML\|eval(\|new Function" src/
git log -p | grep -iE "MFA|secret|password" | head   # review by hand
```

Add a CI job that runs unit, API and E2E tests plus `npm audit` on every push.

---

## 15. Needs qualified review before any real use **[REVIEW]**

- Independent penetration test and code review (NFR-SEC-06, ASM-07).
- Review of the crypto design and iteration counts.
- Accessibility and usability testing with informed consent and safe research practice (no real traumatic stories or real evidence).
- Legal and safeguarding review of all user-facing wording.
- Real load, resilience and backup/restore testing.

*End of test.md.*

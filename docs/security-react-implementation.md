# Security Implementation Guide: React Frontend

**Biruh-Enat + SEMA · Hackathon prototype · v0.1 draft**

> **Prototype notice.** Fictional demo data only. This code is a prototype pattern, not audited cryptography or a production security design. Items marked **[REVIEW]** need a qualified security review before any real use. Companion to `security.md`.

**Stack assumed:** React + TypeScript (Vite), Dexie (IndexedDB), Web Crypto API. A short Next.js section is at the end.

**Golden rule:** the frontend can only *help* security. Every permission check that matters is enforced on the NestJS server. UI guards are for usability, never protection.

---

## 1. Folder layout

```
src/
  sema/
    crypto.ts          # derive key, encrypt, decrypt, hash
    db.ts              # Dexie schema (ciphertext only)
    VaultContext.tsx   # unlock/lock, in-memory key, auto-lock
    fileCheck.ts       # signature + size validation
    ShareConfirm.tsx   # select, preview, confirm, then API-07
  api/
    client.ts          # fetch wrapper (no-store, uniform errors)
    tracking.ts        # API-02/03/04 helpers
  components/
    DemoBanner.tsx
    SecretOnce.tsx     # show-once tracking secret
    RequireRole.tsx    # UI-only staff guard
    QuickExit.tsx      # optional
  security/
    csp.md             # header values to copy to the server
```

---

## 2. SEMA crypto (`sema/crypto.ts`)

Design: passphrase → PBKDF2 → AES-GCM key (non-extractable). Fresh random IV per encryption. The key lives **only in memory**.

```ts
// sema/crypto.ts
const enc = new TextEncoder();
const dec = new TextDecoder();

// OWASP currently suggests 600,000 for PBKDF2-HMAC-SHA256. [REVIEW]
export const PBKDF2_ITERATIONS = 600_000;

export type Sealed = { iv: ArrayBuffer; ct: ArrayBuffer };

export function randomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false, // non-extractable: JS cannot read the raw key back
    ["encrypt", "decrypt"]
  );
}

export async function seal(key: CryptoKey, data: Uint8Array): Promise<Sealed> {
  const iv = randomBytes(12); // fresh 96-bit IV for EVERY call
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    data as BufferSource
  );
  return { iv: iv.buffer as ArrayBuffer, ct };
}

export async function open(key: CryptoKey, s: Sealed): Promise<Uint8Array> {
  // Throws if the key is wrong or the data was altered (GCM auth tag).
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: s.iv },
    key,
    s.ct
  );
  return new Uint8Array(pt);
}

export const sealJson = (key: CryptoKey, obj: unknown) =>
  seal(key, enc.encode(JSON.stringify(obj)));

export async function openJson<T>(key: CryptoKey, s: Sealed): Promise<T> {
  return JSON.parse(dec.decode(await open(key, s))) as T;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
```

**Rules this code enforces**

- IV is generated inside `seal`, so a caller can't reuse one.
- `extractable: false` means the key can't be exported by script.
- Wrong passphrase or tampering throws, so the UI can show a clean failure.
- A hash proves a file changed or didn't, **not** who made it or whether it is authentic.

---

## 3. Local database (`sema/db.ts`): ciphertext only

Everything sensitive is inside the sealed payload: titles, dates, platform, notes, filenames, and the link between a file and an incident. Plaintext columns are limited to random IDs, which leaks only counts.

```ts
// sema/db.ts
import Dexie, { Table } from "dexie";
import type { Sealed } from "./crypto";

export interface VaultMeta {
  id: "vault";
  salt: ArrayBuffer;
  iterations: number;
  check: Sealed; // encrypts a known string to verify the passphrase
}
export interface IncidentRow extends Sealed { id: string }
export interface FileRow extends Sealed { id: string }

class SemaDB extends Dexie {
  meta!: Table<VaultMeta, string>;
  incidents!: Table<IncidentRow, string>;
  files!: Table<FileRow, string>;
  constructor() {
    super("sema");
    this.version(1).stores({ meta: "id", incidents: "id", files: "id" });
  }
}
export const db = new SemaDB();
```

Payload shapes (these live **inside** the encrypted blobs):

```ts
export type Incident = {
  title?: string;
  dateMode: "exact" | "approx" | "unknown";
  date?: string;
  platform?: string;
  category?: string;
  notes?: string;
  fileIds: string[];
  createdAt: string;
};
export type StoredFile = {
  name: string;
  mime: string;
  size: number;
  sha256: string;
  importedAt: string;
  bytes: ArrayBuffer;
};
```

---

## 4. Vault context (`sema/VaultContext.tsx`): unlock, lock, auto-lock

The key sits in a `useRef`, not in state, `localStorage`, or the DOM. Locking drops the reference.

```tsx
// sema/VaultContext.tsx
import {
  createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode,
} from "react";
import { db } from "./db";
import { deriveKey, open, seal, randomBytes, PBKDF2_ITERATIONS } from "./crypto";

const IDLE_MS = 5 * 60 * 1000; // lock after 5 minutes idle
const CHECK_TEXT = "sema-vault-v1";
const enc = new TextEncoder();
const dec = new TextDecoder();

type Ctx = {
  unlocked: boolean;
  hasVault: boolean | null;
  getKey: () => CryptoKey; // throws if locked
  create: (passphrase: string) => Promise<void>;
  unlock: (passphrase: string) => Promise<boolean>;
  lock: () => void;
};
const VaultCtx = createContext<Ctx | null>(null);

export function VaultProvider({ children }: { children: ReactNode }) {
  const keyRef = useRef<CryptoKey | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [unlocked, setUnlocked] = useState(false);
  const [hasVault, setHasVault] = useState<boolean | null>(null);

  useEffect(() => {
    db.meta.get("vault").then((m) => setHasVault(!!m));
  }, []);

  const lock = useCallback(() => {
    keyRef.current = null; // drop the only reference to the key
    setUnlocked(false);
    window.clearTimeout(timer.current);
  }, []);

  const arm = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(lock, IDLE_MS);
  }, [lock]);

  // Auto-lock: idle timer, plus lock when the tab is hidden.
  useEffect(() => {
    if (!unlocked) return;
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    const onHide = () => document.hidden && lock();
    document.addEventListener("visibilitychange", onHide);
    arm();
    return () => {
      events.forEach((e) => window.removeEventListener(e, arm));
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [unlocked, arm, lock]);

  const create = async (passphrase: string) => {
    const salt = randomBytes(16); // unique per vault
    const key = await deriveKey(passphrase, salt);
    const check = await seal(key, enc.encode(CHECK_TEXT));
    await db.meta.put({
      id: "vault",
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      check,
    });
    keyRef.current = key;
    setHasVault(true);
    setUnlocked(true);
  };

  const unlock = async (passphrase: string) => {
    const meta = await db.meta.get("vault");
    if (!meta) return false;
    try {
      const key = await deriveKey(passphrase, new Uint8Array(meta.salt), meta.iterations);
      const text = dec.decode(await open(key, meta.check)); // throws if wrong
      if (text !== CHECK_TEXT) return false;
      keyRef.current = key;
      setUnlocked(true);
      return true;
    } catch {
      return false; // clean failure, no detail leaked
    }
  };

  const getKey = () => {
    if (!keyRef.current) throw new Error("Vault is locked");
    return keyRef.current;
  };

  return (
    <VaultCtx.Provider value={{ unlocked, hasVault, getKey, create, unlock, lock }}>
      {children}
    </VaultCtx.Provider>
  );
}

export const useVault = () => {
  const c = useContext(VaultCtx);
  if (!c) throw new Error("VaultProvider missing");
  return c;
};
```

**Setup screen must show, before the passphrase is accepted** (from the ideation doc):

> If you lose this passphrase, your data cannot be recovered. This app cannot protect you if your device is monitored or shared.

Also enforce a minimum passphrase length (for example 12+ characters) and show a strength hint. **[REVIEW]** the exact policy.

---

## 5. File import checks (`sema/fileCheck.ts`)

Check the **bytes**, not the extension or the browser's MIME value.

```ts
// sema/fileCheck.ts
export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB demo cap

const SIGNATURES: Record<string, number[]> = {
  "image/png": [0x89, 0x50, 0x4e, 0x47],
  "image/jpeg": [0xff, 0xd8, 0xff],
  "application/pdf": [0x25, 0x50, 0x44, 0x46], // %PDF
};

export async function detectType(file: File): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  for (const [mime, sig] of Object.entries(SIGNATURES)) {
    if (sig.every((b, i) => head[i] === b)) return mime;
  }
  return null;
}

export async function validateFile(file: File) {
  if (file.size === 0 || file.size > MAX_BYTES) return { ok: false as const, reason: "size" };
  const mime = await detectType(file);
  if (!mime) return { ok: false as const, reason: "type" };
  return { ok: true as const, mime };
}
```

Import flow: validate → read bytes → `sha256Hex(bytes)` → build `StoredFile` → `sealJson` → `db.files.put`. The original file is never modified.

**Previews:** only use `URL.createObjectURL` on a blob built from the decrypted bytes with the **detected** MIME. Call `URL.revokeObjectURL` on close. Never inject file content as HTML.

---

## 6. API client (`api/client.ts`)

One wrapper so every call is `no-store`, credentialed only where needed, and failures look the same.

```ts
// api/client.ts
const BASE = import.meta.env.VITE_API_BASE as string;

export class ApiError extends Error {
  constructor(public status: number) {
    super("request_failed"); // deliberately generic
  }
}

export async function api<T>(
  path: string,
  init: RequestInit & { json?: unknown; csrf?: string } = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  if (init.csrf) headers.set("X-CSRF-Token", init.csrf);

  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    cache: "no-store",       // never reuse sensitive responses
    credentials: "include",  // HttpOnly session cookie
    referrerPolicy: "no-referrer",
  });
  if (!res.ok) throw new ApiError(res.status);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
```

Rules:

- **Never** put the reference, secret, tokens, or report content in a URL or query string. Use headers or a POST body.
- Show users **one** message for tracking failure, whether the reference or the secret was wrong (mirrors the server's uniform failure). Do not branch the UI on `404` versus `401` for tracking.
- No `console.log` of request bodies, responses, secrets, or errors that include them.
- Session tokens: prefer an **HttpOnly, Secure, SameSite=Strict cookie** set by the server. If a bearer token is unavoidable, hold it in memory only. **Never** in `localStorage` or `sessionStorage`.
- If cookies are used, send a CSRF token header on state-changing calls (`csrf` above) and have the server verify it.

---

## 7. Tracking secret handling

### 7.1 Show once (`components/SecretOnce.tsx`)

The API-02 response is the only time the secret exists in plaintext. Show it, make the user acknowledge, then clear it from memory.

```tsx
// components/SecretOnce.tsx
import { useEffect, useState } from "react";

export function SecretOnce(props: {
  reference: string;
  secret: string;
  onDone: () => void; // parent clears its copy
}) {
  const [saved, setSaved] = useState(false);

  // Clear on unmount so the secret doesn't linger in component state.
  useEffect(() => () => props.onDone(), []); // eslint-disable-line

  return (
    <section aria-labelledby="secret-h">
      <h2 id="secret-h">Save your tracking details now</h2>
      <p>Reference: <code>{props.reference}</code></p>
      <p>Secret: <code>{props.secret}</code></p>
      <p>
        You will not be shown the secret again. If it is lost, it cannot be
        recovered and you will need to start a new report.
      </p>
      <label>
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        I have saved these details somewhere safe
      </label>
      <button disabled={!saved} onClick={props.onDone}>Continue</button>
    </section>
  );
}
```

### 7.2 Entering a secret

```tsx
<input
  type="password"
  name="tracking-secret"
  autoComplete="off"
  spellCheck={false}
  autoCapitalize="off"
/>
```

- Keep the value in component state only. Clear it after submit.
- Don't offer "remember me" or browser save-password for the tracking secret.
- Don't echo the secret in error messages or analytics (there are none).

---

## 8. Explicit sharing boundary (`sema/ShareConfirm.tsx`)

Nothing leaves the device until this flow completes. This is the only code path that calls API-07.

```tsx
// sema/ShareConfirm.tsx  (shape of the flow)
type Step = "select" | "preview" | "confirm" | "sending" | "done";

// 1. select:  user ticks specific incidents/files (nothing pre-ticked)
// 2. preview: render exactly what will be sent, as plain text + file list
// 3. confirm: show who may access it and the limits; require a checkbox:
//             "I understand this will be sent to the demo reporting service"
// 4. send:    only now call the API-07 helper, then clear the selection
```

Rules:

- No default-selected items. No "share all" shortcut.
- The preview and the payload are produced from the **same object**, so they cannot drift apart.
- Text shown in the preview is rendered by React as text (see section 10).
- The C-7 consent text version and language are sent with the request, matching `consent_records`.
- Failure shows a generic message, keeps local data intact, and never retries silently.

---

## 9. Staff screens

### 9.1 UI guard (usability only)

```tsx
// components/RequireRole.tsx
import { ReactNode } from "react";

export function RequireRole({
  role, allowed, children,
}: { role: string | null; allowed: string[]; children: ReactNode }) {
  if (!role || !allowed.includes(role)) return <p>You don't have access to this page.</p>;
  return <>{children}</>;
}
```

This **only hides UI**. A user can edit the bundle in devtools. The server must enforce role, assignment, `case_access_blocks`, the evidence permission flag, and the reason code for API-20, as described in `security.md` section 5.5.

### 9.2 Behaviour rules

- Treat `404` from `/staff/reports/{id}` as "not available", with no hint whether the report exists.
- API-20 (evidence content) requires a **reason code** chosen from a fixed list before the request is sent. Download as an attachment; do not render staff-side evidence inline.
- Show the staff display name and a visible "Demo MFA code" hint on the MFA screen so nobody calls it real MFA.
- On logout: call the server to invalidate the session, clear all in-memory staff state, and navigate away.
- Clear staff state if the tab has been idle too long (reuse the idle-timer pattern from section 4).

---

## 10. Rendering and XSS rules

React escapes text by default. Keep it that way.

- **Never** use `dangerouslySetInnerHTML` with report data, incident text, filenames, or service directory content.
- Render descriptions with `white-space: pre-wrap`, not HTML conversion.
- Don't build links from user-supplied URLs. If links are needed, allow only `https:` and add `rel="noopener noreferrer"`.
- Never use `eval`, `new Function`, or inline event-handler strings.
- Don't inject third-party scripts, fonts via script, analytics, chat widgets, or ad tags.
- Pin dependency versions, commit the lockfile, run `npm audit` in CI, and review each new package.

---

## 11. Content-Security-Policy and headers

Set these on the **server or static host** (a `<meta>` CSP can't set `frame-ancestors`). Starting point for production builds of the Vite app:

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self' blob: data:;
  connect-src 'self' https://YOUR-API-ORIGIN;
  object-src 'none';
  base-uri 'none';
  form-action 'self';
  frame-ancestors 'none'

X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
X-Frame-Options: DENY
Permissions-Policy: camera=(), microphone=(), geolocation=()
Cache-Control: no-store        (for HTML and any authenticated data)
```

Notes:

- `blob:` is needed for previews of decrypted files. Keep it in `img-src` only.
- The Vite dev server injects inline scripts, so use a relaxed policy in dev and the strict one for the built app.
- If you avoid inline styles, `style-src 'self'` works. If a library needs inline styles, handle it with nonces rather than `'unsafe-inline'`.
- Replace `YOUR-API-ORIGIN` with the real API URL. No wildcard.

---

## 12. Demo banner, limits statement, quick exit

### Demo banner (every screen that touches the backend)

```tsx
// components/DemoBanner.tsx
export function DemoBanner() {
  return (
    <div role="status" style={{ position: "sticky", top: 0, zIndex: 1000 }}>
      Demo: fictional data only. Not a real reporting service. Do not enter real
      personal information or real evidence.
    </div>
  );
}
```

### Anonymity limits statement (show on the report form)

> Anonymous submission does not guarantee you cannot be identified. Your device, browser, network and any files you upload can reveal information. This is a demo and does not provide production security.

### Quick exit (optional) **[REVIEW]**

```tsx
// components/QuickExit.tsx
export function QuickExit() {
  const go = () => {
    window.location.replace("https://example.org/"); // neutral page, choose with specialists
  };
  return <button onClick={go}>Quick exit</button>;
}
```

A quick-exit button can help someone leave a screen fast, but it does **not** clear browser history or defeat a monitored device. Don't describe it as hiding the app. Label it honestly and have a safety specialist review its wording and behaviour.

---

## 13. Wording the UI must not use

| Don't write | Why |
|---|---|
| "Secure", "encrypted", "protected" about the server | No encryption at rest, no key separation |
| "End-to-end encrypted" | Only SEMA's local vault is encrypted by the user's key |
| "Anonymous" with no limits statement | Anonymity is not untraceability |
| "Malware-scanned", "metadata removed" | Simulated |
| "MFA-protected" | Fixed demo code |
| "Tamper-proof" | Insert-only by convention |
| "Deleted forever" | Backups not modelled |
| "Legally admissible", "proves authenticity" | A hash proves neither |
| "Hides itself", "undetectable", "defeats spyware" | Untrue and unsafe |
| Any hotline or emergency number | None may be hardcoded |

---

## 14. If you use Next.js instead of Vite

- Put SEMA components under `"use client"`. `indexedDB`, Dexie and `crypto.subtle` don't exist during server rendering, so never import them in a server component. Load SEMA with `dynamic(() => import(...), { ssr: false })`.
- Do **not** use server actions, route handlers, or `getServerSideProps` for any SEMA data. That would move evidence to the server and break the local-first boundary.
- Set the headers from section 11 in `next.config.js` under `headers()`. Next injects inline scripts, so a strict CSP needs a per-request nonce set in middleware. Test it before relying on it.
- Keep `NEXT_PUBLIC_` variables to non-secret values only (the API origin). Anything with that prefix is shipped to every browser.
- Use `export const dynamic = "force-dynamic"` or `no-store` fetches for authenticated pages so responses aren't cached.

---

## 15. Frontend security test checklist

- [ ] Lock, then inspect IndexedDB: no plaintext titles, notes, filenames or file bytes.
- [ ] Two encryptions of the same data have different IVs.
- [ ] Wrong passphrase shows one generic failure message.
- [ ] Vault auto-locks after idle and when the tab is hidden; key is gone after lock.
- [ ] Nothing sensitive is in `localStorage`, `sessionStorage`, URLs, or console output.
- [ ] A renamed `.exe` and a 50 MB file are both rejected on import.
- [ ] Share flow has nothing pre-selected, and the network tab shows **no** request until the final confirm.
- [ ] Tracking failure messages are identical for wrong reference and wrong secret.
- [ ] The secret screen can't continue until acknowledged, and the secret is gone from state afterwards.
- [ ] Staff pages: editing the role in devtools does not grant data (server still refuses).
- [ ] No `dangerouslySetInnerHTML`, no `eval`, no third-party scripts (`grep` the codebase).
- [ ] Built app serves with the CSP and headers from section 11, and the console shows no CSP violations.
- [ ] Demo banner appears on every backend-connected screen.

---

## 16. Needs qualified review before real use **[REVIEW]**

- PBKDF2 iteration count versus Argon2 (WASM) and target-device performance.
- Passphrase policy and any recovery design.
- Whether storing ciphertext in browser IndexedDB is acceptable for the real threat model (browser or OS compromise, shared devices).
- Quick-exit behaviour and wording.
- CSP, cookie and CSRF configuration on the real hosting.
- Full independent security review and penetration test (NFR-SEC-06, ASM-07).

*End of security-react-implementation.md.*

# SECURITY & DATA PRIVACY POLICY: FIN-LIT

Fin-Lit treats financial data security and user privacy as core architectural requirements.

---

### 1. Zero-Credential Architecture
- **Never Request Banking Secrets**: Fin-Lit never asks for, accepts, or stores UPI PINs, ATM PINs, bank OTPs, card CVVs, or NetBanking passwords.
- **No App Scraping**: Fin-Lit does not scrape payment apps or bypass OS sandboxes.
- **Consented Data Imports Only**: Supports manual logging and user-uploaded CSV statement imports (bounded to 512 KB / 2,000 rows, with CSV formula-injection neutralization and per-user SHA-256 idempotency keys).

---

### 2. Authentication, Sessions & Abuse Defense
- **Password Security**: Bcrypt hashing (cost 12), 8–72 byte enforcement, common-password rejection, and constant-time dummy verification on unknown emails to resist account enumeration.
- **Progressive Lockouts & Distributed Rate Limits**: PostgreSQL-backed distributed rate limiting (`RateLimitBucket`) keyed on trusted platform client IP and account identifier, paired with progressive account lockouts (5 fails → 5 min; 10 fails → 30 min) and optional Cloudflare Turnstile + honeypot bot defense.
- **Two-Factor Authentication (2FA)**: Optional RFC 6238 TOTP 2FA with AES-256-GCM encrypted secrets, 8 single-use SHA-256-hashed recovery codes, and step-up 2FA checks on password changes and account deletion.
- **Revocable Sessions**: HS256-pinned `HttpOnly`, `SameSite=Lax`, `Secure` JWT cookies (24-hour TTL) carrying a `sessionVersion` (`sv`) verified against PostgreSQL on every request, automatically rotated on password change, reset, 2FA change, or Sign Out All Devices.
- **Same-Origin CSRF Enforcement**: State-changing API routes verify `Origin` / `Referer` / `Sec-Fetch-Site` against the trusted application origin.

---

### 3. Strict User Data Isolation & Atomic Operations
- All financial tables enforce ownership via `userId`.
- All reads, updates, and deletes scope queries by authenticated `userId` (`updateMany` / `deleteMany` with `{ id, userId }`) and validate owned categories before persisting references.
- Multi-step mutations (transaction logging + budget spent updates, budget reallocations, token redemption, account erasure) execute inside Prisma `$transaction` blocks with conditional balance checks to prevent race conditions.

---

### 4. AI Privacy & Opt-In Safeguards
- **Local by Default**: External Gemini AI (`gemini-2.5-flash`) is **opt-in only** (`aiConsentGiven` defaults to `false`). Without opt-in, Fin-Lit runs 100% locally on the deterministic financial engine.
- **PII Stripping**: When opted in, only anonymized aggregate category totals and ratios are sent via `x-goog-api-key` header (never user names, emails, merchant strings, or raw transactions).
- **Per-User Quotas**: Burst (20/15m) and daily (100/24h) quotas prevent runaway inference spend.

---

### 5. Data Portability, Erasure & Security Contact
- Users can export all their data as JSON (`GET /api/settings/export`) or permanently erase their account and all associated records (`DELETE /api/auth/account`).
- Privacy Policy: `/privacy` | Terms of Service: `/terms` | RFC 9116 Security Contact: `/.well-known/security.txt` (`security@finlit.in`).

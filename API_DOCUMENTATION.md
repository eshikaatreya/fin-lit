# API DOCUMENTATION: FIN-LIT

All endpoints return JSON and validate inputs with server-side Zod schemas (`src/lib/validation.ts`). State-changing routes enforce same-origin CSRF checks, per-user authentication (via HS256 `HttpOnly` JWT verified against `sessionVersion`), and PostgreSQL-backed rate limits.

---

### 1. System Health
- `GET /api/health` — Public uptime probe returning `{ status: "ok", timestamp }` (no secrets or internal details).

---

### 2. Authentication, Sessions & Two-Factor Auth (2FA)
- `POST /api/auth/register` — Creates a user account (rate-limited `5/hr` per IP, bot protection, strong 8–72 byte password, uniform non-enumerating errors, emails verification link).
- `POST /api/auth/login` — Authenticates email/password with per-IP (`15/15m`) & per-account (`10/15m`) limits and progressive account lockouts (5 fails → 5m, 10 fails → 30m). Issues session cookie or `finlit_mfa_pending` cookie (`requiresTwoFactor: true`) when 2FA is active.
- `POST /api/auth/2fa/setup` — Password-verified generation of AES-256-GCM encrypted TOTP secret and `otpauth://` URI.
- `POST /api/auth/2fa/verify` — Activates 2FA (`mode: "enable"`, returns 8 single-use recovery codes once) or completes login 2FA challenge (`mode: "login"`).
- `POST /api/auth/2fa/disable` — Password + TOTP/backup-code verified removal of 2FA.
- `POST /api/auth/logout` — Clears session cookies; pass `{ "allDevices": true }` to increment `sessionVersion` and revoke all active sessions globally.
- `GET /api/auth/me` — Returns the authenticated user's safe profile (never exposes `passwordHash` or 2FA secrets).
- `POST /api/auth/forgot-password` — Rate-limited recovery link request (fails closed `503` if email provider unconfigured in production; never leaks tokens).
- `POST /api/auth/reset-password` — Atomically redeems one-time reset token, updates password, and increments `sessionVersion`.
- `POST /api/auth/verify-email` / `PUT /api/auth/verify-email` — Redeems or re-sends email verification link.
- `PUT /api/auth/password` — Changes password (requires step-up 2FA when enabled) and revokes other devices.
- `DELETE /api/auth/account` — Password + `"DELETE"` + optional 2FA verified atomic erasure of all user data and personal audit logs.

---

### 3. Dashboard & Analytics
- `GET /api/dashboard` — Authenticated user's deterministic summary, category breakdown, daily spending series, recent transactions, insights, and pending reallocation proposals.

---

### 4. Transactions & Unified Passbook
- `GET /api/transactions` — Paginated (`limit 1..100`, `offset >= 0`), filtered user transactions (`search`, `category`, `paymentMethod`, `type`).
- `POST /api/transactions` — Records a transaction inside an atomic `$transaction` updating monthly budget totals and verifying category ownership.
- `PUT /api/transactions` — Updates an owned transaction and adjusts budget spent deltas atomically.
- `DELETE /api/transactions?id=<uuid>` — Deletes an owned transaction and decrements monthly budget totals atomically.
- `POST /api/transactions/import` — Imports bank/UPI CSV (512 KB / 2,000-row cap, `10/hr` rate limit, CSV formula neutralization, batched `skipDuplicates` via per-user SHA-256 idempotency keys).
- `POST /api/transactions/simulate` — Local development only (returns `403` in production).

---

### 5. Budgets, Categories & Reallocation
- `GET /api/budgets?month=YYYY-MM` / `POST /api/budgets` — Fetches or updates monthly budget allocations.
- `GET /api/budgets/reallocate` / `POST /api/budgets/reallocate` — Proposes or atomically executes an approved budget transfer (`allocatedAmount >= amount` guard).
- `GET / POST / PUT / DELETE /api/categories` — Manages user custom categories (system defaults protected).

---

### 6. Fin-Lit AI Assistant
- `GET /api/ai/chat` — Returns `geminiConfigured`, `aiConsentGiven`, and `activeEngine` (`gemini-2.5-flash` or `deterministic`).
- `POST /api/ai/chat` — Rate-limited (`20/15m` burst, `100/24h` daily) grounded advisor using local engine by default or anonymized Gemini 2.5 Flash when opted in.
- `POST /api/ai/affordability` — Deterministic affordability check for a proposed purchase amount.
- `POST /api/ai/categorize` — Authenticated (`401` if signed out), rate-limited merchant category suggestion.

---

### 7. Subscriptions, Goals, Notifications & Settings
- `GET / POST / PUT / DELETE /api/subscriptions` — User-scoped recurring subscription management.
- `GET / POST / PUT / DELETE /api/savings-goals` — User-scoped milestone savings goals.
- `GET / PUT /api/notifications` — Lists or marks user-scoped notifications as read.
- `POST /api/recommendations/feedback` — Records user-scoped recommendation feedback and status updates.
- `GET / PUT /api/settings` — Fetches or updates user profile, benchmarks, and `aiConsentGiven` (uses `SAFE_USER_SELECT` omitting credentials).
- `GET /api/settings/export` — Rate-limited (`5/hr`) complete user JSON export (`Cache-Control: no-store`).
- `POST /api/onboarding` — Saves the 5-step onboarding profile, commitments, goals, and initial budget (`aiConsentGiven` defaults to `false`).

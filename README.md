# Fin-Lit
### AI-Powered Personal Financial Management & Intelligence Platform

> **"Understand your money. Control your spending. Build your financial future."**

Fin-Lit is a full-stack personal financial management platform tailored for India (INR `₹`, UPI workflows, Indian financial habits). It combines a deterministic financial calculation engine, a unified digital passbook, intelligent budgeting, two-factor account security, and an opt-in AI financial advisor.

---

## Key Product Pillars

1. **Deterministic Financial Engine**: Pure mathematical calculations for balances, spending velocity, month-end projections, and purchase affordability — arithmetic is never delegated to an LLM.
2. **Unified Digital Passbook (`/transactions`)**: Consolidated ledger across Google Pay, PhonePe, Paytm, BHIM, cards, net banking, and cash with SHA-256 per-user idempotency deduplication and CSV statement import.
3. **Intelligent Budget Management (`/budgets`)**: Category-level velocity tracking, healthy / approaching / exceeded status badges, and explicit user-authorized budget reallocations.
4. **Opt-In Fin-Lit AI Assistant (`/ai-assistant`)**: Dual-mode intelligence running locally by default (`deterministic`) with optional opt-in **Gemini 2.5 Flash** conversational reasoning using anonymized aggregate totals only (zero PII or raw transactions).
5. **5-Step Onboarding (`/onboarding`)**: Tailored financial profiling for **Students** and **Working Professionals**.
6. **Subscriptions & Savings Goals (`/subscriptions`, `/savings-goals`)**: Recurring bill tracking, renewal alerts, and milestone-based savings goals.
7. **Security-First Account Controls (`/settings`)**: Bcrypt password hashing, HS256 `HttpOnly` JWT sessions with server-side `sessionVersion` revocation, TOTP Two-Factor Authentication (2FA) with single-use backup codes, progressive login lockouts, PostgreSQL-backed distributed rate limiting, JSON data portability export, and atomic full-account erasure.

---

## Quick Start Guide

### 1. Prerequisites
- **Node.js**: v20+ recommended
- **PostgreSQL** database (local Postgres or Neon / Vercel Postgres)

### 2. Installation
```bash
git clone https://github.com/eshikaatreya/fin-lit.git
cd fin-lit

npm install
cp .env.example .env.local
# Fill in DATABASE_URL and AUTH_SECRET in .env.local

npx prisma db push
node scripts/seed-categories.mjs
```

### 3. Environment Variables
See [.env.example](./.env.example) for the full template:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (`sslmode=require` in production) |
| `AUTH_SECRET` | Yes (prod) | 32+ byte cryptographic secret for HS256 JWTs and AES-256-GCM 2FA secrets |
| `APP_URL` | Yes (prod) | Canonical origin used for email verification & password reset links |
| `RESEND_API_KEY` | Yes (prod) | Transactional email API key for verification & password reset links |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address |
| `GEMINI_API_KEY` | Optional | Google Gemini API key (`gemini-2.5-flash`) for opt-in AI reasoning |
| `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Optional | Cloudflare Turnstile bot protection on auth endpoints |

### 4. Running Locally & Testing
```bash
# Development server
npm run dev

# Automated financial & security test suite
npm test

# Production build
npm run build && npm start
```

---

## Technology Stack

- **Framework**: Next.js 16 (App Router), React 18, TypeScript
- **Styling & UI**: Tailwind CSS, Lucide Icons, Recharts, Northstar Dual-Theme (Dark & Light)
- **Database & ORM**: PostgreSQL + Prisma ORM
- **Validation & Security**: Zod v4, `jose` (HS256 JWT), `bcryptjs`, RFC 6238 TOTP (Node `crypto`), AES-256-GCM, PostgreSQL-backed rate limiting
- **AI Engine**: Deterministic TypeScript engine + opt-in Google Gemini 2.5 Flash (`x-goog-api-key` header)

---

## Project Documentation

- [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [AI_ARCHITECTURE.md](./AI_ARCHITECTURE.md)
- [SECURITY.md](./SECURITY.md)
- [CONTRIBUTING.md](./CONTRIBUTING.md)
- [CHANGELOG.md](./CHANGELOG.md)

---

## License

MIT License &copy; 2026 Fin-Lit Team.

# AI ARCHITECTURE: FIN-LIT
## The 5-Layer Financial Intelligence Engine

Fin-Lit's **5-Layer Intelligence Architecture** separates deterministic financial math from optional natural-language reasoning so authoritative balances, budgets, and projections are never fabricated by an LLM.

---

### Layer-by-Layer Specification

#### Layer 1: Financial Data (`src/lib/passbook/`, `prisma/schema.prisma`)
- Captures manual entries and user-uploaded CSV statements across UPI (GPay, PhonePe, Paytm, BHIM), cards, net banking, and cash.
- **Per-User Deduplication**: SHA-256 idempotency key scoped by `@@unique([userId, idempotencyKey])` prevents duplicate imports without cross-user collision.
- **PostgreSQL Data Isolation**: Every financial table is scoped to `userId` with strict server-side authorization.

#### Layer 2: Deterministic Financial Analytics Engine (`src/lib/financial-engine/`)
- Pure TypeScript deterministic engine calculating:
  - Total monthly inflow, expenditure, and discretionary pool
  - Daily spending velocity (`spent / daysElapsed`) and projected month-end spend
  - Category surplus / deficit variance and safe reallocation amounts
  - 0–100 Financial Health Score and purchase affordability thresholds
  - Indian merchant pattern categorization (100+ local brands)

#### Layer 3: Personalized AI Intelligence (`src/lib/ai/assistant.ts`)
- Operates in **Dual-Mode with Strict Opt-In**:
  - **Default Local Mode (`aiConsentGiven = false`)**: 100% local deterministic financial reasoning — zero external network calls, zero third-party data sharing.
  - **Opt-In Cloud Mode (`aiConsentGiven = true` + `GEMINI_API_KEY`)**: Uses Google **Gemini 2.5 Flash** (`gemini-2.5-flash`) via `x-goog-api-key` header with a 10-second `AbortController` timeout.
- **Privacy & Injection Guardrails**: Strips user names, emails, merchant strings, subscriptions, and goal names prior to external inference — sending only anonymized category aggregates and ratios alongside prompt-injection guardrails.

#### Layer 4: Actionable Recommendations (`src/app/api/budgets/reallocate/`, `src/app/api/ai/affordability/`)
- Generates purchase affordability verdicts and donor-to-recipient budget reallocation proposals.
- **Explicit User Consent**: Reallocations execute only after user confirmation via atomic conditional Prisma transactions (`allocatedAmount >= amount`) without altering actual transaction history or bank balances.

#### Layer 5: User Feedback & Learning (`src/app/api/recommendations/feedback/`)
- Persists user-scoped recommendation approvals, rejections, and feedback in `UserFeedback` and `AIRecommendation` tables to refine future suggestions without training shared models on private user data.

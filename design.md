# Fin-Lit — Website & Homepage Design Specification (`design.md`)

> **Product:** Fin-Lit — AI-Powered Personal Financial Management & Intelligence Platform (India / INR `₹`)
> **Design Language:** Northstar Dual-Theme Workspace (4-Color Inverted Palette + Softened Light Mode)
> **Source of Truth:** [globals.css](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/globals.css) · [tailwind.config.ts](file:///Users/eshikaatreya/Desktop/Fin-Lit/tailwind.config.ts) · [layout.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/layout.tsx) · [page.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/page.tsx) · [login/page.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/login/page.tsx)

---

## 1. Design Philosophy

Fin-Lit is designed to feel like a calm, high-contrast modern fintech command centre rather than a cluttered banking portal or basic CRUD expense sheet.

- **Low Eye-Strain Dual Theme:** Defaults to deep Midnight Navy (`#1A2130`) with warm Cream typography (`#FDFFE2`), and cleanly inverts to a glare-free warm off-white paper canvas (`#F6F7EE`) in Light Mode.
- **Architectural Layering:** Clear visual separation between **Canvas → Elevated Shell (`18px` radius) → Nested Cards (`14px` radius) → Inverted Contrast Bands** for high-priority AI recommendations.
- **India-First Data Clarity:** All currency values render in INR (`₹`) with tabular numerals (`tabular-nums`) for effortless vertical scanning, paired with explicit text labels and numeric indicators (never relying on color alone).
- **Calm, Purposeful Motion:** Smooth `0.3s ease` theme cross-fades, crisp `0.15s` hover lifts, staggered entrance animations, and animated velocity bars — with full `prefers-reduced-motion` support.

---

## 2. Color Palette & Dual-Theme Inversion

### 2.1 Core 4-Color Northstar Base Tokens

| Token | Hex | Dark Mode Role (Default) | Light Mode Role (Inverted) |
| :--- | :--- | :--- | :--- |
| `--cream` | `#FDFFE2` | Primary Ink / Inverted Band Surface | Base hue softened to `#F6F7EE` Canvas |
| `--sky` | `#83B4FF` | Major Accent (CTAs, Highlights, Charts) | Subtle Badge Tints & Inverted Band Borders |
| `--slate` | `#5A72A0` | Structural Borders & Minor Accent | Major Accent (CTAs, Eyebrows, Active Nav) |
| `--midnight` | `#1A2130` | Major Canvas & Card Base | Base hue softened to `#232B3D` Primary Ink |

### 2.2 Complete Semantic Token Matrix

| Semantic CSS Variable | Tailwind Alias | Dark Mode (`[data-theme="dark"]`) | Light Mode (`[data-theme="light"]`) |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `bg-canvas` | `#1A2130` | `#F6F7EE` |
| `--bg-header` | `.ns-header` | `rgba(26, 33, 48, 0.92)` | `rgba(246, 247, 238, 0.92)` |
| `--bg-sidebar` | `.ns-sidebar` | `rgba(33, 42, 61, 0.72)` | `rgba(239, 241, 228, 0.88)` |
| `--bg-elevated` | `bg-elevated` | `#212A3D` | `#EDF0E2` |
| `--bg-card` | `bg-surface` | `#1A2130` | `#FAFBF5` |
| `--bg-input` | `.ns-input` | `#151B28` | `#FAFBF5` |
| `--text-primary` | `text-ink` | `#FDFFE2` | `#232B3D` |
| `--text-muted` | `text-ink-muted` | `rgba(253, 255, 226, 0.78)` | `rgba(35, 43, 61, 0.76)` |
| `--text-subtle` | `text-ink-subtle` | `rgba(253, 255, 226, 0.65)` | `rgba(35, 43, 61, 0.62)` |
| `--accent-major` | `text-accent-major` | `#83B4FF` | `#5A72A0` |
| `--accent-major-text` | `text-accent-major-text` | `#1A2130` | `#FAFBF5` |
| `--accent-major-hover-bg` | `.ns-btn-primary:hover` | `#FDFFE2` | `#232B3D` |
| `--accent-minor` | `border-accent-minor` | `#5A72A0` | `rgba(90, 114, 160, 0.45)` |
| `--border-subtle` | — | `rgba(90, 114, 160, 0.35)` | `rgba(90, 114, 160, 0.20)` |
| `--border-card` | — | `rgba(90, 114, 160, 0.55)` | `rgba(90, 114, 160, 0.34)` |
| `--badge-bg` / `--badge-border` | `.ns-badge` | `rgba(131, 180, 255, 0.14)` / `0.42` | `rgba(131, 180, 255, 0.16)` / `rgba(90,114,160,0.38)` |
| `--pill-bg` / `--pill-text` | `.ns-pill` | `#FDFFE2` / `#1A2130` | `#232B3D` / `#FAFBF5` |
| `--band-bg` / `--band-text` | `.ns-band` | `#FDFFE2` / `#1A2130` | `#212A3D` / `#F6F7EE` |
| `--shadow-shell` | `shadow-shell` | `0 24px 50px rgba(0, 0, 0, 0.38)` | `0 14px 32px rgba(35, 43, 61, 0.08)` |
| `--logo-glow` | `shadow-logo-glow` | `0 0 12px #83B4FF` | `0 0 8px rgba(90, 114, 160, 0.45)` |

### 2.3 Financial Semantic Status Accents

| State | Usage | Dark Mode Foreground / BG | Light Mode Foreground / BG |
| :--- | :--- | :--- | :--- |
| **Healthy / Positive** | Safe pace, remaining budget, savings | `#83B4FF` / `rgba(131, 180, 255, 0.14)` | `#35608C` / `rgba(131, 180, 255, 0.18)` |
| **Warning / Elevated** | > 80% budget used, daily pace spike | `#F7D08A` / `rgba(247, 208, 138, 0.14)` | `#9A5B13` / `rgba(217, 119, 6, 0.12)` |
| **Danger / Overspent** | > 100% budget exceeded, outflows, sign-out | `#FF8E9E` / `rgba(255, 142, 158, 0.14)` | `#B4233C` / `rgba(225, 29, 72, 0.10)` |

### 2.4 Theme Persistence & Zero-Flash Boot
- An inline `<script>` in [layout.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/layout.tsx) reads `localStorage.getItem("finlit-theme")` before first paint (defaulting to `"dark"`), synchronizing both `data-theme` and the `.dark` class on `<html>`.
- Clicking the pill toggle in the top-right header switches themes across all surfaces in `0.3s ease`.

---

## 3. Typography & Numeric Precision

- **Font Stack:** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` with `-webkit-font-smoothing: antialiased` and `line-height: 1.6`.
- **Monospace Accents:** Used for health scores, chart day ticks, payment method tags (`UPI`, `CREDIT_CARD`), and reference IDs.
- **Currency Formatting:** Every INR (`₹`) figure applies `.tabular-nums` (`font-variant-numeric: tabular-nums`) so digits align cleanly across cards and tables.

| Text Role | Tailwind Classes | Usage |
| :--- | :--- | :--- |
| Page Hero Title | `text-2xl sm:text-3xl font-extrabold tracking-tight text-ink` | Main greeting & page titles (accent phrase in `text-accent-major`) |
| Section Heading | `text-base font-bold text-ink` | Chart, insights, and transaction panels |
| KPI Metric Value | `text-2xl font-extrabold tabular-nums` | Monthly Inflow, Expenditure, Remaining, Savings |
| Eyebrow / KPI Label | `text-[10px]–text-[11px] font-bold uppercase tracking-wider text-accent-major` | Card titles, sidebar group headers, badge copy |
| Body / Subtitles | `text-xs–text-sm text-ink-muted` | Explanatory copy, insight summaries |
| Metadata / Captions | `text-[10px]–text-xs text-ink-subtle` | Dates, payment methods, utilization footnotes |

---

## 4. Reusable Surface & Component Primitives

Defined under `@layer components` in [globals.css](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/globals.css):

| Class | Geometry & Styling | Behavior |
| :--- | :--- | :--- |
| `.ns-header` | Frosted `--bg-header`, `backdrop-filter: blur(10px)`, bottom `--border-subtle` | Sticky top navbar (`h-16`, `z-40`) & mobile bottom nav |
| `.ns-sidebar` | Translucent `--bg-sidebar`, `backdrop-filter: blur(10px)`, right `--border-subtle` | Desktop left rail (`w-64`, `hidden lg:flex`) |
| `.ns-shell` | `--bg-elevated`, `1px solid var(--accent-minor)`, `rounded-[18px]`, `shadow-shell` | Primary section containers, dropdowns, modals |
| `.ns-card` | `--bg-card`, `1px solid var(--border-card)`, `rounded-[14px]` | KPI tiles, insight cards, transaction rows |
| `.ns-card-hover` | Adds hover lift (`translateY(-2px)`), border shifts to `--accent-major`, elevates shadow | Interactive cards and list items |
| `.ns-band` | Inverted canvas (`--band-bg` / `--band-text`), `rounded-[18px]` | High-contrast AI Reallocation callouts & Sidebar Passbook card |
| `.ns-badge` | Translucent sky tint (`--badge-bg`), pill radius (`9999px`), `font-semibold` | Eyebrow pills (`AI • IN`, insight tags, categories) |
| `.ns-pill` | High-contrast solid pill (`--pill-bg` / `--pill-text`), `font-bold` | Health Score badge, chart hover tooltips, unread notification count |
| `.ns-btn-primary` | Solid `--accent-major` / `--accent-major-text`, `rounded-[10px]`, `font-bold` | Hover lifts `-2px` & inverts to `--accent-major-hover-bg` |
| `.ns-btn-secondary` | Transparent bg, `1.5px solid var(--accent-minor)`, `rounded-[10px]` | Hover lifts `-2px` & highlights border/text to `--accent-major` |
| `.ns-toggle` | Pill button (`9999px`), `1.5px solid var(--toggle-border)` | Light/Dark theme switch (`translateY(-1px)` hover) |
| `.ns-input` | `--bg-input`, `1px solid var(--border-card)`, `rounded-[10px]` | Focus ring `0 0 0 3px var(--badge-bg)` + `--accent-major` border |
| `.ns-logo-dot` | `12px` circular dot in `--accent-major` with `--logo-glow` | Gentle 3.2s `nsPulseGlow` breathing animation |

---

## 5. Motion & Micro-Interaction System

| Animation / Transition | Spec | Usage |
| :--- | :--- | :--- |
| Theme Cross-Fade | `0.3s ease` on `background-color`, `color`, `border-color`, `box-shadow` | Seamless Light ↔ Dark theme inversion |
| Tactile Hover Lift | `0.15s ease`, `translateY(-2px)` (cards/buttons) or `-1px` (toggle) | Primary buttons, cards, dropdown actions |
| Entrance Reveal (`.ns-animate-in`) | `@keyframes nsFadeUp` (`14px` → `0`, `0.42s cubic-bezier(0.22, 1, 0.36, 1)`) | Sections & staggered KPI cards (`.ns-delay-1`..`4` at `60ms` steps) |
| Chart Bar Fill (`.ns-bar-animate`) | `@keyframes nsBarGrow` (`scaleY(0.08)` → `1`, `0.55s`, `35ms * index` stagger) | Daily Spending Velocity bars on Dashboard |
| Logo Pulse (`.ns-logo-dot`) | `@keyframes nsPulseGlow` (`scale(1)` ↔ `1.12`, `3.2s ease-in-out infinite`) | Navbar brand beacon |
| **4-Beat Opening Choreography** (`useOpeningAnimation`, ~2.2s, once per session) | **Beat 1 (`0–420ms`):** Frame rise (`.ns-open-frame`), header glide (`.ns-open-header`), beacon scale (`.ns-open-beacon`) → **Beat 2 (`240–880ms`):** Hero + 4 staggered KPI cards (`.ns-open-card`) with progressive inner text reveal (`.ns-open-card-inner`) → **Beat 3 (`760–1450ms`):** Contrast band & lower panels (`.ns-open-band`, `.ns-open-panel`) + velocity bars → **Beat 4 (`1140–2200ms`):** Desktop sidebar horizontal expansion (`.ns-open-sidebar`) & cascading nav items (`.ns-open-nav-item`) | First open of `/login` and `/` Dashboard (stored in `sessionStorage`) |
| Reduced Motion | `@media (prefers-reduced-motion: reduce)` | Disables all keyframe animations & collapses transitions to `0.01ms` |

---

## 6. Global Website Architecture & Navigation Shell

### 6.1 Application Frame ([layout.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/layout.tsx))
- Full-height flex column: sticky top **`Navbar`** (`h-16`) above a horizontal flex body containing the desktop **`Sidebar`** (`w-64`) and centered scrollable **`<main>`** container (`max-w-7xl mx-auto`, `px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-10`).
- **Auth Route Isolation:** On `/login`, `/signup`, `/forgot-password`, `/reset-password`, and `/verify-email`, `Sidebar` returns `null` and `Navbar` hides authenticated actions (Add Transaction, Account Menu, Notifications), keeping only the `FIN-LIT` logo and Theme Toggle Pill.

### 6.2 Top Navigation Bar ([Navbar.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/components/layout/Navbar.tsx))
- **Left:** Glowing `.ns-logo-dot` + `FIN-LIT` wordmark (`-LIT` in `text-accent-major`) + `AI • IN` badge + desktop subtitle (*"Understand your money. Control your spending."*).
- **Right Controls (Authenticated):**
  1. **Add Transaction** (`.ns-btn-primary` with `+` icon → opens `AddTransactionModal`)
  2. **Account Menu** (`.ns-card` avatar initial, user name, occupation/email → dropdown with Profile & Settings, Onboarding Wizard, and Sign Out)
  3. **Notification Bell** (`.ns-card` icon button with `.ns-pill` unread counter → dropdown with budget/AI alerts & *Mark all read*)
  4. **Theme Toggle Pill** (`.ns-toggle` with Sun/Moon icon + `"Light Mode"` / `"Dark Mode"`)

### 6.3 Sidebar & Mobile Navigation ([Sidebar.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/components/layout/Sidebar.tsx))
- **Desktop (`lg:flex`):** 9 navigation links (`Dashboard`, `My Transactions`, `Budgets`, `Fin-Lit AI` with `AI` badge, `Subscriptions`, `Savings Goals`, `Profile & Settings`, `Onboarding Wizard`, `Security Lab`). Active item uses solid `--accent-major` fill with `--accent-major-text` and a subtle `translate-x-0.5` shift. Anchored at the bottom is an inverted **`.ns-band` UPI Passbook Active** card (`Zero-Credential` · `100% INR`).
- **Mobile (`lg:hidden`):** Sticky bottom bar (`.ns-header`, `fixed bottom-0`) showing the first 5 primary destinations (`Dashboard`, `My`, `Budgets`, `Fin-Lit`, `Subscriptions`) with icon + compact label.

### 6.4 Full Website Route Map

| Route | Screen | Purpose |
| :--- | :--- | :--- |
| `/` | **Homepage — Dashboard** | Financial Intelligence Command Centre (detailed in Section 7) |
| `/transactions` | Unified Digital Passbook | Search/filter ledger, Add/Edit/Delete transactions, UPI simulator, CSV statement import |
| `/budgets` | Intelligent Budget Management | Category progress gauges, velocity, month-end projections, AI rebalancing, create/delete custom categories |
| `/ai-assistant` | Fin-Lit AI Advisor | Context-grounded chat (`Gemini 2.5 Flash Live` / `Deterministic Engine` badge), affordability calculator, 5-layer pipeline card |
| `/subscriptions` | Subscription Management | Recurring burn rate, Add/Edit/Delete subscriptions, active/paused toggles, price-change tracking & renewal countdowns |
| `/savings-goals` | Savings Goals & Milestones | Cumulative wealth contrast band, Add/Edit/Delete goal cards, quick fund deposit modal |
| `/settings` | Profile & Account Settings | Benchmarks, Email Verification status/resend, connected payment sources, AI consent, JSON export, Change Password, Delete Account |
| `/onboarding` | 5-Step Onboarding Wizard | Student vs. Working Professional financial profiling & initial budget setup (pre-filled from session) |
| `/security-lab` | Security Lab | Interactive security architecture showcase with ambient motion effects |
| `/login` & `/signup` | Authentication Entry | Centered Northstar auth shells (Email + Password, HttpOnly JWT sessions, Forgot Password link) |
| `/forgot-password` & `/reset-password` | Account Recovery | 1-hour SHA-256 hashed token password reset flow (Resend email delivery + preview-link fallback) |
| `/verify-email` | Email Verification | 24-hour token confirmation screen verifying user email ownership |

---

## 7. Homepage Design Blueprint (`/` — Command Centre & Entry Flow)

Source: [src/app/page.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/page.tsx) · Entry Gate: [src/middleware.ts](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/middleware.ts) → [src/app/login/page.tsx](file:///Users/eshikaatreya/Desktop/Fin-Lit/src/app/login/page.tsx) · Data Endpoint: `GET /api/dashboard`

### 7.0 Visitor Entry Flow
- **Unauthenticated Visitors:** Opening `/` redirects via Edge Middleware (`307`) to `/login` — a distraction-free centered `.ns-shell` card (`max-w-md`) featuring the `Private & Encrypted Personal Finance` badge, Email/Password inputs (`.ns-input`), **Forgot password?** link, **Sign In** primary CTA, and a link to `/signup` (zero demo personas).
- **First-Time Sign-Up:** Creating an account at `/signup` issues a signed `HttpOnly` JWT session and routes straight into the **5-step Onboarding Wizard (`/onboarding`)** before landing on the personal Dashboard Homepage (`/`).
- **Returning Authenticated Users:** Opening `/` loads their strictly isolated real-time financial command centre directly from PostgreSQL.

### 7.1 Visual Layout Wireframe (Desktop `>= 1024px`)

```text
+---------------------------------------------------------------------------------+
| [●] FIN-LIT [AI • IN]          [+ Add Transaction] [User v] [Bell] [Light Mode] |  <- Sticky .ns-header (64px)
+-----------------+---------------------------------------------------------------+
| WORKSPACE       | +-----------------------------------------------------------+ |
| [■ Dashboard]   | | [✦ Fin-Lit Financial Intelligence Command Centre]         | |
|   Transactions  | | Clarity for your money, <User Name>.     [Health  ( 82 )] | |  <- Section A:
|   Budgets       | | X days into Month • Safe spend: ₹X/day                    | |     Hero .ns-shell
|   Fin-Lit AI    | |-----------------------------------------------------------| |
|   Subscriptions | | [Monthly Inflow] [Expenditure] [Remaining] [Net Savings]  | |     4-col KPI grid
|   Savings Goals | +-----------------------------------------------------------+ |
|   Settings      |                                                               |
|   Onboarding    | +-----------------------------------------------------------+ |
|   Security Lab  | | [✦] AI Action Recommended: Rebalance Budget [Review ->]   | |  <- Section B:
|                 | +-----------------------------------------------------------+ |     Inverted .ns-band
|                 |                                                               |
|                 | +-----------------------------------+ +---------------------+ |
|                 | | Daily Spending Velocity  ₹X/day   | | Category Dist.  ->  | |  <- Section C:
|                 | |   ▄   █   ▄   █   ▆   ▄   █       | | Food      ████░ 82% | |     2:1 Analytics Grid
|                 | |  [■ Safe Pace] [■ Elevated Spend] | | Groceries ██░░░ 45% | |     (.ns-shell × 2)
|                 | +-----------------------------------+ +---------------------+ |
|                 |                                                               |
|                 | +---------------------+ +-----------------------------------+ |
| +-------------+ | | Fin-Lit AI Insights | | Recent Transactions     View All->| |  <- Section D:
| | UPI Passbook| | | [Insight Card 1]    | | [↗] Merchant • Cat • UPI   -₹450 | |     1:2 Activity Grid
| | Zero-Cred   | | | [Insight Card 2]    | | [↘] Salary   • Inc • BANK +₹85k  | |     (.ns-shell × 2)
| +-------------+ | +---------------------+ +-----------------------------------+ |
+-----------------+---------------------------------------------------------------+
```

### 7.2 Section-by-Section Specification

#### Section A — Hero Workspace Shell & 4 Primary KPI Cards
- **Container:** `.ns-shell p-6 sm:p-7 ns-animate-in` divided into a top greeting header (`border-bottom: 1px solid var(--border-subtle)`) and a 4-card metric row below.
- **Greeting Block:**
  - Eyebrow `.ns-badge`: `Sparkles` icon + `FIN-LIT FINANCIAL INTELLIGENCE COMMAND CENTRE`.
  - Headline: `Clarity for your money, {user.fullName}.` with user's name highlighted in `text-accent-major`.
  - Subcopy: Shows elapsed days in current month and deterministic safe daily spending allowance (`Math.floor(totalRemainingBudget / Math.max(1, daysRemaining))`) formatted in INR `₹/day`.
- **Financial Health Score Card:** Nested `.ns-card` on the right displaying tier label (`>= 80`: *Tier-1 Excellent*, `>= 60`: *Healthy Pace*, else *Needs Review*) beside a `48px × 48px` `.ns-pill` monospace score circle.
- **4-Column Metric Grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5`):**
  1. **Monthly Inflow** (`ns-delay-1`): `TrendingUp` badge icon, `summary.totalIncome`, subtitle *"Take-home salary & allowance"*.
  2. **Total Expenditure** (`ns-delay-2`): `TrendingDown` danger-tinted icon (`--status-danger-bg`), `summary.totalExpenditure`, subtitle `{budgetUtilizationPercentage}% of allocated budget`.
  3. **Remaining Budget** (`ns-delay-3`): `Wallet` badge icon, value highlighted in `text-accent-major`, subtitle `{daysRemaining} days remaining in month`.
  4. **Actual Net Savings** (`ns-delay-4`): `PiggyBank` badge icon, `summary.monthlyActualSavings`, subtitle `{savingsRatePercentage}% savings rate`.

#### Section B — Inverted Contrast AI Reallocation Banner (Conditional)
- Renders whenever `pendingRecommendations.length > 0`.
- **Container:** `.ns-band p-5 sm:p-6 shadow-shell ns-animate-in ns-delay-2` — flips to high-contrast **Cream (`#FDFFE2`) on Dark** and **Slate-Midnight (`#212A3D`) on Light** so actionable AI recommendations immediately draw the eye.
- **Content:** Icon tile, recommendation title + outlined `AI ACTION RECOMMENDED` pill, rationale description, and `.ns-btn-primary` **`Review & Approve →`** CTA that launches `ReallocationModal` (requiring explicit user consent).

#### Section C — Analytics Split Grid (`grid-cols-1 lg:grid-cols-3 gap-6`)
1. **Daily Spending Velocity (`lg:col-span-2`, `.ns-shell p-6`):**
   - Header shows date range (`Day 1 to Day {daysPassed}`) and right-aligned `Average Velocity` (`₹/day`).
   - **Custom Animated Bar Chart (`h-56`):** Each day renders an animated bar (`.ns-bar-animate` with `35ms` progressive delay). Bars above daily safe budget shift from `--accent-major` (*Within Safe Pace*) to `--status-warn` (*Elevated Spend*). Hovering reveals a floating `.ns-pill` tooltip (`Day N: ₹Amount`).
   - Footer displays color legend and daily benchmark (`totalAllocatedBudget / totalDaysInMonth`).
2. **Category Distribution (`lg:col-span-1`, `.ns-shell p-6`):**
   - Header with **`Manage →`** link to `/budgets`.
   - Lists top 6 categories with spent amount, share percentage, and `h-2` progress track filled dynamically by threshold: `> 100%` (`--status-danger`), `> 80%` (`--status-warn`), healthy (`--accent-major`).
   - Footer summarizes `Discretionary Utilized` percentage.

#### Section D — Intelligence & Passbook Activity Grid (`grid-cols-1 lg:grid-cols-3 gap-6`)
1. **Fin-Lit AI Insights (`lg:col-span-1`, `.ns-shell p-6`):**
   - Header with `Sparkles` icon and **`Ask AI →`** link to `/ai-assistant`.
   - Displays up to 3 `.ns-card ns-card-hover` insight cards, each with bold title, uppercase `.ns-badge` category tag, and concise summary.
2. **Recent Transactions (`lg:col-span-2`, `.ns-shell p-6`):**
   - Header with *"Unified passbook feed across connected UPI sources"* subtitle and **`View All →`** link to `/transactions`.
   - Stacked `.ns-card ns-card-hover` rows featuring directional icon (`ArrowDownRight` for Income / `ArrowUpRight` for Expense), merchant name, `Category • Date • Payment Method` metadata, right-aligned signed tabular INR amount (`+₹` in `text-accent-major`, `-₹` in `text-ink`), and `✓ Verified` label.

#### Loading Skeleton & Interactive Modals
- **Loading State:** Mirrors the exact page geometry (`h-32` hero block → 4-column `h-32` KPI grid → 2:1 `h-80` analytics grid) using `animate-pulse bg-elevated` blocks with `--border-subtle`.
- **Modals Mounted on Main Page:**
  - `ReallocationModal`: Visualizes surplus donor → deficit recipient transfer, rationale, impact analysis, and explicit Approve / Decline buttons; refreshes dashboard data on approval.
  - `AddTransactionModal`: Triggered from the Navbar CTA (or page state) with live AI auto-categorization preview.

---

## 8. Responsive & Accessibility Checklist

- **Breakpoints:**
  - **Mobile (`< 640px`):** Single-column stacked KPI cards and panels, compact header controls, sticky 5-item bottom navigation bar (`pb-24` clearance on `<main>`).
  - **Tablet (`640px–1023px`):** 2-column KPI grid, full Navbar labels visible, bottom navigation bar remains active.
  - **Desktop (`>= 1024px`):** Persistent `w-64` left sidebar, 4-column KPI row, 2:1 and 1:2 asymmetric dashboard grids constrained to `max-w-7xl`.
- **Accessibility:**
  - Theme toggle and Sound toggle expose `aria-label` and `aria-pressed` state.
  - Budget & velocity status never relies on color alone — always paired with explicit labels (*Healthy*, *Approaching Limit*, *Exceeded Limit*, *Within Safe Pace*, *Elevated Spend*) and exact numerical percentages/amounts.
  - Full `prefers-reduced-motion: reduce` override across all animations, canvas loops, curtains, and transitions.

---

## 9. Public Landing Page & Blended Motion System

Fin-Lit separates the **unauthenticated public landing experience** from the **authenticated workspace** directly at `/` via server-verified session cookies (`src/app/page.tsx` + `src/components/layout/AppShell.tsx`), eliminating any layout flash.

### 9.1 Public Landing Experience (`/` when signed out)
Rendered full-bleed by `src/components/landing/LandingExperience.tsx`:
- **Landing-Only Financial Motion-Picture Background (`.fl-ambient-stage`):** Strictly scoped to the landing page and unmounted once the user signs in. Combines an animated Midnight-to-Slate sweep, scroll-reactive radial gradients, 3 drifting aurora blobs, subtle dot grid, parallax SVG compound growth curve, and an HTML5 `<canvas>` rendering breathing ascending growth bars, mouse-linked luminous particles, coin rings, and rising Indian financial glyphs (`₹`, `%`, `+`, `↗`).
- **Hero & Financial Pulse:** Word-by-word pushing-up headline reveal, spotlight metric cards, and an interactive **INR Compound Growth Explorer (SIP)** (`₹1,000–₹50,000/mo`, `5Y / 10Y / 20Y`, interactive crosshair tooltip).
- **Rising Cream (`#FDFFE2`) Scroll Wash:** Smooth scroll-driven viewport wash transitioning into high-contrast Cream (`#FDFFE2`) learning modules, an interactive **50/30/20 INR Framework Modal** (`₹25,000`–`₹1,20,000`), and the **Quick Money Questions** accordion.
- **Guided Financial Chapters:** Interactive 6-chapter Indian financial literacy curriculum with Curriculum Mastery bar, track filter pills (`All`, `Budgeting`, `Investing`, `Credit & Debt`), clickable lesson checklist modal, and confetti + chime celebration.

### 9.2 Global Workspace Motion, Transitions & Tactile Sound (`MotionShellProvider`)
Active across the authenticated Dashboard, all subpages, and Auth pages (`src/components/providers/MotionShellProvider.tsx`, `src/lib/sound.ts`):
- **4-Beat Opening Choreography Preserved:** The session-once 2.2s opening sequence (`useOpeningAnimation`) remains active on Dashboard, Navbar, Sidebar, and Login.
- **Scroll-Blending Color Gradient (`.ns-app-ambient > .ns-scroll-gradient`):** Subtle dual radial gradient that dynamically shifts (`--grad-x`, `--grad-y`, `--grad2-x`, `--grad2-y`) as the user scrolls, paired with a 3.5px top scroll progress bar (`.ns-scroll-progress`) — tuned softly for both Dark and Light modes, with **zero** financial canvas glyphs inside the logged-in workspace.
- **Liquid-Wipe Buttons & Click Ripple:** `.ns-btn-primary`, `.ns-btn-secondary`, `.ns-toggle`, and `.fl-btn` feature left-to-right `scaleX(0 → 1)` liquid fills (`::before`), diagonal shimmer sweeps (`::after`), tactile click ripples (`.btn-ripple`), and pulse rings (`.is-activating`).
- **60fps Content-Area Liquid Wipe & Landing Curtain:** Inside the signed-in workspace (e.g., Dashboard ↔ My Transactions ↔ Budgets), the Navbar and Sidebar remain anchored while a GPU-composited (`translate3d` + `opacity`, `contain: strict`) theme-matched liquid wipe (`.ns-content-wipe`) sweeps cleanly left-to-right across the content area (`500ms` enter with luminous Sky→Cream leading edge and destination title pill → `120ms` pause synced to Next.js `pathname` → `500ms` exit + `450ms` gentle upward page glide-in). The full-screen left-to-right branded curtain (`.ns-page-transition`) is reserved for the public Landing Page → `/login` or `/signup` boundary at the same deliberate `500ms / 120ms / 500ms` cadence.
- **Tactile Web Audio Click Sound:** Zero-dependency synthesized click feedback (`playClickSound("primary" | "soft")`, `playSuccessChime()`) on interactive buttons and navigation links, controlled via a persistent Sound On/Off toggle in the header (`localStorage: finlit-sound-enabled`).

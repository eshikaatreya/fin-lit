"use client";

import { useState } from "react";
import {
  ArrowDown, ArrowRight, Check, ChevronDown, CircleAlert, Database,
  Fingerprint, Gauge, LockKeyhole, Radar, ShieldCheck, Sparkles,
} from "lucide-react";

const lessons = [
  {
    id: "ownership",
    icon: Fingerprint,
    number: "01",
    title: "Record ownership checks",
    severity: "HIGH",
    summary: "A login proves who you are. It does not prove that every record ID you send belongs to you.",
    story: "Imagine Alice is signed in and changes a subscription using its ID. If the server updates by ID alone, a guessed or leaked ID belonging to Bob could change Bob’s record.",
    weak: "update({ where: { id }, data: { status } })",
    strong: "updateMany({ where: { id, userId: session.userId }, data: { status } })",
    fix: "Include the signed-in user ID in every read, update, and delete condition. Return the same ‘not found’ response when the record is missing or belongs to someone else.",
    iconLabel: "Identity check",
  },
  {
    id: "throttle",
    icon: Gauge,
    number: "02",
    title: "Login abuse and throttling",
    severity: "HIGH",
    summary: "Without request limits, automated clients can make many password guesses or flood account creation.",
    story: "Password hashing makes each guess more expensive for the server. That protects stored passwords, but it can also make a flood of login attempts expensive to serve.",
    weak: "POST /api/auth/login → bcrypt compare → repeat",
    strong: "IP + account limits → progressive delay → generic response",
    fix: "Add edge or server-side rate limits, monitor repeated failures, and use a generic login error. Add signup abuse controls; choose CAPTCHA only when risk signals justify it.",
    iconLabel: "Traffic control",
  },
  {
    id: "sessions",
    icon: LockKeyhole,
    number: "03",
    title: "Session revocation",
    severity: "MEDIUM",
    summary: "A signed session cookie can remain valid until expiry, even after a password change, unless the app checks revocation.",
    story: "If a user changes their password because a device was lost, old signed tokens should stop working too. A seven-day expiry by itself leaves a window where an old token may still be accepted.",
    weak: "JWT valid until exp (up to 7 days)",
    strong: "JWT sessionVersion must match current user version",
    fix: "Track a user session version or server-side session ID. Increment or revoke it on password change, account recovery, and sign-out-all-devices. Keep the expiry short enough for your risk level.",
    iconLabel: "Session lifecycle",
  },
  {
    id: "imports",
    icon: Database,
    number: "04",
    title: "Bounded imports and API work",
    severity: "MEDIUM",
    summary: "A large CSV can use memory, database time, and function execution time faster than a server can recover.",
    story: "The current import reads the whole body, loads every existing idempotency key, then inserts records one at a time. Repeated large requests multiply that work.",
    weak: "Read all rows → load all keys → insert sequentially",
    strong: "Body cap → row cap → bounded query → chunked transaction",
    fix: "Set request byte and row limits before parsing. Bound database reads and writes, validate every row, and add per-user import rate limits. Make duplicate handling safe under concurrent requests.",
    iconLabel: "Resource guard",
  },
  {
    id: "errors",
    icon: Radar,
    number: "05",
    title: "Safe errors and secret handling",
    severity: "MEDIUM",
    summary: "Detailed server errors help operators debug, but returning raw database errors can expose internals to callers.",
    story: "A response containing table names, constraints, or query details gives an attacker useful hints. The same details belong in protected server logs, not the public response.",
    weak: "return { error: error.message }",
    strong: "log(error) → return { error: 'Request failed' }",
    fix: "Return stable, generic client messages with a request ID. Keep detailed logs access-controlled and scrub secrets. Store production secrets in the hosting provider, rotate exposed credentials, and keep them out of browser bundles and git history.",
    iconLabel: "Information boundary",
  },
];

export default function SecurityLabPage() {
  const [active, setActive] = useState(0);
  const [simulated, setSimulated] = useState(false);
  const lesson = lessons[active];
  const ActiveIcon = lesson.icon;

  return (
    <div className="security-lab relative space-y-7 pb-8">
      <div className="lab-orb lab-orb-one" aria-hidden="true" />
      <div className="lab-orb lab-orb-two" aria-hidden="true" />

      <section className="lab-hero ns-shell relative overflow-hidden p-6 sm:p-9 ns-animate-in">
        <div className="lab-grid" aria-hidden="true" />
        <div className="relative z-10 max-w-3xl">
          <div className="ns-badge inline-flex items-center gap-2 px-3 py-1 text-[11px] uppercase tracking-wider">
            <ShieldCheck className="h-3.5 w-3.5" /> Safe, local learning demo
          </div>
          <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-5xl">
            Security, <span className="text-accent-major">made understandable.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-muted sm:text-base">
            Walk through the risks found in this project’s code, learn how an issue becomes impact,
            and see the defensive pattern that closes the gap. Everything below is simulated with sample data.
          </p>
          <a href="#lesson" className="ns-btn-primary mt-6 inline-flex items-center gap-2 px-4 py-3 text-sm">
            Start the walkthrough <ArrowDown className="h-4 w-4" />
          </a>
        </div>
        <div className="lab-scan" aria-hidden="true" />
        <div className="absolute right-7 top-7 hidden h-24 w-24 items-center justify-center rounded-full border border-[var(--badge-border)] text-accent-major sm:flex">
          <div className="absolute inset-2 rounded-full border border-dashed border-[var(--border-card)] lab-spin" />
          <ShieldCheck className="h-9 w-9" />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3 ns-animate-in ns-delay-1" aria-label="Audit summary">
        {[
          ["5", "learning modules", "From the code review"],
          ["3", "ownership checks", "Need user scoping"],
          ["0", "real exploit actions", "This page is a simulation"],
        ].map(([value, label, hint]) => (
          <div className="ns-card ns-card-hover p-5" key={label}>
            <div className="text-3xl font-black tabular-nums text-accent-major">{value}</div>
            <div className="mt-1 text-sm font-bold">{label}</div>
            <div className="mt-1 text-xs text-ink-subtle">{hint}</div>
          </div>
        ))}
      </section>

      <section id="lesson" className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label="Security lessons" className="ns-shell h-fit p-3 ns-animate-in ns-delay-2">
          <div className="px-3 pb-2 pt-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-subtle">Choose a lesson</div>
          <div className="space-y-1">
            {lessons.map((item, index) => {
              const Icon = item.icon;
              return (
                <button key={item.id} onClick={() => { setActive(index); setSimulated(false); }}
                  aria-current={active === index ? "step" : undefined}
                  className={`lab-nav-button group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm ${active === index ? "lab-nav-active" : "text-ink-muted hover:bg-[var(--bg-card)]"}`}>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-accent-major"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold tracking-widest opacity-60">LESSON {item.number}</span><span className="block truncate font-semibold">{item.title}</span></span>
                  {active === index && <ArrowRight className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        </nav>

        <article key={lesson.id} className="ns-shell relative overflow-hidden p-5 sm:p-7 ns-animate-in">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="lab-icon flex h-12 w-12 items-center justify-center rounded-2xl"><ActiveIcon className="h-6 w-6" /></div>
              <div><div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-accent-major">Lesson {lesson.number} / 05</div><h2 className="mt-1 text-xl font-extrabold sm:text-2xl">{lesson.title}</h2></div>
            </div>
            <span className="lab-severity inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider"><CircleAlert className="h-3.5 w-3.5" /> {lesson.severity} PRIORITY</span>
          </div>

          <p className="mt-5 max-w-3xl text-sm leading-7 text-ink-muted">{lesson.summary}</p>
          <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider"><Sparkles className="h-4 w-4 text-accent-major" /> What could go wrong?</div>
            <p className="mt-2 text-sm leading-6 text-ink-muted">{lesson.story}</p>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-[1fr_42px_1fr] md:items-stretch">
            <div className={`lab-code rounded-2xl border p-4 transition-all duration-500 ${simulated ? "lab-code-dim" : "border-[var(--status-danger)]/40"}`}>
              <div className="mb-3 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-[var(--status-danger)]"><CircleAlert className="h-3.5 w-3.5" /> Risky pattern</div>
              <code className="block break-all font-mono text-xs leading-6 text-ink-muted">{lesson.weak}</code>
            </div>
            <div className="flex items-center justify-center text-accent-major"><ArrowRight className="hidden h-5 w-5 md:block" /><ArrowDown className="h-5 w-5 md:hidden" /></div>
            <div className={`lab-code rounded-2xl border p-4 transition-all duration-500 ${simulated ? "lab-code-lit" : "border-[var(--status-good)]/40"}`}>
              <div className="mb-3 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-[var(--status-good)]"><Check className="h-3.5 w-3.5" /> Defensive pattern</div>
              <code className="block break-all font-mono text-xs leading-6 text-ink-muted">{lesson.strong}</code>
            </div>
          </div>

          <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl bg-[var(--badge-bg)] p-4 sm:flex-row sm:items-center">
            <div><div className="text-xs font-extrabold">Try the safe simulation</div><p className="mt-1 text-xs text-ink-muted">Watch the sample request pass through a {lesson.iconLabel.toLowerCase()}.</p></div>
            <button type="button" onClick={() => setSimulated((value) => !value)} className="ns-btn-primary inline-flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-xs active:scale-[0.97]">
              {simulated ? <><Check className="h-4 w-4" /> Protected</> : <>Run safe demo <ArrowRight className="h-4 w-4" /></>}
            </button>
          </div>
          {simulated && <div role="status" className="lab-result mt-3 flex items-start gap-2 rounded-xl border border-[var(--status-good)]/30 p-3 text-xs leading-5 text-ink-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" /><span><strong className="text-[var(--status-good)]">Simulation passed.</strong> The defensive check would reject an untrusted request before changing another user’s data. No API call was made.</span></div>}

          <details className="group mt-5 border-t border-[var(--border-subtle)] pt-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold"><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent-major" /> How to fix it in this project</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></summary>
            <p className="mt-3 rounded-xl bg-[var(--bg-card)] p-4 text-sm leading-6 text-ink-muted">{lesson.fix}</p>
          </details>
          <div className="mt-4 text-[10px] leading-5 text-ink-subtle">Based on static review of this local project. Examples are illustrative and intentionally do not send requests or demonstrate exploitation.</div>
        </article>
      </section>
    </div>
  );
}

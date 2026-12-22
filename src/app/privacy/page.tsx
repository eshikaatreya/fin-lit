import React from "react";
import Link from "next/link";
import { ShieldCheck, Lock, Database, Bot, Trash2, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy | Fin-Lit",
  description:
    "How Fin-Lit collects, protects, processes, exports, and permanently erases your personal financial data under India DPDP Act 2023 principles.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto py-8 space-y-6 ns-animate-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-accent-major hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Fin-Lit</span>
        </Link>
        <span className="ns-badge text-[10px] uppercase tracking-wider px-2.5 py-1">
          Last Updated: December 2026
        </span>
      </div>

      <div className="ns-shell p-6 sm:p-10 space-y-8">
        <div className="space-y-2 pb-4" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
          <div className="ns-badge inline-flex items-center space-x-1.5 px-3 py-1 text-[11px] uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Zero-Credential Privacy Architecture</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Privacy Policy
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            Fin-Lit is built around privacy-first personal finance for India, aligned with the
            Digital Personal Data Protection (DPDP) Act, 2023 principles of purpose limitation,
            data minimization, explicit consent, and full user erasure.
          </p>
        </div>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink flex items-center space-x-2">
            <Database className="w-4 h-4 text-accent-major" />
            <span>1. What Data We Collect &amp; Why</span>
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
            <li>
              <strong className="text-ink">Account details:</strong> Full name, email address,
              bcrypt-hashed password, optional age, mobile number, and optional TOTP two-factor
              authentication settings (stored encrypted with AES-256-GCM).
            </li>
            <li>
              <strong className="text-ink">Financial planning records you enter or import:</strong>{" "}
              Monthly income/allowance, savings targets, budget allocations, manually logged or
              CSV-imported transactions, recurring subscriptions, and savings goals.
            </li>
            <li>
              <strong className="text-ink">Security &amp; operational logs:</strong> Rate-limit
              counters and security audit events (login attempts, password resets, 2FA changes,
              and budget reallocations) to protect your account against unauthorized access.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink flex items-center space-x-2">
            <Lock className="w-4 h-4 text-accent-major" />
            <span>2. What We NEVER Collect</span>
          </h2>
          <div className="ns-card p-4 text-xs sm:text-sm text-ink-muted leading-relaxed">
            Fin-Lit <strong className="text-ink">never</strong> requests, accepts, or stores UPI
            PINs, ATM PINs, bank OTPs, net-banking passwords, CVVs, Aadhaar numbers, or PAN card
            numbers. We do not scrape UPI apps or access bank accounts without authorized
            integrations.
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink flex items-center space-x-2">
            <Bot className="w-4 h-4 text-accent-major" />
            <span>3. Optional External AI Processing (Strict Opt-In)</span>
          </h2>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            By default, <strong className="text-ink">Fin-Lit AI runs 100% locally</strong> using
            our deterministic financial engine without sending any data to third-party LLM
            providers. External Gemini AI conversational reasoning is{" "}
            <strong className="text-ink">off by default</strong> and only activates when you
            explicitly opt in during onboarding or in{" "}
            <Link href="/settings" className="text-accent-major font-semibold hover:underline">
              Profile &amp; Settings
            </Link>
            .
          </p>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            When opted in, Fin-Lit strips personally identifiable information (your name, email,
            phone number, merchant strings, and raw transactions) and sends only anonymized
            aggregate category totals and ratios to Google Gemini strictly to generate your
            response. We never use your financial records to train shared AI models.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink flex items-center space-x-2">
            <Trash2 className="w-4 h-4 text-accent-major" />
            <span>4. Your Rights: Portability, Consent Withdrawal &amp; Erasure</span>
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
            <li>
              <strong className="text-ink">Export anytime:</strong> Download all your financial
              records in machine-readable JSON from{" "}
              <Link href="/settings" className="text-accent-major font-semibold hover:underline">
                Profile &amp; Settings
              </Link>
              .
            </li>
            <li>
              <strong className="text-ink">Withdraw AI consent anytime:</strong> Disable external
              AI processing with a single toggle in Settings; all core dashboards and deterministic
              insights remain fully functional.
            </li>
            <li>
              <strong className="text-ink">Permanent account deletion:</strong> Delete your
              account at any time in Settings. Deletion permanently erases your user record,
              profiles, transactions, categories, budgets, goals, subscriptions, notifications,
              AI insights, and personal audit logs in a single atomic database transaction.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink">
            5. Age Eligibility, Infrastructure &amp; Security Contact
          </h2>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            Fin-Lit is intended for individuals aged <strong className="text-ink">18 years or older</strong>{" "}
            (or students using the service with verifiable parental/guardian consent). Data is
            encrypted in transit via HTTPS/TLS and stored in access-controlled PostgreSQL
            infrastructure with strict per-user relational isolation.
          </p>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            For privacy inquiries, grievance redressal, or responsible vulnerability disclosure,
            contact{" "}
            <a
              href="mailto:security@finlit.in"
              className="text-accent-major font-semibold hover:underline"
            >
              security@finlit.in
            </a>{" "}
            or review{" "}
            <a
              href="/.well-known/security.txt"
              className="text-accent-major font-semibold hover:underline"
            >
              /.well-known/security.txt
            </a>
            .
          </p>
        </section>

        <div
          className="pt-4 flex items-center justify-between text-xs text-ink-subtle flex-wrap gap-2"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <span>Fin-Lit Personal Financial Intelligence</span>
          <Link href="/terms" className="font-bold text-accent-major hover:underline">
            Read Terms of Service &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

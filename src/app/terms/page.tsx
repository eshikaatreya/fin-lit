import React from "react";
import Link from "next/link";
import { FileText, AlertTriangle, ShieldCheck, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Terms of Service | Fin-Lit",
  description:
    "Terms of Service, educational financial tool disclaimer, eligibility, and acceptable use rules for Fin-Lit.",
};

export default function TermsOfServicePage() {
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
            <FileText className="w-3.5 h-3.5" />
            <span>User Agreement</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Terms of Service
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            By creating an account or using Fin-Lit, you agree to these Terms of Service and our{" "}
            <Link href="/privacy" className="text-accent-major font-semibold hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-accent-major" />
            <span>1. Personal Budgeting &amp; Educational Disclaimer</span>
          </h2>
          <div className="ns-card p-4 text-xs sm:text-sm text-ink-muted leading-relaxed">
            Fin-Lit is a personal financial literacy, expense tracking, and budgeting tool.{" "}
            <strong className="text-ink">
              Fin-Lit is NOT a SEBI-registered investment advisor, broker, tax consultant, or bank.
            </strong>{" "}
            Budget projections, velocity forecasts, SIP illustrations, and AI assistant responses
            are informational estimates only and do not constitute regulated financial, tax, or
            investment advice. Always verify critical decisions against your official bank
            statements and qualified professionals.
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink">2. Account Eligibility &amp; Security</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
            <li>
              You confirm that you are at least <strong className="text-ink">18 years old</strong>{" "}
              (or have verified parental/guardian permission where permitted by law).
            </li>
            <li>
              You are responsible for keeping your password and Two-Factor Authentication (2FA)
              recovery codes confidential. Enable TOTP 2FA in Settings for stronger account
              protection.
            </li>
            <li>
              Do not enter sensitive banking credentials (UPI PINs, OTPs, card CVVs, or net-banking
              passwords) into transaction notes or chat inputs.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink">3. Acceptable Use</h2>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            You agree not to attempt unauthorized access, credential stuffing, automated scraping,
            denial-of-service floods, or abuse of Fin-Lit&rsquo;s APIs or AI quotas. Accounts
            engaged in abusive or automated attacks may be rate-limited, locked, or suspended.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-ink flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-accent-major" />
            <span>4. Data Ownership &amp; Termination</span>
          </h2>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            You retain full ownership of the financial records you enter or import into Fin-Lit.
            You may export your data or permanently delete your account at any time from{" "}
            <Link href="/settings" className="text-accent-major font-semibold hover:underline">
              Profile &amp; Settings
            </Link>
            .
          </p>
        </section>

        <div
          className="pt-4 flex items-center justify-between text-xs text-ink-subtle flex-wrap gap-2"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <span>Contact: security@finlit.in</span>
          <Link href="/privacy" className="font-bold text-accent-major hover:underline">
            Read Privacy Policy &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

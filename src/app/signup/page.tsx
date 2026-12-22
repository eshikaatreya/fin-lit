"use client";

import React, { useState, useCallback } from "react";
import Link from "next/link";
import { User, Mail, Lock, ArrowRight, Sparkles, AlertCircle } from "lucide-react";
import TurnstileWidget from "@/components/common/TurnstileWidget";

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [website, setWebsite] = useState(""); // Bot honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTurnstileToken = useCallback((tok: string) => {
    setTurnstileToken(tok);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8 || password.length > 72) {
      setError("Password must be between 8 and 72 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!acceptedPolicies) {
      setError("Please confirm you are 18+ (or have guardian consent) and accept the Privacy Policy and Terms of Service.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          acceptedTerms: true,
          isAdultConfirmed: true,
          website,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create account.");
        return;
      }

      window.location.href = "/onboarding";
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-7rem)] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md space-y-6 ns-animate-in">
        {/* Brand Intro */}
        <div className="text-center space-y-2">
          <div className="ns-badge inline-flex items-center space-x-2 px-3.5 py-1 text-[11px] uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Built for India &bull; INR &amp; UPI Ready</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            Create your <span className="text-accent-major">Fin-Lit</span> account
          </h1>
          <p className="text-sm text-ink-muted">
            Understand your money. Control your spending. Build your financial future.
          </p>
        </div>

        {/* Signup Shell */}
        <div className="ns-shell p-6 sm:p-8 space-y-5">
          {error && (
            <div
              className="p-3.5 rounded-xl text-xs font-semibold flex items-start space-x-2 border"
              style={{
                backgroundColor: "var(--status-danger-bg)",
                borderColor: "var(--status-danger)",
                color: "var(--status-danger)",
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Hidden bot honeypot */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="signup-website">Website</label>
              <input
                id="signup-website"
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="e.g. Ananya Verma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Password (8–72 characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="flex items-start space-x-2.5 text-[11px] text-ink-muted pt-1">
              <input
                id="accept-policies"
                type="checkbox"
                required
                checked={acceptedPolicies}
                onChange={(e) => setAcceptedPolicies(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--accent-major)] rounded shrink-0"
              />
              <label htmlFor="accept-policies" className="leading-relaxed">
                I confirm I am 18+ (or have parental consent) and agree to the{" "}
                <Link href="/terms" className="font-bold text-accent-major hover:underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="font-bold text-accent-major hover:underline">
                  Privacy Policy
                </Link>
                .
              </label>
            </div>

            <TurnstileWidget onToken={handleTurnstileToken} />

            <button
              type="submit"
              disabled={loading || !acceptedPolicies}
              className="ns-btn-primary w-full py-3 text-sm flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? "Creating account..." : "Create Account & Continue"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div
            className="pt-4 text-center text-xs text-ink-muted"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-accent-major hover:underline"
            >
              Sign in &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

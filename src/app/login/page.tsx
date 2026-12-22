"use client";

import React, { useState, useCallback } from "react";
import Link from "next/link";
import { Lock, Mail, ArrowRight, ShieldCheck, AlertCircle, KeyRound } from "lucide-react";
import { useOpeningAnimation } from "@/lib/use-opening-animation";
import TurnstileWidget from "@/components/common/TurnstileWidget";

function getSafeNextPath(fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const raw = new URLSearchParams(window.location.search).get("next");
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return fallback;
  }
  return raw;
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [website, setWebsite] = useState(""); // Bot honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const playOpening = useOpeningAnimation("finlit_open_login", 1600);

  const handleTurnstileToken = useCallback((tok: string) => {
    setTurnstileToken(tok);
  }, []);

  const redirectAfterAuth = (onboardingCompleted?: boolean) => {
    const defaultTarget = onboardingCompleted ? "/" : "/onboarding";
    window.location.href = onboardingCompleted
      ? getSafeNextPath("/")
      : defaultTarget;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          website,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        return;
      }

      if (data.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        setTwoFactorCode("");
        return;
      }

      redirectAfterAuth(data.user?.onboardingCompleted);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: twoFactorCode.trim(), mode: "login" }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid 2FA verification code.");
        return;
      }

      redirectAfterAuth(data.user?.onboardingCompleted);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-7rem)] flex items-center justify-center py-8 px-4">
      <div className={`w-full max-w-md space-y-6 ${playOpening ? "ns-open-frame" : "ns-animate-in"}`}>
        {/* Brand Intro */}
        <div className={`text-center space-y-2 ${playOpening ? "ns-open-hero" : ""}`}>
          <div className={`ns-badge inline-flex items-center space-x-2 px-3.5 py-1 text-[11px] uppercase tracking-wider ${playOpening ? "ns-open-beacon" : ""}`}>
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Private &amp; Encrypted Personal Finance</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            {requiresTwoFactor ? (
              <>
                Two-Factor <span className="text-accent-major">Verification</span>
              </>
            ) : (
              <>
                Sign in to <span className="text-accent-major">Fin-Lit</span>
              </>
            )}
          </h1>
          <p className="text-sm text-ink-muted">
            {requiresTwoFactor
              ? "Enter the 6-digit code from your authenticator app or a single-use recovery code."
              : "Access your personal budgets, UPI passbook, and AI financial advisor."}
          </p>
        </div>

        {/* Auth Shell */}
        <div
          className={`ns-shell p-6 sm:p-8 space-y-5 ${playOpening ? "ns-open-card" : ""}`}
          style={playOpening ? { animationDelay: "320ms" } : undefined}
        >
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

          {requiresTwoFactor ? (
            <form onSubmit={handleVerifyTwoFactor} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
                  Authenticator or Recovery Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
                  <input
                    type="text"
                    required
                    autoFocus
                    autoComplete="one-time-code"
                    placeholder="123456 or ABCD-EFGH"
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    className="ns-input w-full pl-10 pr-4 py-2.5 text-sm font-mono tracking-widest"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || twoFactorCode.trim().length < 6}
                className="ns-btn-primary w-full py-3 text-sm flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <span>{loading ? "Verifying..." : "Verify & Sign In"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setRequiresTwoFactor(false);
                  setTwoFactorCode("");
                  setError(null);
                }}
                className="ns-btn-secondary w-full py-2.5 text-xs"
              >
                Use a different account
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Hidden bot honeypot */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="login-website">Website</label>
                <input
                  id="login-website"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div
                className={playOpening ? "ns-open-card-inner" : ""}
                style={playOpening ? { animationDelay: "460ms" } : undefined}
              >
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

              <div
                className={playOpening ? "ns-open-card-inner" : ""}
                style={playOpening ? { animationDelay: "560ms" } : undefined}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major">
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-[11px] font-semibold text-accent-major hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
                  <input
                    type="password"
                    required
                    maxLength={72}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              <TurnstileWidget onToken={handleTurnstileToken} />

              <div
                className={playOpening ? "ns-open-card-inner" : ""}
                style={playOpening ? { animationDelay: "660ms" } : undefined}
              >
                <button
                  type="submit"
                  disabled={loading}
                  className="ns-btn-primary w-full py-3 text-sm flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  <span>{loading ? "Signing in..." : "Sign In"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          <div
            className="pt-4 text-center text-xs text-ink-muted"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            New to Fin-Lit?{" "}
            <Link
              href="/signup"
              className="font-bold text-accent-major hover:underline"
            >
              Create your free account &rarr;
            </Link>
          </div>
        </div>

        <p className="text-center text-[11px] text-ink-subtle space-x-2">
          <span>Zero-credential security &bull; Never asks for UPI PINs or OTPs.</span>
          <span className="block mt-1 space-x-3">
            <Link href="/privacy" className="hover:underline text-accent-major">
              Privacy Policy
            </Link>
            <span>&bull;</span>
            <Link href="/terms" className="hover:underline text-accent-major">
              Terms of Service
            </Link>
          </span>
        </p>
      </div>
    </div>
  );
}

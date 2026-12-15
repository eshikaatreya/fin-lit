"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Lock, Mail, ArrowRight, ShieldCheck, AlertCircle } from "lucide-react";
import { useOpeningAnimation } from "@/lib/use-opening-animation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const playOpening = useOpeningAnimation("finlit_open_login", 1600);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        return;
      }

      if (data.user?.onboardingCompleted) {
        window.location.href = "/";
      } else {
        window.location.href = "/onboarding";
      }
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
            Sign in to <span className="text-accent-major">Fin-Lit</span>
          </h1>
          <p className="text-sm text-ink-muted">
            Access your personal budgets, UPI passbook, and AI financial advisor.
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

          <form onSubmit={handleSubmit} className="space-y-4">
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
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>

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

        <p className="text-center text-[11px] text-ink-subtle">
          Zero-credential security &bull; We never ask for UPI PINs, OTPs, or banking passwords.
        </p>
      </div>
    </div>
  );
}

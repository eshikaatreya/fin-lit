"use client";

import React, { useState, useCallback } from "react";
import Link from "next/link";
import { Mail, ArrowRight, ArrowLeft, KeyRound, CheckCircle2, AlertCircle } from "lucide-react";
import TurnstileWidget from "@/components/common/TurnstileWidget";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    message: string;
    previewUrl?: string;
  } | null>(null);

  const handleTurnstileToken = useCallback((tok: string) => {
    setTurnstileToken(tok);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          website,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to process request.");
        return;
      }

      setResult({
        message: data.message,
        previewUrl: data.previewUrl,
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-7rem)] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md space-y-6 ns-animate-in">
        <div className="text-center space-y-2">
          <div className="ns-badge inline-flex items-center space-x-2 px-3.5 py-1 text-[11px] uppercase tracking-wider">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Account Recovery</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            Reset your <span className="text-accent-major">password</span>
          </h1>
          <p className="text-sm text-ink-muted">
            Enter your account email and we&rsquo;ll send a secure one-time reset link valid for 1 hour.
          </p>
        </div>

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

          {result ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-xs space-y-2">
                <div className="flex items-center space-x-2 font-bold text-accent-major">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Check Your Inbox</span>
                </div>
                <p className="text-ink-muted leading-relaxed">{result.message}</p>
              </div>

              {result.previewUrl && (
                <a
                  href={result.previewUrl}
                  className="ns-btn-primary w-full py-3 text-xs flex items-center justify-center space-x-2"
                >
                  <span>Open Local Dev Reset Link</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="forgot-website">Website</label>
                <input
                  id="forgot-website"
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

              <TurnstileWidget onToken={handleTurnstileToken} />

              <button
                type="submit"
                disabled={loading}
                className="ns-btn-primary w-full py-3 text-sm flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <span>{loading ? "Sending link..." : "Send Reset Link"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div
            className="pt-4 text-center text-xs text-ink-muted"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <Link
              href="/login"
              className="inline-flex items-center space-x-1 font-bold text-accent-major hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

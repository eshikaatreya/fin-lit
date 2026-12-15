"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, ArrowRight, CheckCircle2, AlertCircle, KeyRound } from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Invalid reset link: missing token.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to reset password.");
        return;
      }

      setDone(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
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

      {done ? (
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-ink">Password Updated!</h2>
          <p className="text-xs text-ink-muted">
            Your new password is saved securely. You can now sign in to Fin-Lit.
          </p>
          <Link
            href="/login"
            className="ns-btn-primary w-full py-3 text-sm inline-flex items-center justify-center space-x-2"
          >
            <span>Go to Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
              New Password (min 8 characters)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="ns-input w-full pl-10 pr-4 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !token}
            className="ns-btn-primary w-full py-3 text-sm flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <span>{loading ? "Saving new password..." : "Reset Password"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-[calc(100vh-7rem)] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md space-y-6 ns-animate-in">
        <div className="text-center space-y-2">
          <div className="ns-badge inline-flex items-center space-x-2 px-3.5 py-1 text-[11px] uppercase tracking-wider">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Secure Password Reset</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            Choose a <span className="text-accent-major">new password</span>
          </h1>
        </div>

        <Suspense
          fallback={
            <div className="ns-shell p-8 text-center text-xs text-ink-subtle animate-pulse">
              Loading reset form...
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}

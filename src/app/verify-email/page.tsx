"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, MailCheck, ArrowRight } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification link is missing a token.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok && data.success) {
          setStatus("success");
          setMessage(
            data.alreadyVerified
              ? "Your email address is already verified."
              : `Email address (${data.email}) verified successfully!`
          );
        } else {
          setStatus("error");
          setMessage(data.error || "Unable to verify email.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error while verifying your email.");
      });
  }, [token]);

  return (
    <div className="ns-shell p-8 text-center space-y-5">
      {status === "loading" && (
        <div className="space-y-3 animate-pulse">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
            <MailCheck className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-ink">
            Verifying your email address...
          </p>
        </div>
      )}

      {status === "success" && (
        <div className="space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-ink">Email Verified!</h2>
          <p className="text-xs text-ink-muted">{message}</p>
          <Link
            href="/"
            className="ns-btn-primary w-full py-3 text-sm inline-flex items-center justify-center space-x-2"
          >
            <span>Continue to Fin-Lit</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {status === "error" && (
        <div className="space-y-4">
          <div
            className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center border"
            style={{
              backgroundColor: "var(--status-danger-bg)",
              borderColor: "var(--status-danger)",
              color: "var(--status-danger)",
            }}
          >
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-ink">Verification Failed</h2>
          <p className="text-xs text-ink-muted">{message}</p>
          <Link
            href="/settings"
            className="ns-btn-secondary w-full py-2.5 text-xs inline-flex items-center justify-center"
          >
            Request New Link in Settings
          </Link>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-[calc(100vh-7rem)] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md ns-animate-in">
        <Suspense
          fallback={
            <div className="ns-shell p-8 text-center text-xs text-ink-subtle animate-pulse">
              Checking verification link...
            </div>
          }
        >
          <VerifyEmailContent />
        </Suspense>
      </div>
    </div>
  );
}

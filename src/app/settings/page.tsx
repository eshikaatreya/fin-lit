"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  User,
  Download,
  CreditCard,
  Sparkles,
  CheckCircle2,
  Lock,
  Save,
  KeyRound,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  Copy,
  LogOut,
} from "lucide-react";

export default function SettingsPage() {
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [age, setAge] = useState("");
  const [occupationType, setOccupationType] = useState<"STUDENT" | "WORKING_PROFESSIONAL">(
    "WORKING_PROFESSIONAL"
  );
  const [financialExperience, setFinancialExperience] = useState("INTERMEDIATE");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [monthlySavingsTarget, setMonthlySavingsTarget] = useState("");
  const [riskTolerance, setRiskTolerance] = useState("MODERATE");
  // Strict opt-in default (Audit Check 12.2)
  const [aiConsentGiven, setAiConsentGiven] = useState(false);

  // Two-Factor Authentication (TOTP) state (Audit Check R2.4)
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [tfaSetupPassword, setTfaSetupPassword] = useState("");
  const [tfaSetupData, setTfaSetupData] = useState<{
    secret: string;
    otpauthUri: string;
  } | null>(null);
  const [tfaVerifyCode, setTfaVerifyCode] = useState("");
  const [tfaBackupCodes, setTfaBackupCodes] = useState<string[] | null>(null);
  const [tfaDisablePassword, setTfaDisablePassword] = useState("");
  const [tfaDisableCode, setTfaDisableCode] = useState("");
  const [tfaStatus, setTfaStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [tfaBusy, setTfaBusy] = useState(false);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [pwTwoFactorCode, setPwTwoFactorCode] = useState("");
  const [pwStatus, setPwStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  // Sign out all devices state
  const [signingOutAll, setSigningOutAll] = useState(false);

  // Delete Account modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteTwoFactorCode, setDeleteTwoFactorCode] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Email verification resend state
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{ msg: string; previewUrl?: string } | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/settings");
      if (res.ok) {
        const json = await res.json();
        setUserData(json);
        const u = json.user;
        if (u) {
          setFullName(u.fullName || "");
          setMobileNumber(u.mobileNumber || "");
          setAge(u.age ? String(u.age) : "");
          setOccupationType(
            u.userProfile?.occupationType === "STUDENT"
              ? "STUDENT"
              : "WORKING_PROFESSIONAL"
          );
          setFinancialExperience(u.financialExperience || "INTERMEDIATE");
          setMonthlyIncome(
            u.userProfile?.monthlyIncome ? String(u.userProfile.monthlyIncome) : ""
          );
          setMonthlySavingsTarget(
            u.financialProfile?.monthlySavingsTarget
              ? String(u.financialProfile.monthlySavingsTarget)
              : ""
          );
          setRiskTolerance(u.financialProfile?.riskTolerance || "MODERATE");
          setAiConsentGiven(u.financialProfile?.aiConsentGiven ?? false);
          setTwoFactorEnabled(Boolean(u.twoFactorEnabled));
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          mobileNumber,
          age: age ? Number(age) : null,
          occupationType,
          financialExperience,
          monthlyIncome: monthlyIncome ? Number(monthlyIncome) : undefined,
          monthlySavingsTarget: monthlySavingsTarget
            ? Number(monthlySavingsTarget)
            : undefined,
          riskTolerance,
          aiConsentGiven,
        }),
      });

      if (res.ok) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleStart2FASetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTfaStatus(null);
    setTfaBusy(true);
    try {
      const res = await fetch("/api/auth/2fa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: tfaSetupPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setTfaSetupData({ secret: data.secret, otpauthUri: data.otpauthUri });
        setTfaSetupPassword("");
        setTfaStatus({ type: "ok", msg: data.message });
      } else {
        setTfaStatus({ type: "err", msg: data.error || "Could not start 2FA setup." });
      }
    } catch {
      setTfaStatus({ type: "err", msg: "Network error. Please try again." });
    } finally {
      setTfaBusy(false);
    }
  };

  const handleConfirm2FAEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setTfaStatus(null);
    setTfaBusy(true);
    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: tfaVerifyCode.trim(), mode: "enable" }),
      });
      const data = await res.json();
      if (res.ok) {
        setTwoFactorEnabled(true);
        setTfaSetupData(null);
        setTfaVerifyCode("");
        setTfaBackupCodes(data.backupCodes || null);
        setTfaStatus({ type: "ok", msg: data.message });
      } else {
        setTfaStatus({ type: "err", msg: data.error || "Invalid 6-digit code." });
      }
    } catch {
      setTfaStatus({ type: "err", msg: "Network error. Please try again." });
    } finally {
      setTfaBusy(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTfaStatus(null);
    setTfaBusy(true);
    try {
      const res = await fetch("/api/auth/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: tfaDisablePassword,
          code: tfaDisableCode.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTwoFactorEnabled(false);
        setTfaDisablePassword("");
        setTfaDisableCode("");
        setTfaBackupCodes(null);
        setTfaStatus({ type: "ok", msg: data.message });
      } else {
        setTfaStatus({ type: "err", msg: data.error || "Could not disable 2FA." });
      }
    } catch {
      setTfaStatus({ type: "err", msg: "Network error. Please try again." });
    } finally {
      setTfaBusy(false);
    }
  };

  const handleSignOutAllDevices = async () => {
    if (!confirm("Sign out all active devices and browsers? You will need to sign in again.")) {
      return;
    }
    setSigningOutAll(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allDevices: true }),
      });
      window.location.href = "/login";
    } catch {
      setSigningOutAll(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);
    if (newPassword.length < 8 || newPassword.length > 72) {
      setPwStatus({ type: "err", msg: "New password must be 8–72 characters." });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwStatus({ type: "err", msg: "New passwords do not match." });
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          ...(twoFactorEnabled && pwTwoFactorCode.trim()
            ? { twoFactorCode: pwTwoFactorCode.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPwStatus({
          type: "ok",
          msg: data.message || "Password updated and other sessions signed out.",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
        setPwTwoFactorCode("");
      } else {
        setPwStatus({ type: "err", msg: data.error || "Failed to update password." });
      }
    } catch {
      setPwStatus({ type: "err", msg: "Network error. Please try again." });
    } finally {
      setPwSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (deleteConfirmText.trim() !== "DELETE") {
      setDeleteError('Please type "DELETE" to confirm permanent account erasure.');
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: deletePassword,
          confirmation: "DELETE",
          ...(twoFactorEnabled && deleteTwoFactorCode.trim()
            ? { twoFactorCode: deleteTwoFactorCode.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        window.location.href = "/login";
      } else {
        setDeleteError(data.error || "Could not delete account.");
      }
    } catch {
      setDeleteError("Network error. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const handleResendVerification = async () => {
    setVerifyingEmail(true);
    setVerifyFeedback(null);
    try {
      const res = await fetch("/api/auth/verify-email", { method: "PUT" });
      const data = await res.json();
      if (res.ok) {
        setVerifyFeedback({
          msg: data.delivered
            ? "Verification link sent to your email inbox."
            : data.previewUrl
            ? "Local dev preview link ready:"
            : data.message || "Verification link requested.",
          previewUrl: data.previewUrl,
        });
      } else {
        setVerifyFeedback({ msg: data.error || "Unable to send link." });
      }
    } catch {
      setVerifyFeedback({ msg: "Network error." });
    } finally {
      setVerifyingEmail(false);
    }
  };

  const copyToClipboard = (text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-pulse">
        <div className="h-28 rounded-[18px] bg-elevated border border-[var(--border-subtle)]" />
        <div className="h-64 rounded-[18px] bg-elevated border border-[var(--border-subtle)]" />
      </div>
    );
  }

  const u = userData?.user;
  const paymentSources = userData?.paymentSources || [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="ns-animate-in">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          Profile &amp; <span className="text-accent-major">Account Settings</span>
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Manage your personal profile, monthly income benchmarks, 2FA security, and privacy controls.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Personal Details Card */}
        <div className="ns-shell p-6 space-y-4 ns-animate-in ns-delay-1">
          <div
            className="flex items-center space-x-2 pb-3"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <User className="w-4 h-4 text-accent-major" />
            <h2 className="text-base font-bold text-ink">Personal Profile</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block font-bold uppercase tracking-wider text-accent-major">
                  Email Address
                </label>
                {u?.emailVerified ? (
                  <span className="ns-badge text-[10px] px-2 py-0.5">
                    ✓ Verified
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={verifyingEmail}
                    className="text-[11px] font-bold text-accent-major hover:underline disabled:opacity-50"
                  >
                    {verifyingEmail ? "Sending..." : "Verify Email →"}
                  </button>
                )}
              </div>
              <input
                type="email"
                disabled
                value={u?.email || ""}
                className="ns-input w-full px-3.5 py-2 text-sm opacity-60 cursor-not-allowed"
              />
              {verifyFeedback && (
                <div className="mt-1.5 text-[11px] text-ink-muted">
                  <span>{verifyFeedback.msg} </span>
                  {verifyFeedback.previewUrl && (
                    <a
                      href={verifyFeedback.previewUrl}
                      className="font-bold text-accent-major underline"
                    >
                      Open Local Verification Link
                    </a>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Mobile Number
              </label>
              <input
                type="text"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Age
              </label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Occupation
              </label>
              <select
                value={occupationType}
                onChange={(e) =>
                  setOccupationType(
                    e.target.value === "STUDENT" ? "STUDENT" : "WORKING_PROFESSIONAL"
                  )
                }
                className="ns-input w-full px-3.5 py-2 text-sm"
              >
                <option value="WORKING_PROFESSIONAL">Working Professional</option>
                <option value="STUDENT">College Student</option>
              </select>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Financial Experience
              </label>
              <select
                value={financialExperience}
                onChange={(e) => setFinancialExperience(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm"
              >
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>
          </div>
        </div>

        {/* Financial Preferences Card */}
        <div className="ns-shell p-6 space-y-4 ns-animate-in ns-delay-2">
          <div
            className="flex items-center space-x-2 pb-3"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <Sparkles className="w-4 h-4 text-accent-major" />
            <h2 className="text-base font-bold text-ink">
              Financial &amp; Inflow Benchmarks
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Monthly Take-Home (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                className="ns-input w-full px-3.5 py-2 font-bold text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Savings Target (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={monthlySavingsTarget}
                onChange={(e) => setMonthlySavingsTarget(e.target.value)}
                className="ns-input w-full px-3.5 py-2 font-bold text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Risk Tolerance
              </label>
              <select
                value={riskTolerance}
                onChange={(e) => setRiskTolerance(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm"
              >
                <option value="CONSERVATIVE">Conservative (Emergency reserve)</option>
                <option value="MODERATE">Moderate (Balanced)</option>
                <option value="AGGRESSIVE">Aggressive (High equity/growth)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Connected UPI & Payment Accounts */}
        <div className="ns-shell p-6 space-y-3 ns-animate-in ns-delay-3">
          <div
            className="flex items-center space-x-2 pb-2.5"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <CreditCard className="w-4 h-4 text-accent-major" />
            <h2 className="text-base font-bold text-ink">
              Connected Payment Sources (UPI &amp; Banking)
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {paymentSources.map((ps: any) => (
              <div
                key={ps.id}
                className="ns-card ns-card-hover p-3.5 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-ink">{ps.name}</div>
                  <div className="text-[11px] text-ink-subtle">
                    Type: {ps.type} {ps.lastFour ? `(ending ${ps.lastFour})` : ""}
                  </div>
                </div>
                {ps.isDefault && (
                  <span className="ns-badge text-[10px] uppercase px-2.5 py-0.5">
                    Default
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Security, Privacy & Data Export */}
        <div className="ns-shell p-6 space-y-4 ns-animate-in ns-delay-4">
          <div
            className="flex items-center space-x-2 pb-2.5"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <Lock className="w-4 h-4 text-accent-major" />
            <h2 className="text-base font-bold text-ink">
              Privacy, AI Consent &amp; Data Portability
            </h2>
          </div>

          <div className="flex items-start space-x-3 text-xs">
            <input
              type="checkbox"
              id="aiConsent"
              checked={aiConsentGiven}
              onChange={(e) => setAiConsentGiven(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[var(--accent-major)] rounded"
            />
            <label htmlFor="aiConsent" className="text-ink leading-relaxed">
              <strong>Opt in to external Gemini AI reasoning (anonymized aggregates only)</strong>
              <span className="block text-[11px] text-ink-subtle mt-0.5">
                Off by default. When enabled, Fin-Lit sends only anonymized category totals (never
                your name, email, merchant names, UPI PINs, or raw transactions) to Google Gemini
                for natural-language advice.
              </span>
            </label>
          </div>

          <div
            className="pt-3 flex flex-wrap items-center justify-between gap-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div>
              <div className="text-xs font-bold text-ink">Data Portability &amp; Policies</div>
              <div className="text-[11px] text-ink-subtle">
                Download your full JSON archive or review our{" "}
                <Link href="/privacy" className="text-accent-major font-semibold hover:underline">
                  Privacy Policy
                </Link>{" "}
                &amp;{" "}
                <Link href="/terms" className="text-accent-major font-semibold hover:underline">
                  Terms of Service
                </Link>
                .
              </div>
            </div>
            <a
              href="/api/settings/export"
              download
              className="ns-btn-secondary px-4 py-2 text-xs flex items-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export All Data (JSON)</span>
            </a>
          </div>
        </div>

        {/* Save Changes Button */}
        <div className="flex items-center justify-end space-x-3">
          {savedSuccess && (
            <span className="text-xs font-bold text-accent-major flex items-center space-x-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>Settings updated successfully!</span>
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="ns-btn-primary px-6 py-2.5 text-xs disabled:opacity-50 flex items-center space-x-1.5"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Preferences"}</span>
          </button>
        </div>
      </form>

      {/* Two-Factor Authentication (TOTP) Card (Audit Check R2.4) */}
      <div className="ns-shell p-6 space-y-4">
        <div
          className="flex items-center justify-between pb-2.5 flex-wrap gap-2"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-accent-major" />
            <h2 className="text-base font-bold text-ink">
              Two-Factor Authentication (2FA)
            </h2>
          </div>
          <span
            className="ns-badge text-[10px] uppercase tracking-wider px-2.5 py-0.5"
            style={
              twoFactorEnabled
                ? undefined
                : { opacity: 0.7 }
            }
          >
            {twoFactorEnabled ? "Active (TOTP)" : "Not Enabled"}
          </span>
        </div>

        <p className="text-xs text-ink-muted leading-relaxed">
          Protect your Fin-Lit account with time-based one-time passwords (Google Authenticator,
          Authy, or 1Password). Required for sign-in, password changes, and account deletion when
          enabled.
        </p>

        {tfaStatus && (
          <div
            className="p-3 rounded-xl text-xs font-semibold border"
            style={{
              backgroundColor:
                tfaStatus.type === "ok"
                  ? "var(--badge-bg)"
                  : "var(--status-danger-bg)",
              borderColor:
                tfaStatus.type === "ok"
                  ? "var(--badge-border)"
                  : "var(--status-danger)",
              color:
                tfaStatus.type === "ok"
                  ? "var(--accent-major)"
                  : "var(--status-danger)",
            }}
          >
            {tfaStatus.msg}
          </div>
        )}

        {tfaBackupCodes && (
          <div className="ns-card p-4 space-y-2.5 border border-[var(--accent-major)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-accent-major">
                Single-Use Recovery Codes (Save Now)
              </span>
              <button
                type="button"
                onClick={() => copyToClipboard(tfaBackupCodes.join("\n"))}
                className="text-[11px] font-bold text-accent-major hover:underline inline-flex items-center space-x-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy All</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs text-ink">
              {tfaBackupCodes.map((c) => (
                <div
                  key={c}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-canvas)] text-center border border-[var(--border-subtle)]"
                >
                  {c}
                </div>
              ))}
            </div>
          </div>
        )}

        {!twoFactorEnabled ? (
          tfaSetupData ? (
            <div className="space-y-4">
              <div className="ns-card p-4 space-y-2.5 text-xs">
                <div className="font-bold text-ink">Step 1: Add Setup Key to Authenticator App</div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="px-3 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-xs text-accent-major break-all">
                    {tfaSetupData.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(tfaSetupData.secret)}
                    className="ns-btn-secondary px-3 py-1.5 text-[11px] inline-flex items-center space-x-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Key</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(tfaSetupData.otpauthUri)}
                    className="ns-btn-secondary px-3 py-1.5 text-[11px]"
                  >
                    Copy otpauth:// URI
                  </button>
                </div>
              </div>

              <form onSubmit={handleConfirm2FAEnable} className="flex flex-wrap items-end gap-3 text-xs">
                <div className="flex-1 min-w-[200px]">
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                    Step 2: Enter 6-Digit Code to Activate
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="123456"
                    value={tfaVerifyCode}
                    onChange={(e) => setTfaVerifyCode(e.target.value)}
                    className="ns-input w-full px-3.5 py-2 text-sm font-mono tracking-widest"
                  />
                </div>
                <button
                  type="submit"
                  disabled={tfaBusy || tfaVerifyCode.trim().length < 6}
                  className="ns-btn-primary px-5 py-2 text-xs disabled:opacity-50"
                >
                  {tfaBusy ? "Activating..." : "Activate 2FA"}
                </button>
              </form>
            </div>
          ) : (
            <form onSubmit={handleStart2FASetup} className="flex flex-wrap items-end gap-3 text-xs">
              <div className="flex-1 min-w-[220px]">
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                  Confirm Current Password to Enroll 2FA
                </label>
                <input
                  type="password"
                  required
                  placeholder="Enter your password"
                  value={tfaSetupPassword}
                  onChange={(e) => setTfaSetupPassword(e.target.value)}
                  className="ns-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={tfaBusy || !tfaSetupPassword}
                className="ns-btn-primary px-5 py-2 text-xs disabled:opacity-50"
              >
                {tfaBusy ? "Preparing..." : "Enable 2FA"}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleDisable2FA} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={tfaDisablePassword}
                onChange={(e) => setTfaDisablePassword(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                2FA or Recovery Code
              </label>
              <input
                type="text"
                required
                placeholder="123456"
                value={tfaDisableCode}
                onChange={(e) => setTfaDisableCode(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={tfaBusy || !tfaDisablePassword || !tfaDisableCode}
              className="ns-btn-secondary px-4 py-2 text-xs disabled:opacity-50"
            >
              {tfaBusy ? "Disabling..." : "Disable 2FA"}
            </button>
          </form>
        )}
      </div>

      {/* Change Password & Active Sessions Card */}
      <form onSubmit={handleChangePassword} className="ns-shell p-6 space-y-4">
        <div
          className="flex items-center justify-between pb-2.5 flex-wrap gap-2"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center space-x-2">
            <KeyRound className="w-4 h-4 text-accent-major" />
            <h2 className="text-base font-bold text-ink">Password &amp; Sessions</h2>
          </div>
          <button
            type="button"
            onClick={handleSignOutAllDevices}
            disabled={signingOutAll}
            className="ns-btn-secondary px-3 py-1.5 text-[11px] inline-flex items-center space-x-1.5 disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{signingOutAll ? "Signing out..." : "Sign Out All Devices"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              maxLength={72}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="ns-input w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
              New Password (8–72)
            </label>
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="ns-input w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="ns-input w-full px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        {twoFactorEnabled && (
          <div className="max-w-xs text-xs">
            <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
              2FA Authenticator Code
            </label>
            <input
              type="text"
              required
              placeholder="6-digit code or backup code"
              value={pwTwoFactorCode}
              onChange={(e) => setPwTwoFactorCode(e.target.value)}
              className="ns-input w-full px-3.5 py-2 text-sm font-mono"
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <div>
            {pwStatus && (
              <span
                className="text-xs font-bold"
                style={{
                  color:
                    pwStatus.type === "ok"
                      ? "var(--accent-major)"
                      : "var(--status-danger)",
                }}
              >
                {pwStatus.msg}
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={pwSaving}
            className="ns-btn-secondary px-5 py-2 text-xs disabled:opacity-50"
          >
            {pwSaving ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>

      {/* Danger Zone: Permanent Account Deletion */}
      <div
        className="ns-shell p-6 space-y-3"
        style={{ borderColor: "var(--status-danger)" }}
      >
        <div className="flex items-center space-x-2">
          <AlertTriangle
            className="w-4 h-4"
            style={{ color: "var(--status-danger)" }}
          />
          <h2
            className="text-base font-bold"
            style={{ color: "var(--status-danger)" }}
          >
            Danger Zone
          </h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-ink-muted max-w-xl">
            Permanently delete your Fin-Lit account and erase all transactions, budgets, savings
            goals, subscriptions, AI insights, and personal audit logs from our database. This
            action cannot be undone.
          </p>
          <button
            type="button"
            onClick={() => {
              setIsDeleteModalOpen(true);
              setDeletePassword("");
              setDeleteConfirmText("");
              setDeleteTwoFactorCode("");
              setDeleteError(null);
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition-colors"
            style={{
              backgroundColor: "var(--status-danger-bg)",
              borderColor: "var(--status-danger)",
              color: "var(--status-danger)",
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete My Account</span>
          </button>
        </div>
      </div>

      {/* Confirm Account Deletion Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-sm p-6 ns-animate-in space-y-4">
            <div className="flex items-center space-x-2">
              <AlertTriangle
                className="w-5 h-5"
                style={{ color: "var(--status-danger)" }}
              />
              <h3 className="text-base font-bold text-ink">
                Confirm Permanent Deletion
              </h3>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Enter your password and type <strong>DELETE</strong> to permanently erase your
              account and all financial records.
            </p>

            {deleteError && (
              <div
                className="p-2.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }}
              >
                {deleteError}
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="space-y-3">
              <input
                type="password"
                required
                placeholder="Enter your password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder='Type "DELETE" to confirm'
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-sm font-mono"
              />
              {twoFactorEnabled && (
                <input
                  type="text"
                  required
                  placeholder="Enter 6-digit 2FA or recovery code"
                  value={deleteTwoFactorCode}
                  onChange={(e) => setDeleteTwoFactorCode(e.target.value)}
                  className="ns-input w-full px-3.5 py-2 text-sm font-mono"
                />
              )}
              <div className="flex items-center justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="ns-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting || !deletePassword || deleteConfirmText.trim() !== "DELETE"}
                  className="px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--status-danger)",
                    color: "#1A2130",
                  }}
                >
                  {deleting ? "Deleting..." : "Permanently Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

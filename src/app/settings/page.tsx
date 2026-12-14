"use client";

import React, { useState, useEffect } from "react";
import {
  User,
  Download,
  CreditCard,
  Sparkles,
  CheckCircle2,
  Lock,
  Save,
} from "lucide-react";

export default function SettingsPage() {
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [age, setAge] = useState("");
  const [financialExperience, setFinancialExperience] = useState("INTERMEDIATE");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [monthlySavingsTarget, setMonthlySavingsTarget] = useState("");
  const [riskTolerance, setRiskTolerance] = useState("MODERATE");
  const [aiConsentGiven, setAiConsentGiven] = useState(true);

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
          setAiConsentGiven(u.financialProfile?.aiConsentGiven ?? true);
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
          age,
          financialExperience,
          monthlyIncome,
          monthlySavingsTarget,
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
          Manage your personal profile, monthly income benchmarks, financial preferences, and privacy controls.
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
              <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={u?.email || ""}
                className="ns-input w-full px-3.5 py-2 text-sm opacity-60 cursor-not-allowed"
              />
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
              <input
                type="text"
                disabled
                value={
                  u?.userProfile?.occupationType === "STUDENT"
                    ? "College Student"
                    : "Working Professional"
                }
                className="ns-input w-full px-3.5 py-2 text-sm opacity-60 cursor-not-allowed"
              />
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
                step="500"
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
                step="500"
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
              Security, Privacy &amp; Data Portability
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
              <strong>Enable AI Financial Reasoning on aggregated category metrics</strong>
              <span className="block text-[11px] text-ink-subtle mt-0.5">
                Fin-Lit only transmits aggregated category totals for natural language reasoning. UPI PINs, bank credentials, and raw PII are never collected or sent.
              </span>
            </label>
          </div>

          <div
            className="pt-3 flex flex-wrap items-center justify-between gap-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div>
              <div className="text-xs font-bold text-ink">Data Portability</div>
              <div className="text-[11px] text-ink-subtle">
                Download a complete, structured JSON export of all your transactions, budgets, goals, and history.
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
    </div>
  );
}

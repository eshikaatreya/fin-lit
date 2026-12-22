"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  GraduationCap,
  Briefcase,
} from "lucide-react";
import { formatINR, DEFAULT_CATEGORIES } from "@/lib/constants";

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [financialExperience, setFinancialExperience] = useState("BEGINNER");

  const [checkingStatus, setCheckingStatus] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          // Onboarding is strictly for first-time sign-ups; returning users update details in Profile & Settings
          if (data.user.onboardingCompleted) {
            window.location.replace("/settings");
            return;
          }
          if (data.user.fullName) setFullName(data.user.fullName);
          if (data.user.email) setEmail(data.user.email);
        }
        setCheckingStatus(false);
      })
      .catch(() => setCheckingStatus(false));
  }, []);

  const [occupationType, setOccupationType] = useState<"STUDENT" | "WORKING_PROFESSIONAL">(
    "WORKING_PROFESSIONAL"
  );

  const [studentAllowance, setStudentAllowance] = useState("12000");
  const [allowanceSource, setAllowanceSource] = useState("PARENTS");
  const [allowanceFrequency, setAllowanceFrequency] = useState("MONTHLY");
  const [studentAdditionalIncome, setStudentAdditionalIncome] = useState("0");
  const [accommodationCovered, setAccommodationCovered] = useState("PARTIAL");

  const [profession, setProfession] = useState("Software Engineer");
  const [employmentType, setEmploymentType] = useState("FULL_TIME");
  const [takeHomeSalary, setTakeHomeSalary] = useState("75000");
  const [profAdditionalIncome, setProfAdditionalIncome] = useState("0");
  const [salaryFrequency, setSalaryFrequency] = useState("MONTHLY");

  const [savingsMode, setSavingsMode] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [savingsPercentage, setSavingsPercentage] = useState("20");
  const [fixedSavingsAmount, setFixedSavingsAmount] = useState("15000");
  const [selectedGoals, setSelectedGoals] = useState<string[]>([
    "Emergency Reserve",
    "Gadgets & Tech",
    "Travel & Vacation",
  ]);

  const [commitments, setCommitments] = useState<Array<{ name: string; amount: number }>>([
    { name: "Rent / Mess", amount: 18000 },
    { name: "Broadband Wi-Fi", amount: 999 },
    { name: "Mobile Recharge", amount: 299 },
  ]);
  const [newCommitName, setNewCommitName] = useState("");
  const [newCommitAmount, setNewCommitAmount] = useState("");

  const [budgetType, setBudgetType] = useState<"AI_RECOMMENDED" | "MANUAL">(
    "AI_RECOMMENDED"
  );
  // Explicit opt-in default: false (Audit Check 12.2)
  const [aiConsentGiven, setAiConsentGiven] = useState(false);
  const [manualAllocations, setManualAllocations] = useState<Record<string, string>>({});
  const [manualCustomized, setManualCustomized] = useState(false);

  const effectiveIncome =
    occupationType === "STUDENT"
      ? parseFloat(studentAllowance) || 12000
      : parseFloat(takeHomeSalary) || 75000;

  const effectiveSavingsTarget =
    savingsMode === "PERCENTAGE"
      ? Math.round((effectiveIncome * (parseFloat(savingsPercentage) || 20)) / 100)
      : parseFloat(fixedSavingsAmount) || 15000;

  const discretionaryPool = Math.max(0, effectiveIncome - effectiveSavingsTarget);

  const buildAiRecommendedMap = () => {
    const map: Record<string, string> = {};
    for (const c of DEFAULT_CATEGORIES) {
      const pct =
        occupationType === "STUDENT"
          ? c.suggestedPercentage.student
          : c.suggestedPercentage.professional;
      map[c.name] = String(Math.round((discretionaryPool * pct) / 100));
    }
    return map;
  };

  useEffect(() => {
    if (!manualCustomized) {
      setManualAllocations(buildAiRecommendedMap());
    }
  }, [discretionaryPool, occupationType, manualCustomized]);

  const totalManualAllocated = DEFAULT_CATEGORIES.reduce((sum, c) => {
    const val = parseFloat(manualAllocations[c.name] ?? "0");
    return sum + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);

  const handleAddCommitment = () => {
    if (newCommitName && newCommitAmount) {
      setCommitments((prev) => [
        ...prev,
        { name: newCommitName, amount: parseFloat(newCommitAmount) },
      ]);
      setNewCommitName("");
      setNewCommitAmount("");
    }
  };

  const handleFinishOnboarding = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          age,
          mobileNumber,
          financialExperience,
          occupationType,
          monthlyIncome: effectiveIncome,
          additionalIncome:
            occupationType === "STUDENT"
              ? parseFloat(studentAdditionalIncome) || 0
              : parseFloat(profAdditionalIncome) || 0,
          salaryFrequency:
            occupationType === "STUDENT" ? allowanceFrequency : salaryFrequency,
          occupationDetails: {
            allowanceSource,
            accommodationCovered,
            profession,
            employmentType,
          },
          monthlySavingsTarget: effectiveSavingsTarget,
          savingsTargetType: savingsMode,
          savingsGoals: selectedGoals.map((name) => ({
            name,
            targetAmount: Math.round(effectiveIncome * 2.5),
            category: name.includes("Emergency") ? "EMERGENCY" : "OTHER",
          })),
          commitments,
          budgetPreference: budgetType,
          aiConsentGiven,
          ...(budgetType === "MANUAL"
            ? {
                manualAllocations: Object.fromEntries(
                  DEFAULT_CATEGORIES.map((c) => {
                    const num = parseFloat(manualAllocations[c.name] ?? "0");
                    return [c.name, Number.isFinite(num) && num >= 0 ? Math.round(num) : 0];
                  })
                ),
              }
            : {}),
        }),
      });

      if (res.ok) {
        window.location.href = "/";
      } else {
        const err = await res.json();
        alert(err.error || "Failed to complete onboarding.");
      }
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingStatus) {
    return (
      <div className="max-w-2xl mx-auto py-6">
        <div className="ns-shell p-10 text-center text-xs text-ink-subtle animate-pulse">
          Preparing your workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-6">
      <div className="ns-shell p-6 sm:p-10 space-y-6 ns-animate-in">
        {/* Step Progress Tracker */}
        <div>
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider mb-2.5">
            <span className="text-ink-subtle">Step {step} of 5</span>
            <span className="text-accent-major">
              {step === 1 && "Personal Information"}
              {step === 2 && "Occupation & Income"}
              {step === 3 && "Savings Goals"}
              {step === 4 && "Monthly Commitments"}
              {step === 5 && "Initial Budget Allocation"}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden">
            <div
              style={{
                width: `${(step / 5) * 100}%`,
                backgroundColor: "var(--accent-major)",
              }}
              className="h-full rounded-full transition-all duration-300"
            />
          </div>
        </div>

        {/* STEP 1: Personal Information */}
        {step === 1 && (
          <div className="space-y-4 ns-animate-in">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-ink">
                Let&rsquo;s start with the <span className="text-accent-major">basics</span>
              </h2>
              <p className="text-xs text-ink-muted">
                Fin-Lit personalizes all intelligence and benchmarks strictly to your profile.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vikram Malhotra"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="ns-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="vikram@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="ns-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Age
                  </label>
                  <input
                    type="number"
                    placeholder="25"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="ns-input w-full px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    className="ns-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Financial Experience
                  </label>
                  <select
                    value={financialExperience}
                    onChange={(e) => setFinancialExperience(e.target.value)}
                    className="ns-input w-full px-3.5 py-2.5 text-sm"
                  >
                    <option value="BEGINNER">Beginner (Starting fresh)</option>
                    <option value="INTERMEDIATE">Intermediate (Track expenses)</option>
                    <option value="ADVANCED">Advanced (Active investor)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Occupation Classification */}
        {step === 2 && (
          <div className="space-y-5 ns-animate-in">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-ink">
                What best <span className="text-accent-major">describes you</span>?
              </h2>
              <p className="text-xs text-ink-muted">
                Fin-Lit creates tailored budget structures for students vs working professionals.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setOccupationType("STUDENT")}
                className={`ns-card ns-card-hover p-4 text-left ${
                  occupationType === "STUDENT"
                    ? "border-[var(--accent-major)] bg-[var(--badge-bg)]"
                    : ""
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center mb-3">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="font-bold text-sm text-ink">Student</div>
                <p className="text-[11px] text-ink-subtle mt-1">
                  Managing monthly allowance, hostel, canteen, and studies.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setOccupationType("WORKING_PROFESSIONAL")}
                className={`ns-card ns-card-hover p-4 text-left ${
                  occupationType === "WORKING_PROFESSIONAL"
                    ? "border-[var(--accent-major)] bg-[var(--badge-bg)]"
                    : ""
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center mb-3">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div className="font-bold text-sm text-ink">Working Professional</div>
                <p className="text-[11px] text-ink-subtle mt-1">
                  Managing salary, rent, investments, and household commitments.
                </p>
              </button>
            </div>

            {occupationType === "STUDENT" ? (
              <div className="ns-card p-4 space-y-3 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Monthly Allowance (₹ INR) *
                  </label>
                  <input
                    type="number"
                    value={studentAllowance}
                    onChange={(e) => setStudentAllowance(e.target.value)}
                    className="ns-input w-full px-3 py-2 font-bold text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                      Source of Allowance
                    </label>
                    <select
                      value={allowanceSource}
                      onChange={(e) => setAllowanceSource(e.target.value)}
                      className="ns-input w-full px-3 py-2"
                    >
                      <option value="PARENTS">Parents / Guardians</option>
                      <option value="SCHOLARSHIP">Scholarship / Fellowship</option>
                      <option value="PART_TIME">Part-time Work / Intern</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                      Accommodation &amp; Food
                    </label>
                    <select
                      value={accommodationCovered}
                      onChange={(e) => setAccommodationCovered(e.target.value)}
                      className="ns-input w-full px-3 py-2"
                    >
                      <option value="FULLY_COVERED">Hostel/Room fully covered</option>
                      <option value="PARTIAL">Partially covered (Need mess)</option>
                      <option value="SELF">Self-funded rent &amp; food</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="ns-card p-4 space-y-3 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Monthly Take-Home Salary (₹ INR) *
                  </label>
                  <input
                    type="number"
                    value={takeHomeSalary}
                    onChange={(e) => setTakeHomeSalary(e.target.value)}
                    className="ns-input w-full px-3 py-2 font-bold text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                      Profession / Industry
                    </label>
                    <input
                      type="text"
                      value={profession}
                      onChange={(e) => setProfession(e.target.value)}
                      className="ns-input w-full px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                      Employment Type
                    </label>
                    <select
                      value={employmentType}
                      onChange={(e) => setEmploymentType(e.target.value)}
                      className="ns-input w-full px-3 py-2"
                    >
                      <option value="FULL_TIME">Full-Time Employee</option>
                      <option value="FREELANCE">Freelancer / Contract</option>
                      <option value="BUSINESS">Self-Employed / Business</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Savings Goals */}
        {step === 3 && (
          <div className="space-y-5 ns-animate-in">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-ink">
                How much would you like to <span className="text-accent-major">save</span>?
              </h2>
              <p className="text-xs text-ink-muted">
                Fin-Lit treats your savings target as a non-negotiable priority before calculating your discretionary budget.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSavingsMode("PERCENTAGE")}
                className={`ns-card p-3 text-xs font-bold text-left ${
                  savingsMode === "PERCENTAGE"
                    ? "border-[var(--accent-major)] bg-[var(--badge-bg)] text-accent-major"
                    : "text-ink-muted"
                }`}
              >
                Percentage of Income (e.g. 20%)
              </button>
              <button
                type="button"
                onClick={() => setSavingsMode("FIXED")}
                className={`ns-card p-3 text-xs font-bold text-left ${
                  savingsMode === "FIXED"
                    ? "border-[var(--accent-major)] bg-[var(--badge-bg)] text-accent-major"
                    : "text-ink-muted"
                }`}
              >
                Fixed Amount (e.g. ₹15,000)
              </button>
            </div>

            <div>
              {savingsMode === "PERCENTAGE" ? (
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span className="text-ink-muted">
                      Target: {savingsPercentage}% of income
                    </span>
                    <span className="text-accent-major font-extrabold tabular-nums">
                      {formatINR(effectiveSavingsTarget)} / mo
                    </span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="50"
                    step="5"
                    value={savingsPercentage}
                    onChange={(e) => setSavingsPercentage(e.target.value)}
                    className="w-full accent-[var(--accent-major)]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1">
                    Fixed Monthly Savings (₹ INR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={fixedSavingsAmount}
                    onChange={(e) => setFixedSavingsAmount(e.target.value)}
                    className="ns-input w-full px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-accent-major">
                What are you saving for? (Select any)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {[
                  "Emergency Reserve",
                  "Gadgets & Tech",
                  "Travel & Vacation",
                  "Education / Course",
                  "Vehicle / Car",
                  "Long-Term Investments",
                ].map((g) => {
                  const isChecked = selectedGoals.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          setSelectedGoals(selectedGoals.filter((x) => x !== g));
                        } else {
                          setSelectedGoals([...selectedGoals, g]);
                        }
                      }}
                      className={`ns-card p-2.5 text-left font-semibold ${
                        isChecked
                          ? "border-[var(--accent-major)] bg-[var(--badge-bg)] text-accent-major"
                          : "text-ink-muted"
                      }`}
                    >
                      {isChecked ? "✓ " : "+ "}
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Monthly Commitments */}
        {step === 4 && (
          <div className="space-y-5 ns-animate-in">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-ink">
                Monthly <span className="text-accent-major">Financial Commitments</span>
              </h2>
              <p className="text-xs text-ink-muted">
                Enter your fixed recurring bills so Fin-Lit protects them before everyday spending.
              </p>
            </div>

            <div className="space-y-2">
              {commitments.map((c, i) => (
                <div
                  key={i}
                  className="ns-card flex items-center justify-between p-3 text-xs"
                >
                  <span className="font-semibold text-ink">{c.name}</span>
                  <div className="flex items-center space-x-3">
                    <span className="font-extrabold text-accent-major tabular-nums">
                      {formatINR(c.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCommitments(commitments.filter((_, idx) => idx !== i))
                      }
                      style={{ color: "var(--status-danger)" }}
                      className="font-bold text-base leading-none"
                    >
                      &times;
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center space-x-2 text-xs">
              <input
                type="text"
                placeholder="Commitment name (e.g. Gym, Electricity)"
                value={newCommitName}
                onChange={(e) => setNewCommitName(e.target.value)}
                className="ns-input flex-1 px-3 py-2"
              />
              <input
                type="number"
                placeholder="₹ Amount"
                value={newCommitAmount}
                onChange={(e) => setNewCommitAmount(e.target.value)}
                className="ns-input w-28 px-3 py-2 font-bold tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddCommitment}
                className="ns-btn-secondary px-3.5 py-2 text-xs"
              >
                + Add
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: Initial Budget Configuration */}
        {step === 5 && (
          <div className="space-y-5 ns-animate-in">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-ink">
                Initial <span className="text-accent-major">Budget Configuration</span>
              </h2>
              <p className="text-xs text-ink-muted">
                Choose how you want your discretionary pool of{" "}
                <strong className="text-accent-major font-extrabold tabular-nums">
                  {formatINR(discretionaryPool)}
                </strong>{" "}
                divided across categories.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setBudgetType("AI_RECOMMENDED")}
                className={`ns-card ns-card-hover p-3.5 text-left ${
                  budgetType === "AI_RECOMMENDED"
                    ? "border-[var(--accent-major)] bg-[var(--badge-bg)]"
                    : ""
                }`}
              >
                <div className="flex items-center space-x-1.5 text-accent-major font-bold text-xs mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Recommended</span>
                </div>
                <p className="text-[11px] text-ink-subtle">
                  Calculated using Indian fintech benchmarks tailored for{" "}
                  {occupationType === "STUDENT" ? "Students" : "Working Professionals"}.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setBudgetType("MANUAL")}
                className={`ns-card ns-card-hover p-3.5 text-left ${
                  budgetType === "MANUAL"
                    ? "border-[var(--accent-major)] bg-[var(--badge-bg)]"
                    : ""
                }`}
              >
                <div className="font-bold text-xs text-ink mb-1">Manual Allocation</div>
                <p className="text-[11px] text-ink-subtle">
                  Customize individual category limits yourself directly in the budget dashboard.
                </p>
              </button>
            </div>

            <div className="ns-card p-4 space-y-2.5 text-xs">
              <div
                className="font-bold text-accent-major uppercase tracking-wider text-[10px] flex items-center justify-between pb-2 flex-wrap gap-2"
                style={{ borderBottom: "1px solid var(--border-subtle)" }}
              >
                <span>
                  {budgetType === "MANUAL"
                    ? "Enter Your Monthly Limit per Category (₹)"
                    : "AI-Calculated Initial Budget (All 12 Categories)"}
                </span>
                {budgetType === "MANUAL" && (
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setManualCustomized(false);
                        setManualAllocations(buildAiRecommendedMap());
                      }}
                      className="text-[10px] font-bold text-accent-major hover:underline"
                    >
                      Fill AI Split
                    </button>
                    <span className="opacity-40">&bull;</span>
                    <button
                      type="button"
                      onClick={() => {
                        setManualCustomized(true);
                        const zeros: Record<string, string> = {};
                        for (const c of DEFAULT_CATEGORIES) zeros[c.name] = "0";
                        setManualAllocations(zeros);
                      }}
                      className="text-[10px] font-bold text-ink-subtle hover:underline"
                    >
                      Clear to ₹0
                    </button>
                  </div>
                )}
              </div>

              {budgetType === "MANUAL" && (
                <div className="p-2.5 rounded-xl bg-elevated border border-[var(--border-subtle)] flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-ink-muted">
                    Allocated:{" "}
                    <strong className="text-ink">{formatINR(totalManualAllocated)}</strong> /{" "}
                    {formatINR(discretionaryPool)} pool
                  </span>
                  <span
                    className="font-bold"
                    style={{
                      color:
                        totalManualAllocated > discretionaryPool
                          ? "var(--status-danger)"
                          : "var(--accent-major)",
                    }}
                  >
                    {totalManualAllocated > discretionaryPool
                      ? `${formatINR(totalManualAllocated - discretionaryPool)} over pool`
                      : `${formatINR(discretionaryPool - totalManualAllocated)} unallocated`}
                  </span>
                </div>
              )}

              <div className="max-h-72 overflow-y-auto pr-1 space-y-2">
                {DEFAULT_CATEGORIES.map((c) => {
                  const pct =
                    occupationType === "STUDENT"
                      ? c.suggestedPercentage.student
                      : c.suggestedPercentage.professional;
                  const aiAmt = Math.round((discretionaryPool * pct) / 100);

                  if (budgetType === "MANUAL") {
                    return (
                      <div key={c.name} className="flex items-center justify-between gap-3">
                        <span className="text-ink font-medium">{c.name}</span>
                        <div className="relative w-32 shrink-0">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-subtle font-bold text-xs">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={manualAllocations[c.name] ?? ""}
                            onChange={(e) => {
                              setManualCustomized(true);
                              setManualAllocations((prev) => ({
                                ...prev,
                                [c.name]: e.target.value,
                              }));
                            }}
                            className="ns-input w-full pl-6 pr-2.5 py-1.5 text-xs font-bold tabular-nums text-right"
                          />
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={c.name} className="flex items-center justify-between">
                      <span className="text-ink-muted">{c.name}</span>
                      <span className="font-bold text-ink tabular-nums">
                        {formatINR(aiAmt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="ns-card p-3.5 flex items-start space-x-2.5 text-xs">
              <input
                id="onboarding-ai-consent"
                type="checkbox"
                checked={aiConsentGiven}
                onChange={(e) => setAiConsentGiven(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--accent-major)] rounded shrink-0"
              />
              <label htmlFor="onboarding-ai-consent" className="text-ink-muted leading-relaxed">
                <strong className="text-ink">
                  Optional: Enable external Gemini AI financial assistant
                </strong>{" "}
                — sends anonymized category aggregates only (never your name, email, or raw
                transactions). Leave unchecked to use 100% local deterministic intelligence.
              </label>
            </div>
          </div>
        )}

        {/* Footer Navigation Buttons */}
        <div
          className="pt-4 flex items-center justify-between"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="ns-btn-secondary px-4 py-2 text-xs flex items-center space-x-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {step < 5 ? (
            <button
              type="button"
              disabled={step === 1 && (!fullName || !email)}
              onClick={() => setStep(step + 1)}
              className="ns-btn-primary px-5 py-2.5 text-xs disabled:opacity-50 flex items-center space-x-1.5"
            >
              <span>Continue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinishOnboarding}
              className="ns-btn-primary px-6 py-2.5 text-xs disabled:opacity-50 flex items-center space-x-1.5"
            >
              <span>{submitting ? "Launching Fin-Lit..." : "Complete Setup & Launch"}</span>
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Edit2,
  Trash2,
  Clock,
  SlidersHorizontal,
  Save,
  X,
  Lock,
} from "lucide-react";
import { formatINR } from "@/lib/constants";
import ReallocationModal from "@/components/common/ReallocationModal";

export default function BudgetsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [reallocation, setReallocation] = useState<any>(null);
  const [isReallocModalOpen, setIsReallocModalOpen] = useState(false);

  // Single-category quick edit modal
  const [editingAlloc, setEditingAlloc] = useState<any>(null);
  const [newAllocAmount, setNewAllocAmount] = useState("");
  const [savingSingle, setSavingSingle] = useState(false);
  const [singleError, setSingleError] = useState<string | null>(null);

  // Bulk Manual Budget Allocation modal
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualIncome, setManualIncome] = useState("");
  const [manualSavingsTarget, setManualSavingsTarget] = useState("");
  const [manualAmounts, setManualAmounts] = useState<Record<string, string>>({});
  const [savingManual, setSavingManual] = useState(false);
  const [loadingAiRec, setLoadingAiRec] = useState(false);
  const [aiRecNote, setAiRecNote] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);

  // Custom Category modal
  const [isAddCatOpen, setIsAddCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatAllocation, setNewCatAllocation] = useState("");
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  // Page-level success toast
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchBudgetData();
    fetchReallocationSuggestion();
  }, []);

  const showSuccess = (msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(null), 3500);
  };

  const fetchBudgetData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/budgets");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchReallocationSuggestion = async () => {
    try {
      const res = await fetch("/api/budgets/reallocate");
      if (res.ok) {
        const json = await res.json();
        setReallocation(json.recommendation);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const openManualAllocator = async (prefillMode: "current" | "ai" = "current") => {
    const categories = data?.categories || [];
    const existingAllocs = data?.budget?.allocations || [];
    const incomeVal =
      data?.budget?.totalIncome ?? data?.defaults?.totalIncome ?? 50000;
    const savingsVal =
      data?.budget?.savingsTarget ?? data?.defaults?.savingsTarget ?? 10000;

    setManualIncome(String(incomeVal));
    setManualSavingsTarget(String(savingsVal));
    setManualError(null);
    setAiRecNote(null);

    const map: Record<string, string> = {};
    for (const cat of categories) {
      const found = existingAllocs.find((a: any) => a.categoryId === cat.id);
      map[cat.id] = found ? String(found.allocatedAmount) : "0";
    }
    setManualAmounts(map);
    setIsManualModalOpen(true);

    if (prefillMode === "ai" && data?.aiBudgetEligibility?.unlocked) {
      await fetchAndApplyAiRecommendation(incomeVal, savingsVal);
    }
  };

  const applyEvenSplitInModal = () => {
    const categories = data?.categories || [];
    const inc = parseFloat(manualIncome) || 0;
    const sav = parseFloat(manualSavingsTarget) || 0;
    const pool = Math.max(0, Math.round(inc - sav));
    const perCat = categories.length > 0 ? Math.floor(pool / categories.length) : 0;
    const remainder = pool - perCat * categories.length;

    const next: Record<string, string> = {};
    categories.forEach((cat: any, idx: number) => {
      next[cat.id] = String(perCat + (idx === 0 ? remainder : 0));
    });
    setManualAmounts(next);
    setAiRecNote(null);
  };

  const fetchAndApplyAiRecommendation = async (
    overrideIncome?: number,
    overrideSavings?: number
  ) => {
    setManualError(null);
    setAiRecNote(null);
    setLoadingAiRec(true);
    try {
      const inc = overrideIncome ?? (parseFloat(manualIncome) || 0);
      const sav = overrideSavings ?? (parseFloat(manualSavingsTarget) || 0);
      const res = await fetch("/api/budgets/ai-recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ totalIncome: inc, savingsTarget: sav }),
      });
      const json = await res.json();
      if (!res.ok) {
        setManualError(json.error || "AI Budget Recommendation is currently locked.");
        return;
      }

      const next: Record<string, string> = {};
      for (const item of json.recommendation?.allocations || []) {
        next[item.categoryId] = String(item.allocatedAmount);
      }
      setManualAmounts((prev) => ({ ...prev, ...next }));
      setAiRecNote(
        json.recommendation?.basedOnRealHistory
          ? `AI allocation generated from your last ${json.recommendation.analyzedTransactions} expense transactions. Review or tweak any limit before saving.`
          : "AI allocation generated from your profile benchmarks (log expenses to refine further). Review or tweak before saving."
      );
    } catch {
      setManualError("Network error while fetching AI recommendation.");
    } finally {
      setLoadingAiRec(false);
    }
  };

  const handleSaveManualBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);

    const parsedIncome = parseFloat(manualIncome);
    const parsedSavings = parseFloat(manualSavingsTarget);
    if (!Number.isFinite(parsedIncome) || parsedIncome < 0) {
      setManualError("Please enter a valid non-negative monthly income.");
      return;
    }
    if (!Number.isFinite(parsedSavings) || parsedSavings < 0) {
      setManualError("Please enter a valid non-negative savings target.");
      return;
    }

    const categories = data?.categories || [];
    const allocations = [];
    for (const cat of categories) {
      const raw = manualAmounts[cat.id];
      const val = raw === "" || raw === undefined ? 0 : parseFloat(raw);
      if (!Number.isFinite(val) || val < 0) {
        setManualError(`Enter a valid non-negative amount for ${cat.name}.`);
        return;
      }
      allocations.push({
        categoryId: cat.id,
        allocatedAmount: Math.round(val * 100) / 100,
      });
    }

    setSavingManual(true);
    try {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: data?.month,
          totalIncome: parsedIncome,
          savingsTarget: parsedSavings,
          allocations,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setManualError(json.error || "Failed to save budget allocations.");
        return;
      }

      setIsManualModalOpen(false);
      await fetchBudgetData();
      fetchReallocationSuggestion();
      showSuccess("Manual budget allocations saved!");
    } catch {
      setManualError("Network error while saving allocations. Please try again.");
    } finally {
      setSavingManual(false);
    }
  };

  const handleUpdateAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSingleError(null);
    if (!editingAlloc || newAllocAmount === "") return;

    const parsedAmount = parseFloat(newAllocAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setSingleError("Please enter a valid amount (₹0 or higher).");
      return;
    }

    setSavingSingle(true);
    try {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: data?.month,
          allocations: [
            {
              categoryId: editingAlloc.categoryId,
              allocatedAmount: Math.round(parsedAmount * 100) / 100,
            },
          ],
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setSingleError(json.error || "Unable to update budget allocation.");
        return;
      }

      setEditingAlloc(null);
      await fetchBudgetData();
      fetchReallocationSuggestion();
      showSuccess(`Updated ${editingAlloc.categoryName} budget to ${formatINR(parsedAmount)}.`);
    } catch {
      setSingleError("Network error. Please try again.");
    } finally {
      setSavingSingle(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    if (!newCatName.trim()) return;

    const parsedInit =
      newCatAllocation.trim() === "" ? 0 : parseFloat(newCatAllocation);
    if (!Number.isFinite(parsedInit) || parsedInit < 0) {
      setCatError("Initial allocation must be ₹0 or higher.");
      return;
    }

    setSavingCat(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          initialAllocation: Math.round(parsedInit * 100) / 100,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setCatError(json.error || "Unable to create category.");
        return;
      }

      setIsAddCatOpen(false);
      setNewCatName("");
      setNewCatAllocation("");
      await fetchBudgetData();
      showSuccess(`Created custom category "${newCatName.trim()}".`);
    } catch {
      setCatError("Network error. Please try again.");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCustomCategory = async (categoryId: string, categoryName: string) => {
    if (
      !confirm(
        `Delete custom category "${categoryName}"? Any transactions in this category will be safely moved to Miscellaneous.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/categories?id=${categoryId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchBudgetData();
        fetchReallocationSuggestion();
      } else {
        const err = await res.json();
        alert(err.error || "Unable to delete category.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-[18px] bg-elevated border border-[var(--border-subtle)]" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 rounded-[14px] bg-elevated border border-[var(--border-subtle)]" />
          ))}
        </div>
      </div>
    );
  }

  const budget = data?.budget;
  const summary = data?.summary;
  const categories = data?.categories || [];
  const categoryMetrics = summary?.categoryMetrics || [];
  const aiEligibility = data?.aiBudgetEligibility || {
    unlocked: false,
    requiredDays: 30,
    daysUsed: 0,
    daysRemaining: 30,
    progressPct: 0,
    unlockDate: null,
  };
  const unlockDateLabel = aiEligibility.unlockDate
    ? new Date(aiEligibility.unlockDate).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "in 30 days";

  // Categories that exist for the user but don't yet have an allocation row this month
  const allocatedIds = new Set(categoryMetrics.map((c: any) => c.categoryId));
  const unallocatedCategories = categories.filter((c: any) => !allocatedIds.has(c.id));

  // Live totals inside the Manual Allocation modal
  const modalPool = Math.max(
    0,
    (parseFloat(manualIncome) || 0) - (parseFloat(manualSavingsTarget) || 0)
  );
  const modalTotalAllocated = categories.reduce((sum: number, cat: any) => {
    const val = parseFloat(manualAmounts[cat.id] ?? "0");
    return sum + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ns-animate-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Intelligent <span className="text-accent-major">Budget</span> Management
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Manually allocate category limits, track real-time spending velocity, and review AI reallocations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => openManualAllocator("current")}
            className="ns-btn-primary px-4 py-2 text-xs flex items-center space-x-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Manual Allocation</span>
          </button>
          <button
            onClick={() => {
              setCatError(null);
              setIsAddCatOpen(true);
            }}
            className="ns-btn-secondary px-3.5 py-2 text-xs"
          >
            + Add Custom Category
          </button>
          {reallocation ? (
            <button
              onClick={() => setIsReallocModalOpen(true)}
              className="ns-btn-secondary px-3.5 py-2 text-xs flex items-center space-x-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent-major" />
              <span>AI Reallocation Proposal</span>
            </button>
          ) : (
            <button
              onClick={fetchReallocationSuggestion}
              className="ns-btn-secondary px-3.5 py-2 text-xs flex items-center space-x-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent-major" />
              <span>Scan for AI Rebalance</span>
            </button>
          )}
        </div>
      </div>

      {bannerMsg && (
        <div className="ns-shell p-3.5 flex items-center space-x-2 text-xs font-bold text-accent-major border border-[var(--badge-border)] ns-animate-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* Top Level Summary Cards */}
      <div className="ns-shell p-4 sm:p-5 ns-animate-in ns-delay-1">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Monthly Inflow", val: formatINR(summary?.totalIncome ?? data?.defaults?.totalIncome ?? 0) },
            { label: "Allocated Budget", val: formatINR(summary?.totalAllocatedBudget ?? 0) },
            { label: "Total Spent", val: formatINR(summary?.totalExpenditure ?? 0) },
            { label: "Remaining", val: formatINR(summary?.totalRemainingBudget ?? 0), accent: true },
            { label: "Savings Target", val: formatINR(budget?.savingsTarget ?? data?.defaults?.savingsTarget ?? 0), accent: true },
            { label: "Budget Consumed", val: `${summary?.budgetUtilizationPercentage ?? 0}%` },
          ].map((stat) => (
            <div key={stat.label} className="ns-card ns-card-hover p-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-accent-major block">
                {stat.label}
              </span>
              <div
                className={`text-base font-extrabold mt-1.5 tabular-nums ${
                  stat.accent ? "text-accent-major" : "text-ink"
                }`}
              >
                {stat.val}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Smart Budget Unlock Status Banner (Unlocks after 30 days / 1 month of usage) */}
      <div className="ns-shell p-4 sm:p-5 ns-animate-in ns-delay-1 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start space-x-3.5 flex-1">
          <div className="w-10 h-10 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center shrink-0">
            {aiEligibility.unlocked ? (
              <Sparkles className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-accent-major">
                {aiEligibility.unlocked
                  ? "AI Smart Budget Allocation Unlocked"
                  : "AI Smart Budget Allocation — Unlocks After 1 Month"}
              </span>
              <span className="ns-badge text-[10px] px-2.5 py-0.5 tabular-nums">
                {aiEligibility.unlocked
                  ? `${aiEligibility.daysUsed} days of data`
                  : `Day ${aiEligibility.daysUsed} of ${aiEligibility.requiredDays}`}
              </span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              {aiEligibility.unlocked
                ? "Fin-Lit AI has collected enough spending history to recommend personalized monthly category limits tailored to your real habits."
                : `Keep logging your expenses for ${aiEligibility.daysRemaining} more day${
                    aiEligibility.daysRemaining === 1 ? "" : "s"
                  } (unlocks ${unlockDateLabel}) so Fin-Lit AI has enough data to allocate your budget smartly. Until then, manage your limits manually.`}
            </p>
            {!aiEligibility.unlocked && (
              <div className="max-w-md pt-0.5">
                <div className="w-full h-2 rounded-full bg-elevated border border-[var(--border-subtle)] overflow-hidden">
                  <div
                    style={{
                      width: `${Math.max(4, aiEligibility.progressPct)}%`,
                      backgroundColor: "var(--accent-major)",
                    }}
                    className="h-full rounded-full transition-all duration-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {aiEligibility.unlocked ? (
          <button
            type="button"
            onClick={() => openManualAllocator("ai")}
            className="ns-btn-primary px-4 py-2 text-xs shrink-0 inline-flex items-center space-x-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate AI Budget</span>
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="ns-btn-secondary px-4 py-2 text-xs shrink-0 inline-flex items-center space-x-1.5 opacity-60 cursor-not-allowed"
            title={`Unlocks on ${unlockDateLabel}`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Unlocks in {aiEligibility.daysRemaining}d</span>
          </button>
        )}
      </div>

      {/* Empty State when no monthly budget has been configured yet */}
      {!budget && (
        <div className="ns-shell p-8 text-center space-y-4 ns-animate-in">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-lg font-extrabold text-ink">
              Set Up Your Monthly Budget ({data?.month})
            </h2>
            <p className="text-xs text-ink-muted leading-relaxed">
              {aiEligibility.unlocked
                ? "You haven't allocated category budgets for this month yet. Allocate manually or let Fin-Lit AI recommend limits from your spending history."
                : `You haven't allocated category budgets for this month yet. Set your manual limits below — AI-recommended budgets unlock after 30 days (${aiEligibility.daysRemaining}d left).`}
            </p>
          </div>
          <div className="flex items-center justify-center flex-wrap gap-3 pt-1">
            <button
              onClick={() => openManualAllocator("current")}
              className="ns-btn-primary px-5 py-2.5 text-xs inline-flex items-center space-x-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Allocate Categories Manually</span>
            </button>
            {aiEligibility.unlocked ? (
              <button
                onClick={() => openManualAllocator("ai")}
                className="ns-btn-secondary px-5 py-2.5 text-xs inline-flex items-center space-x-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-accent-major" />
                <span>Start from AI Recommended Split</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="ns-btn-secondary px-5 py-2.5 text-xs inline-flex items-center space-x-1.5 opacity-60 cursor-not-allowed"
                title={`Unlocks after 30 days of using Fin-Lit (${unlockDateLabel})`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>AI Split (Unlocks in {aiEligibility.daysRemaining}d)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inverted Contrast Band — AI Reallocation Callout */}
      {reallocation && (
        <div className="ns-band p-5 sm:p-6 shadow-shell ns-animate-in ns-delay-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-minor)] text-[var(--cream)] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase font-extrabold tracking-wider">
                  Intelligent Reallocation Detected
                </span>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full border border-current font-bold opacity-85">
                  {reallocation.urgency} Urgency
                </span>
              </div>
              <p className="text-sm font-bold mt-1">
                Transfer {formatINR(reallocation.recommendedAmount)} from{" "}
                {reallocation.fromCategoryName} to {reallocation.toCategoryName}
              </p>
              <p className="text-xs mt-1 max-w-2xl leading-relaxed opacity-85">
                {reallocation.reason}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsReallocModalOpen(true)}
            className="ns-btn-primary px-5 py-2.5 text-xs shrink-0 flex items-center space-x-1.5"
          >
            <span>Review &amp; Approve</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Category Budget Cards Grid */}
      {categoryMetrics.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 ns-animate-in ns-delay-2">
          {categoryMetrics.map((cat: any) => {
            const isOver = cat.status === "EXCEEDED";
            const isWarning = cat.status === "APPROACHING_LIMIT";
            const statusColor = isOver
              ? "var(--status-danger)"
              : isWarning
              ? "var(--status-warn)"
              : "var(--accent-major)";
            const statusBg = isOver
              ? "var(--status-danger-bg)"
              : isWarning
              ? "var(--status-warn-bg)"
              : "var(--badge-bg)";

            return (
              <div
                key={cat.categoryId}
                className="ns-card ns-card-hover p-5 space-y-4 relative overflow-hidden"
              >
                {/* Category Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-base text-ink">{cat.categoryName}</h3>
                    <div className="flex items-center space-x-2 mt-1.5">
                      <span
                        style={{ backgroundColor: statusBg, color: statusColor }}
                        className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center space-x-1"
                      >
                        {isOver ? (
                          <>
                            <AlertTriangle className="w-3 h-3" />
                            <span>Exceeded Limit</span>
                          </>
                        ) : isWarning ? (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>Approaching Limit</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Healthy</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => {
                        setSingleError(null);
                        setEditingAlloc({
                          categoryId: cat.categoryId,
                          categoryName: cat.categoryName,
                        });
                        setNewAllocAmount(String(cat.allocatedAmount));
                      }}
                      className="p-1.5 rounded-lg text-ink-subtle hover:text-accent-major hover:bg-[var(--badge-bg)] transition-colors"
                      title="Edit Allocation"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {(() => {
                      const original = budget?.allocations?.find(
                        (a: any) => a.categoryId === cat.categoryId
                      );
                      if (original?.category && !original.category.isSystemDefault) {
                        return (
                          <button
                            onClick={() =>
                              handleDeleteCustomCategory(cat.categoryId, cat.categoryName)
                            }
                            className="p-1.5 rounded-lg text-ink-subtle hover:text-[var(--status-danger)] transition-colors"
                            title="Delete Custom Category"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-ink-subtle font-medium">
                      Spent: {formatINR(cat.spentAmount)}
                    </span>
                    <span className="font-bold text-ink">
                      Allocated: {formatINR(cat.allocatedAmount)}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-elevated border border-[var(--border-subtle)] overflow-hidden">
                    <div
                      style={{
                        width: `${Math.min(100, cat.percentageConsumed)}%`,
                        backgroundColor: statusColor,
                      }}
                      className="h-full rounded-full transition-all duration-500"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink-subtle tabular-nums">
                    <span>{cat.percentageConsumed}% consumed</span>
                    <span>{formatINR(cat.remainingAmount)} remaining</span>
                  </div>
                </div>

                {/* Velocity & Projection Metrics */}
                <div className="p-3 rounded-xl bg-elevated border border-[var(--border-subtle)] grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div>
                    <span className="text-[10px] text-accent-major uppercase tracking-wider block font-bold">
                      Current Velocity
                    </span>
                    <span className="font-bold text-ink">
                      {formatINR(cat.dailyVelocity)} / day
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-accent-major uppercase tracking-wider block font-bold">
                      Month-End Est.
                    </span>
                    <span
                      className="font-bold"
                      style={{
                        color: cat.variance < 0 ? "var(--status-danger)" : "var(--text-primary)",
                      }}
                    >
                      {formatINR(cat.projectedMonthEndSpend)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unallocated Categories Strip (lets user click any missing category to allocate it) */}
      {budget && unallocatedCategories.length > 0 && (
        <div className="ns-shell p-4 space-y-2.5 text-xs">
          <div className="font-bold uppercase tracking-wider text-[10px] text-accent-major">
            Unallocated Categories (Click to set a monthly budget)
          </div>
          <div className="flex flex-wrap gap-2">
            {unallocatedCategories.map((cat: any) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSingleError(null);
                  setEditingAlloc({ categoryId: cat.id, categoryName: cat.name });
                  setNewAllocAmount("0");
                }}
                className="ns-card ns-card-hover px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-accent-major"
              >
                + {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bulk Manual Budget Allocation Modal */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-2xl p-6 ns-animate-in max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-3 pb-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <div>
                <h3 className="text-base font-extrabold text-ink">
                  Manual Budget Allocation ({data?.month})
                </h3>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Customize your monthly inflow, savings goal, and exact INR limit for every category.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="p-1.5 rounded-lg text-ink-subtle hover:text-ink"
                aria-label="Close manual allocation modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {manualError && (
              <div
                className="mt-3 p-3 rounded-xl text-xs font-semibold border"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  borderColor: "var(--status-danger)",
                  color: "var(--status-danger)",
                }}
              >
                {manualError}
              </div>
            )}

            <form onSubmit={handleSaveManualBudget} className="flex flex-col flex-1 min-h-0 mt-4 space-y-4">
              {/* Income & Savings Target */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Monthly Income / Allowance (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={manualIncome}
                    onChange={(e) => setManualIncome(e.target.value)}
                    className="ns-input w-full px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Monthly Savings Target (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={manualSavingsTarget}
                    onChange={(e) => setManualSavingsTarget(e.target.value)}
                    className="ns-input w-full px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              {/* Live Discretionary Pool Tracker + Quick Fill */}
              <div className="ns-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-ink-muted">Allocated: </span>
                  <strong className="text-ink">{formatINR(modalTotalAllocated)}</strong>
                  <span className="text-ink-subtle"> / {formatINR(modalPool)} discretionary pool</span>
                </div>
                <div className="flex items-center flex-wrap gap-3">
                  <span
                    className="font-bold"
                    style={{
                      color:
                        modalTotalAllocated > modalPool
                          ? "var(--status-danger)"
                          : "var(--accent-major)",
                    }}
                  >
                    {modalTotalAllocated > modalPool
                      ? `${formatINR(modalTotalAllocated - modalPool)} over pool`
                      : `${formatINR(modalPool - modalTotalAllocated)} left`}
                  </span>
                  <button
                    type="button"
                    onClick={applyEvenSplitInModal}
                    className="text-[11px] font-bold text-ink-muted hover:text-accent-major hover:underline"
                  >
                    Split Evenly
                  </button>
                  {aiEligibility.unlocked ? (
                    <button
                      type="button"
                      disabled={loadingAiRec}
                      onClick={() => fetchAndApplyAiRecommendation()}
                      className="text-[11px] font-bold text-accent-major hover:underline inline-flex items-center space-x-1 disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{loadingAiRec ? "Calculating..." : "AI Recommended Split"}</span>
                    </button>
                  ) : (
                    <span
                      className="text-[11px] font-semibold text-ink-subtle inline-flex items-center space-x-1"
                      title={`AI Budget Recommendation unlocks after 30 days (${unlockDateLabel})`}
                    >
                      <Lock className="w-3 h-3" />
                      <span>AI Split ({aiEligibility.daysRemaining}d left)</span>
                    </span>
                  )}
                </div>
              </div>

              {aiRecNote && (
                <div className="p-2.5 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-[11px] font-semibold text-accent-major">
                  {aiRecNote}
                </div>
              )}

              {/* Category Inputs List */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                {categories.map((cat: any) => (
                  <div
                    key={cat.id}
                    className="ns-card px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="font-semibold text-ink">
                      {cat.name}
                      {!cat.isSystemDefault && (
                        <span className="ml-2 text-[10px] text-accent-major font-bold uppercase">
                          Custom
                        </span>
                      )}
                    </div>
                    <div className="relative w-36 shrink-0">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-ink-subtle">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={manualAmounts[cat.id] ?? "0"}
                        onChange={(e) =>
                          setManualAmounts((prev) => ({
                            ...prev,
                            [cat.id]: e.target.value,
                          }))
                        }
                        className="ns-input w-full pl-7 pr-3 py-1.5 text-sm font-bold tabular-nums text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div
                className="pt-3 flex items-center justify-end space-x-2"
                style={{ borderTop: "1px solid var(--border-subtle)" }}
              >
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="ns-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="ns-btn-primary px-5 py-2 text-xs inline-flex items-center space-x-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingManual ? "Saving..." : "Save All Allocations"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Custom Category Modal */}
      {isAddCatOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-sm p-6 ns-animate-in">
            <h3 className="text-base font-bold text-ink mb-1">
              Create Custom Category
            </h3>
            <p className="text-xs text-ink-subtle mb-4">
              Add a new budget category to tailor your financial management.
            </p>

            {catError && (
              <div
                className="mb-3 p-2.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }}
              >
                {catError}
              </div>
            )}

            <form onSubmit={handleAddCategory} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pet Care, Hobbies, Donations"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="ns-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1.5">
                  Initial Monthly Allocation (₹ INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-ink-subtle">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="3000"
                    value={newCatAllocation}
                    onChange={(e) => setNewCatAllocation(e.target.value)}
                    className="ns-input w-full pl-8 pr-4 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddCatOpen(false)}
                  className="ns-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="ns-btn-primary px-5 py-2 text-xs disabled:opacity-50"
                >
                  {savingCat ? "Creating..." : "Create & Allocate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Single Allocation Modal */}
      {editingAlloc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-sm p-6 ns-animate-in">
            <h3 className="text-base font-bold text-ink mb-1">
              Edit {editingAlloc.categoryName} Budget
            </h3>
            <p className="text-xs text-ink-subtle mb-4">
              Update the exact monthly allocated amount for this category.
            </p>

            {singleError && (
              <div
                className="mb-3 p-2.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }}
              >
                {singleError}
              </div>
            )}

            <form onSubmit={handleUpdateAllocation} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
                  Allocated Amount (₹ INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-ink-subtle">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={newAllocAmount}
                    onChange={(e) => setNewAllocAmount(e.target.value)}
                    className="ns-input w-full pl-8 pr-4 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAlloc(null)}
                  className="ns-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSingle}
                  className="ns-btn-primary px-5 py-2 text-xs disabled:opacity-50"
                >
                  {savingSingle ? "Saving..." : "Save Allocation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reallocation Approval Modal */}
      {reallocation && isReallocModalOpen && (
        <ReallocationModal
          isOpen={isReallocModalOpen}
          onClose={() => setIsReallocModalOpen(false)}
          onSuccess={() => {
            setIsReallocModalOpen(false);
            fetchBudgetData();
            fetchReallocationSuggestion();
          }}
          recommendation={reallocation}
        />
      )}
    </div>
  );
}

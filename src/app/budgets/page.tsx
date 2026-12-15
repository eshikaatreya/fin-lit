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
} from "lucide-react";
import { formatINR } from "@/lib/constants";
import ReallocationModal from "@/components/common/ReallocationModal";

export default function BudgetsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [reallocation, setReallocation] = useState<any>(null);
  const [isReallocModalOpen, setIsReallocModalOpen] = useState(false);
  const [editingAlloc, setEditingAlloc] = useState<any>(null);
  const [newAllocAmount, setNewAllocAmount] = useState("");
  const [isAddCatOpen, setIsAddCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatAllocation, setNewCatAllocation] = useState("");

  useEffect(() => {
    fetchBudgetData();
    fetchReallocationSuggestion();
  }, []);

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

  const handleUpdateAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAlloc || !newAllocAmount) return;

    try {
      const currentAllocations = data.budget.allocations.map((a: any) => ({
        categoryId: a.categoryId,
        allocatedAmount:
          a.id === editingAlloc.id ? parseFloat(newAllocAmount) : a.allocatedAmount,
      }));

      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allocations: currentAllocations }),
      });

      if (res.ok) {
        setEditingAlloc(null);
        fetchBudgetData();
        fetchReallocationSuggestion();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName) return;

    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName,
          initialAllocation: parseFloat(newCatAllocation) || 0,
        }),
      });

      if (res.ok) {
        setIsAddCatOpen(false);
        setNewCatName("");
        setNewCatAllocation("");
        fetchBudgetData();
      }
    } catch (e) {
      console.error(e);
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
  const categoryMetrics = summary?.categoryMetrics || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ns-animate-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Intelligent <span className="text-accent-major">Budget</span> Management
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Real-time category spending velocity, month-end projections, and AI-powered reallocation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsAddCatOpen(true)}
            className="ns-btn-secondary px-3.5 py-2 text-xs"
          >
            + Add Custom Category
          </button>
          {reallocation ? (
            <button
              onClick={() => setIsReallocModalOpen(true)}
              className="ns-btn-primary px-4 py-2 text-xs flex items-center space-x-2"
            >
              <Sparkles className="w-4 h-4" />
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

      {/* Top Level Summary Cards */}
      <div className="ns-shell p-4 sm:p-5 ns-animate-in ns-delay-1">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Monthly Inflow", val: formatINR(summary?.totalIncome) },
            { label: "Allocated Budget", val: formatINR(summary?.totalAllocatedBudget) },
            { label: "Total Spent", val: formatINR(summary?.totalExpenditure) },
            { label: "Remaining", val: formatINR(summary?.totalRemainingBudget), accent: true },
            { label: "Savings Target", val: formatINR(budget?.savingsTarget), accent: true },
            { label: "Budget Consumed", val: `${summary?.budgetUtilizationPercentage}%` },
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
                      const original = budget.allocations.find(
                        (a: any) => a.categoryId === cat.categoryId
                      );
                      setEditingAlloc(original);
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
                    step="100"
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
                <button type="submit" className="ns-btn-primary px-5 py-2 text-xs">
                  Create &amp; Allocate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Allocation Modal */}
      {editingAlloc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-sm p-6 ns-animate-in">
            <h3 className="text-base font-bold text-ink mb-1">
              Edit {editingAlloc.category?.name} Budget
            </h3>
            <p className="text-xs text-ink-subtle mb-4">
              Update monthly allocated amount for this category.
            </p>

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
                    step="100"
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
                <button type="submit" className="ns-btn-primary px-5 py-2 text-xs">
                  Save Allocation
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

"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Sparkles,
  ArrowRight,
  ChevronDown,
  Minus,
  Plus,
  AlertCircle,
} from "lucide-react";
import { predictTransactionCategory } from "@/lib/ai/categorizer";
import { DEFAULT_CATEGORIES, formatINR } from "@/lib/constants";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingTransaction?: any | null;
}

const COMPACT_PAYMENT_METHODS = [
  { id: "UPI", label: "UPI" },
  { id: "DEBIT_CARD", label: "Debit Card" },
  { id: "CREDIT_CARD", label: "Credit Card" },
  { id: "NET_BANKING", label: "Net Banking" },
  { id: "CASH", label: "Cash" },
  { id: "BANK_TRANSFER", label: "Bank Transfer" },
];

function formatIndianDisplayDate(isoDate: string): string {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
}

export default function AddTransactionModal({
  isOpen,
  onClose,
  onSuccess,
  editingTransaction = null,
}: Props) {
  const isEditing = Boolean(editingTransaction);

  const [amount, setAmount] = useState(
    editingTransaction ? String(editingTransaction.amount) : ""
  );
  const [type, setType] = useState<"EXPENSE" | "INCOME">(
    editingTransaction?.type === "INCOME" ? "INCOME" : "EXPENSE"
  );
  const [selectedCategory, setSelectedCategory] = useState(
    editingTransaction?.category?.name || "Food & Dining"
  );
  const [categoryManuallyPicked, setCategoryManuallyPicked] = useState(
    Boolean(editingTransaction)
  );
  const [merchant, setMerchant] = useState(editingTransaction?.merchant || "");
  const [description, setDescription] = useState(
    editingTransaction?.description || ""
  );
  const [showNoteField, setShowNoteField] = useState(
    Boolean(editingTransaction?.description || editingTransaction?.notes)
  );
  const [aiSuggestedCat, setAiSuggestedCat] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState(
    editingTransaction?.paymentMethod || "UPI"
  );
  const [date, setDate] = useState(
    editingTransaction?.date
      ? new Date(editingTransaction.date).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [notes] = useState(editingTransaction?.notes || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [budgetAllocations, setBudgetAllocations] = useState<
    Array<{ categoryName: string; allocatedAmount: number; spentAmount: number }>
  >([]);

  useEffect(() => {
    if (!isOpen) return;

    fetch("/api/categories")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.categories?.length) {
          setCategories(
            data.categories.map((c: any) => ({ id: c.id, name: c.name }))
          );
        }
      })
      .catch(() => {});

    fetch("/api/budgets")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const metrics = data?.summary?.categoryMetrics || [];
        if (metrics.length > 0) {
          setBudgetAllocations(
            metrics.map((m: any) => ({
              categoryName: m.categoryName,
              allocatedAmount: m.allocatedAmount,
              spentAmount: m.spentAmount,
            }))
          );
        } else if (data?.budget?.allocations?.length) {
          setBudgetAllocations(
            data.budget.allocations.map((a: any) => ({
              categoryName: a.category?.name || "",
              allocatedAmount: a.allocatedAmount || 0,
              spentAmount: a.spentAmount || 0,
            }))
          );
        }
      })
      .catch(() => {});
  }, [isOpen]);

  // Suggest category gently from optional merchant without overriding explicit user selection
  useEffect(() => {
    if (!isEditing && merchant.trim().length >= 2) {
      const pred = predictTransactionCategory(
        merchant,
        description,
        parseFloat(amount) || 0
      );
      if (pred.confidence >= 0.7 && pred.suggestedCategory) {
        setAiSuggestedCat(pred.suggestedCategory);
        if (!categoryManuallyPicked) {
          setSelectedCategory(pred.suggestedCategory);
        }
      } else {
        setAiSuggestedCat(null);
      }
    } else {
      setAiSuggestedCat(null);
    }
  }, [merchant, description, amount, isEditing, categoryManuallyPicked]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const categoryOptions = useMemo(() => {
    const names =
      categories.length > 0
        ? categories.map((c) => c.name)
        : DEFAULT_CATEGORIES.map((c) => c.name);
    if (selectedCategory && !names.includes(selectedCategory)) {
      return [selectedCategory, ...names];
    }
    return names;
  }, [categories, selectedCategory]);

  const numericAmount = useMemo(() => {
    const parsed = parseFloat(amount);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [amount]);

  const activeCategoryBudget = useMemo(() => {
    const match = budgetAllocations.find(
      (b) => b.categoryName.toLowerCase() === selectedCategory.toLowerCase()
    );
    if (!match || match.allocatedAmount <= 0) return null;

    // When editing an existing expense in the same category, replace its prior contribution
    const priorContribution =
      isEditing &&
      editingTransaction?.type === "EXPENSE" &&
      editingTransaction?.category?.name?.toLowerCase() ===
        selectedCategory.toLowerCase()
        ? Number(editingTransaction.amount) || 0
        : 0;

    const projectedSpent =
      type === "EXPENSE"
        ? Math.max(0, match.spentAmount - priorContribution) + numericAmount
        : match.spentAmount;
    const pct = Math.round((projectedSpent / match.allocatedAmount) * 100);

    return {
      allocatedAmount: match.allocatedAmount,
      projectedSpent,
      pct,
    };
  }, [
    budgetAllocations,
    selectedCategory,
    numericAmount,
    type,
    isEditing,
    editingTransaction,
  ]);

  if (!isOpen) return null;

  const stepAmount = (delta: number) => {
    const current = parseFloat(amount);
    const base = Number.isFinite(current) && current >= 0 ? current : 0;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    setAmount(next === 0 ? "" : next.toFixed(2));
  };

  const formattedPreviewAmount = numericAmount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const paymentLabel =
    COMPACT_PAYMENT_METHODS.find((m) => m.id === paymentMethod)?.label ||
    paymentMethod;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!numericAmount || numericAmount <= 0) {
      setError("Please enter a valid amount greater than ₹0.");
      return;
    }
    if (!selectedCategory.trim()) {
      setError("Please select a category.");
      return;
    }

    setLoading(true);
    try {
      const matchedCat = categories.find(
        (c) => c.name.toLowerCase() === selectedCategory.toLowerCase()
      );

      const res = await fetch("/api/transactions", {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEditing ? { id: editingTransaction.id } : {}),
          amount: numericAmount,
          type,
          merchant: merchant.trim(),
          description: description.trim(),
          categoryId: matchedCat?.id,
          categoryName: selectedCategory,
          paymentMethod,
          date,
          notes,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        onSuccess();
      } else {
        setError(data.error || "Failed to save transaction.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const budgetBarColor =
    activeCategoryBudget && activeCategoryBudget.pct > 100
      ? "var(--status-danger)"
      : activeCategoryBudget && activeCategoryBudget.pct >= 80
      ? "var(--status-warn)"
      : "var(--cream)";

  const budgetPctTextColor =
    activeCategoryBudget && activeCategoryBudget.pct > 100
      ? "var(--status-danger)"
      : activeCategoryBudget && activeCategoryBudget.pct >= 80
      ? "var(--status-warn)"
      : "var(--accent-major)";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1521]/80 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="ns-shell w-full max-w-[780px] overflow-hidden ns-animate-in grid grid-cols-1 md:grid-cols-[1.2fr_0.95fr]"
      >
        {/* LEFT COLUMN — RECORD TRANSACTION FORM */}
        <div
          className="p-6 sm:p-7 space-y-5"
          style={{ borderRight: "1px solid var(--border-subtle)" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink">
                {isEditing ? "Edit Transaction" : "Record Transaction"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="md:hidden p-1.5 rounded-lg text-ink-subtle hover:text-accent-major transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Segmented Expense / Income Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs font-bold">
            <button
              type="button"
              onClick={() => setType("EXPENSE")}
              className={`py-2.5 rounded-lg transition-all ${
                type === "EXPENSE"
                  ? "bg-[var(--accent-major)] text-[var(--accent-major-text)] shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Expense (-)
            </button>
            <button
              type="button"
              onClick={() => setType("INCOME")}
              className={`py-2.5 rounded-lg transition-all ${
                type === "INCOME"
                  ? "bg-[var(--accent-major)] text-[var(--accent-major-text)] shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Income (+)
            </button>
          </div>

          {/* AMOUNT (₹ INR) * — Custom − / + Steppers (No Native Spin Arrows) */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-2">
              Amount (₹ INR) *
            </label>
            <div className="ns-input flex items-center justify-between px-2.5 py-2 gap-2 focus-within:border-[var(--accent-major)] focus-within:shadow-[0_0_0_3px_var(--badge-bg)]">
              <button
                type="button"
                onClick={() => stepAmount(-50)}
                aria-label="Decrease amount by ₹50"
                className="w-9 h-9 rounded-lg bg-elevated border border-[var(--border-subtle)] text-ink-muted hover:text-accent-major hover:border-[var(--accent-major)] inline-flex items-center justify-center shrink-0 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-center flex-1 min-w-0">
                <span className="text-ink-subtle font-bold text-base mr-2 select-none">
                  ₹
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  placeholder="250.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="ns-no-spin w-full max-w-[160px] bg-transparent text-center font-extrabold text-xl text-ink tabular-nums focus:outline-none placeholder:text-ink-subtle/40"
                />
              </div>

              <button
                type="button"
                onClick={() => stepAmount(50)}
                aria-label="Increase amount by ₹50"
                className="w-9 h-9 rounded-lg bg-elevated border border-[var(--border-subtle)] text-ink-muted hover:text-accent-major hover:border-[var(--accent-major)] inline-flex items-center justify-center shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CATEGORY * (Mandatory — Placed Above Merchant / Recipient) */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-2">
              Category *
            </label>
            <div className="relative">
              <select
                required
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCategoryManuallyPicked(true);
                }}
                className="ns-input ns-select w-full pl-3.5 pr-10 py-2.5 text-sm font-medium cursor-pointer"
              >
                {categoryOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-accent-major absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* MERCHANT / RECIPIENT (OPTIONAL — Placed Below Category) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major">
                Merchant / Recipient{" "}
                <span className="text-ink-subtle font-semibold">(Optional)</span>
              </label>
              {!isEditing &&
                aiSuggestedCat &&
                aiSuggestedCat.toLowerCase() !== selectedCategory.toLowerCase() && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory(aiSuggestedCat);
                      setCategoryManuallyPicked(true);
                    }}
                    className="text-[10px] font-bold text-accent-major hover:underline inline-flex items-center space-x-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Use {aiSuggestedCat}</span>
                  </button>
                )}
            </div>
            <input
              type="text"
              maxLength={120}
              placeholder="e.g. Chai Point, Swiggy, Zepto, Uber"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="ns-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* PAYMENT METHOD & DATE */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-2">
                Payment Method
              </label>
              <div className="relative">
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="ns-input ns-select w-full pl-3.5 pr-9 py-2.5 text-sm font-medium cursor-pointer"
                >
                  {COMPACT_PAYMENT_METHODS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-accent-major absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-2">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ns-input w-full px-3.5 py-2.5 text-sm font-medium tabular-nums"
              />
            </div>
          </div>

          {/* Subtle Optional Description Toggle */}
          {showNoteField ? (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Description{" "}
                <span className="text-ink-subtle font-semibold">(Optional)</span>
              </label>
              <input
                type="text"
                maxLength={300}
                placeholder="Add a brief note..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="ns-input w-full px-3.5 py-2 text-xs"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowNoteField(true)}
              className="text-[11px] font-semibold text-ink-subtle hover:text-accent-major transition-colors"
            >
              + Add optional note / description
            </button>
          )}
        </div>

        {/* RIGHT COLUMN — LIVE PASSBOOK PREVIEW (SPLIT RECEIPT) */}
        <div className="p-6 sm:p-7 flex flex-col justify-between gap-5 bg-[var(--bg-card)]/45">
          <div className="space-y-4">
            {/* Top Preview Card */}
            <div className="ns-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-accent-major">
                  Live Passbook Preview
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="hidden md:inline-flex p-1 rounded-lg text-ink-subtle hover:text-accent-major transition-colors -mr-1 -mt-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <div
                  className={`text-3xl font-extrabold tracking-tight tabular-nums ${
                    type === "INCOME" ? "text-accent-major" : "text-ink"
                  }`}
                >
                  {type === "INCOME" ? "+" : "-"}₹{formattedPreviewAmount}
                </div>
                <div className="text-sm text-ink-muted font-medium mt-1 truncate">
                  {merchant.trim() || selectedCategory || "General Entry"}
                </div>
              </div>

              <div
                className="pt-4 space-y-2.5 text-xs"
                style={{
                  borderTop: "1px dashed var(--border-subtle)",
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-subtle">Category</span>
                  <span className="font-bold text-ink text-right truncate">
                    {selectedCategory}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-subtle">Method</span>
                  <span className="font-bold text-ink">{paymentLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-subtle">Date</span>
                  <span className="font-bold text-ink tabular-nums">
                    {formatIndianDisplayDate(date)}
                  </span>
                </div>
              </div>
            </div>

            {/* Category Budget Progress Card */}
            <div className="ns-card p-4 space-y-2.5">
              {type === "INCOME" ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-muted font-medium">Monthly Inflow</span>
                    <span className="font-bold text-accent-major tabular-nums">
                      +{formatINR(numericAmount)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--bg-input)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: numericAmount > 0 ? "100%" : "0%",
                        backgroundColor: "var(--accent-major)",
                      }}
                    />
                  </div>
                </>
              ) : activeCategoryBudget ? (
                <>
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-ink-muted font-medium truncate">
                      {selectedCategory} Budget
                    </span>
                    <span
                      className="font-bold tabular-nums shrink-0"
                      style={{ color: budgetPctTextColor }}
                    >
                      {activeCategoryBudget.pct}% used
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--bg-input)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, activeCategoryBudget.pct))}%`,
                        backgroundColor: budgetBarColor,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-ink-subtle tabular-nums">
                    <span>{formatINR(activeCategoryBudget.projectedSpent)} spent</span>
                    <span>{formatINR(activeCategoryBudget.allocatedAmount)} limit</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-ink-muted font-medium truncate">
                      {selectedCategory} Budget
                    </span>
                    <span className="text-[11px] font-semibold text-ink-subtle shrink-0">
                      No limit set
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--bg-input)] overflow-hidden" />
                </>
              )}
            </div>
          </div>

          {/* Error + Actions */}
          <div className="space-y-3 pt-2">
            {error && (
              <div
                className="p-2.5 rounded-xl text-xs font-semibold flex items-start space-x-2 border"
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

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="ns-btn-secondary px-5 py-2.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || numericAmount <= 0 || !selectedCategory}
                className="ns-btn-primary px-5 py-2.5 text-xs disabled:opacity-50 inline-flex items-center space-x-1.5"
              >
                <span>
                  {loading
                    ? "Saving..."
                    : isEditing
                    ? "Save Changes"
                    : "Save Entry"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

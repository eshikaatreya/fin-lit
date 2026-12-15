"use client";

import React, { useState, useEffect } from "react";
import { X, Sparkles, Check, ArrowRight } from "lucide-react";
import { predictTransactionCategory } from "@/lib/ai/categorizer";
import { DEFAULT_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingTransaction?: any | null;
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
  const [merchant, setMerchant] = useState(editingTransaction?.merchant || "");
  const [description, setDescription] = useState(
    editingTransaction?.description || ""
  );
  const [selectedCategory, setSelectedCategory] = useState(
    editingTransaction?.category?.name || "Food & Dining"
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
  const [notes, setNotes] = useState(editingTransaction?.notes || "");
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    if (!isEditing && merchant.trim().length >= 2) {
      const pred = predictTransactionCategory(
        merchant,
        description,
        parseFloat(amount) || 0
      );
      setAiSuggestedCat(pred.suggestedCategory);
      setSelectedCategory(pred.suggestedCategory);
    }
  }, [merchant, description, amount, isEditing]);

  if (!isOpen) return null;

  const categoryOptions =
    categories.length > 0
      ? categories.map((c) => c.name)
      : DEFAULT_CATEGORIES.map((c) => c.name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !merchant) return;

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
          amount: parseFloat(amount),
          type,
          merchant,
          description,
          categoryId: matchedCat?.id,
          categoryName: selectedCategory,
          paymentMethod,
          date,
          notes,
        }),
      });

      if (res.ok) {
        onSuccess();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to save transaction.");
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
      <div className="ns-shell w-full max-w-lg p-6 ns-animate-in">
        <div
          className="flex items-center justify-between pb-4"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-bold text-ink">
              {isEditing ? "Edit Transaction" : "Record Transaction"}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-subtle hover:text-accent-major transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Transaction Type Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-semibold">
            <button
              type="button"
              onClick={() => setType("EXPENSE")}
              className={`py-2 rounded-lg transition-all ${
                type === "EXPENSE"
                  ? "bg-[var(--accent-major)] text-[var(--accent-major-text)] font-bold shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Expense (-)
            </button>
            <button
              type="button"
              onClick={() => setType("INCOME")}
              className={`py-2 rounded-lg transition-all ${
                type === "INCOME"
                  ? "bg-[var(--accent-major)] text-[var(--accent-major-text)] font-bold shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Income (+)
            </button>
          </div>

          {/* Amount (₹) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
              Amount (₹ INR) *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-ink-subtle text-base">
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                required
                placeholder="250.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="ns-input w-full pl-8 pr-4 py-2.5 font-bold text-lg tabular-nums"
              />
            </div>
          </div>

          {/* Merchant / Recipient */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
              Merchant / Recipient *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Swiggy, Zepto, Chai Point, Uber, Zara"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="ns-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* AI-Assisted Category Suggestion Pill */}
          {!isEditing && aiSuggestedCat && (
            <div className="ns-badge flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                AI suggested category:{" "}
                <strong className="underline">{aiSuggestedCat}</strong>
              </span>
              <Check className="w-3.5 h-3.5 ml-auto" />
            </div>
          )}

          {/* Category & Payment Method */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="ns-input w-full px-3 py-2 text-xs"
              >
                {categoryOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="ns-input w-full px-3 py-2 text-xs"
              >
                {PAYMENT_METHODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Description */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ns-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
                Description
              </label>
              <input
                type="text"
                placeholder="Dinner with team"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="ns-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="ns-btn-secondary px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !amount || !merchant}
              className="ns-btn-primary px-5 py-2 text-xs disabled:opacity-50 flex items-center space-x-1.5"
            >
              <span>
                {loading
                  ? "Saving..."
                  : isEditing
                  ? "Save Changes"
                  : "Save Transaction"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, AlertCircle, Sparkles } from "lucide-react";
import { formatINR } from "@/lib/constants";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  recommendation: {
    fromCategoryId: string;
    fromCategoryName: string;
    toCategoryId: string;
    toCategoryName: string;
    recommendedAmount: number;
    reason: string;
    impactAnalysis: string;
    recommendationId?: string;
  };
}

export default function ReallocationModal({ isOpen, onClose, onSuccess, recommendation }: Props) {
  const [loading, setLoading] = useState(false);

  if (!isOpen || !recommendation) return null;

  const handleApprove = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/budgets/reallocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromCategoryId: recommendation.fromCategoryId,
          toCategoryId: recommendation.toCategoryId,
          amount: recommendation.recommendedAmount,
          reason: recommendation.reason,
          recommendationId: recommendation.recommendationId,
        }),
      });

      if (res.ok) {
        onSuccess();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to execute reallocation.");
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
      <div className="ns-shell w-full max-w-md p-6 ns-animate-in">
        <div
          className="flex items-center space-x-2.5 pb-3.5"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="w-9 h-9 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-ink">
              AI Budget Reallocation Proposal
            </h3>
            <p className="text-[11px] text-ink-subtle">Requires explicit user confirmation</p>
          </div>
        </div>

        {/* Transfer Visual Card */}
        <div className="ns-card mt-4 p-4 flex items-center justify-between">
          <div className="text-left">
            <span className="text-[10px] font-bold text-accent-major uppercase tracking-wider">
              From Surplus
            </span>
            <div className="font-bold text-sm text-ink mt-0.5">
              {recommendation.fromCategoryName}
            </div>
            <span className="text-[11px] text-accent-major font-semibold">
              Healthy Margin
            </span>
          </div>

          <div className="flex flex-col items-center px-2">
            <span className="text-xs font-extrabold text-accent-major mb-1 tabular-nums">
              {formatINR(recommendation.recommendedAmount)}
            </span>
            <div className="w-8 h-8 rounded-full bg-[var(--accent-major)] text-[var(--accent-major-text)] flex items-center justify-center">
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] font-bold text-accent-major uppercase tracking-wider">
              To Deficit
            </span>
            <div className="font-bold text-sm text-ink mt-0.5">
              {recommendation.toCategoryName}
            </div>
            <span
              className="text-[11px] font-semibold"
              style={{ color: "var(--status-danger)" }}
            >
              High Velocity
            </span>
          </div>
        </div>

        {/* Rationale & Impact */}
        <div className="mt-4 space-y-3 text-xs">
          <div className="ns-card p-3.5 text-ink-muted leading-relaxed">
            <strong className="block text-ink mb-1">Why this is recommended:</strong>
            {recommendation.reason}
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-ink leading-relaxed">
            <strong className="block text-accent-major mb-1">Impact Analysis:</strong>
            {recommendation.impactAnalysis}
          </div>

          <div className="flex items-start space-x-2 text-[11px] text-ink-subtle">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-accent-major" />
            <span>
              This moves allocated budget limits only; no bank balances or actual transactions are affected.
            </span>
          </div>
        </div>

        {/* Approval buttons */}
        <div className="mt-6 flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="ns-btn-secondary px-4 py-2 text-xs"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={handleApprove}
            disabled={loading}
            className="ns-btn-primary px-5 py-2 text-xs disabled:opacity-50 flex items-center space-x-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{loading ? "Reallocating..." : "Approve Reallocation"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

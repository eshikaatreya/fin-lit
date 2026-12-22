"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { formatINR } from "@/lib/constants";
import AddTransactionModal from "@/components/common/AddTransactionModal";
import ReallocationModal from "@/components/common/ReallocationModal";
import { useOpeningAnimation } from "@/lib/use-opening-animation";
import { useMotionShell } from "@/components/providers/MotionShellProvider";

export default function DashboardView() {
  const { navigateWithCurtain } = useMotionShell();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeReallocation, setActiveReallocation] = useState<any>(null);
  const playOpening = useOpeningAnimation("finlit_open_dashboard", 2200, !loading);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/dashboard");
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

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-[18px] bg-elevated border border-[var(--border-subtle)]" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-[14px] bg-elevated border border-[var(--border-subtle)]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-80 rounded-[18px] bg-elevated border border-[var(--border-subtle)] lg:col-span-2" />
          <div className="h-80 rounded-[18px] bg-elevated border border-[var(--border-subtle)]" />
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  const user = data?.user;
  const recommendations = data?.pendingRecommendations || [];
  const insights = data?.insights || [];
  const categoryBreakdown = data?.categoryBreakdown || [];
  const dailySpending = data?.dailySpendingChart || [];
  const recentTransactions = data?.recentTransactions || [];

  const handleLinkClick = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigateWithCurtain(href);
  };

  return (
    <div className="space-y-6">
      {/* Northstar Workspace Shell Hero & Health Score */}
      <section className={`ns-shell p-6 sm:p-7 ${playOpening ? "ns-open-frame" : "ns-animate-in"}`}>
        <div
          className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-5"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className={playOpening ? "ns-open-hero" : ""}>
            <div className={`ns-badge inline-flex items-center space-x-1.5 px-3 py-1 text-[11px] uppercase tracking-wider mb-3 ${playOpening ? "ns-open-beacon" : ""}`}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Fin-Lit Financial Intelligence Command Centre</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              Clarity for your money,{" "}
              <span className="text-accent-major">{user?.fullName}</span>.
            </h1>
            <p className="text-sm text-ink-muted mt-1.5 max-w-xl">
              You are {summary?.daysPassed} days into{" "}
              {new Date().toLocaleString("en-US", { month: "long" })}. Your planned safe spending limit is{" "}
              <strong className="text-accent-major font-bold tabular-nums">
                {formatINR(
                  Math.floor(
                    summary?.totalRemainingBudget / Math.max(1, summary?.daysRemaining)
                  )
                )}
                /day
              </strong>
              .
            </p>
          </div>

          {/* Health Score Pill Card */}
          <div
            className={`ns-card px-5 py-3.5 flex items-center space-x-4 shrink-0 ${playOpening ? "ns-open-card" : ""}`}
            style={playOpening ? { animationDelay: "300ms" } : undefined}
          >
            <div className="text-right">
              <div className="text-[10px] text-accent-major font-bold uppercase tracking-widest">
                Financial Health
              </div>
              <div className="text-sm font-bold text-ink mt-0.5">
                {summary?.healthScore >= 80
                  ? "Tier-1 Excellent"
                  : summary?.healthScore >= 60
                  ? "Healthy Pace"
                  : "Needs Review"}
              </div>
            </div>
            <div className={`ns-pill w-12 h-12 flex items-center justify-center font-extrabold text-xl font-mono tabular-nums ${playOpening ? "ns-open-beacon" : ""}`}>
              {summary?.healthScore || 78}
            </div>
          </div>
        </div>

        {/* Primary 4 Financial Metric Cards inside Workspace Shell */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {/* Total Monthly Inflow */}
          <div
            className={`ns-card ns-card-hover p-5 ${playOpening ? "ns-open-card" : "ns-animate-in ns-delay-1"}`}
            style={playOpening ? { animationDelay: "380ms" } : undefined}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-accent-major">
                Monthly Inflow
              </span>
              <div className="w-8 h-8 rounded-lg bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div
              className={playOpening ? "ns-open-card-inner" : ""}
              style={playOpening ? { animationDelay: "490ms" } : undefined}
            >
              <div className="text-2xl font-extrabold text-ink mt-3 tabular-nums">
                {formatINR(summary?.totalIncome)}
              </div>
              <div className="text-xs text-ink-subtle mt-1">
                Take-home salary &amp; allowance
              </div>
            </div>
          </div>

          {/* Total Expenditure */}
          <div
            className={`ns-card ns-card-hover p-5 ${playOpening ? "ns-open-card" : "ns-animate-in ns-delay-2"}`}
            style={playOpening ? { animationDelay: "470ms" } : undefined}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-accent-major">
                Total Expenditure
              </span>
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }}
              >
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <div
              className={playOpening ? "ns-open-card-inner" : ""}
              style={playOpening ? { animationDelay: "580ms" } : undefined}
            >
              <div className="text-2xl font-extrabold text-ink mt-3 tabular-nums">
                {formatINR(summary?.totalExpenditure)}
              </div>
              <div className="text-xs text-ink-subtle mt-1">
                {summary?.budgetUtilizationPercentage}% of allocated budget
              </div>
            </div>
          </div>

          {/* Remaining Discretionary Budget */}
          <div
            className={`ns-card ns-card-hover p-5 ${playOpening ? "ns-open-card" : "ns-animate-in ns-delay-3"}`}
            style={playOpening ? { animationDelay: "560ms" } : undefined}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-accent-major">
                Remaining Budget
              </span>
              <div className="w-8 h-8 rounded-lg bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div
              className={playOpening ? "ns-open-card-inner" : ""}
              style={playOpening ? { animationDelay: "670ms" } : undefined}
            >
              <div className="text-2xl font-extrabold text-accent-major mt-3 tabular-nums">
                {formatINR(summary?.totalRemainingBudget)}
              </div>
              <div className="text-xs text-ink-subtle mt-1">
                {summary?.daysRemaining} days remaining in month
              </div>
            </div>
          </div>

          {/* Actual Net Savings */}
          <div
            className={`ns-card ns-card-hover p-5 ${playOpening ? "ns-open-card" : "ns-animate-in ns-delay-4"}`}
            style={playOpening ? { animationDelay: "650ms" } : undefined}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-accent-major">
                Actual Net Savings
              </span>
              <div className="w-8 h-8 rounded-lg bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center">
                <PiggyBank className="w-4 h-4" />
              </div>
            </div>
            <div
              className={playOpening ? "ns-open-card-inner" : ""}
              style={playOpening ? { animationDelay: "760ms" } : undefined}
            >
              <div className="text-2xl font-extrabold text-ink mt-3 tabular-nums">
                {formatINR(summary?.monthlyActualSavings)}
              </div>
              <div className="text-xs text-ink-subtle mt-1 flex items-center space-x-1">
                <span className="text-accent-major font-bold tabular-nums">
                  {summary?.savingsRatePercentage}%
                </span>
                <span>savings rate</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Inverted Contrast Feature Band — Pending AI Reallocation Alert */}
      {recommendations.length > 0 && (
        <section className={`ns-band p-5 sm:p-6 shadow-shell flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${playOpening ? "ns-open-band" : "ns-animate-in ns-delay-2"}`}>
          <div className="flex items-start space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-minor)] text-[var(--cream)] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm">
                  {recommendations[0].title}
                </span>
                <span className="text-[10px] uppercase font-extrabold tracking-wider px-2.5 py-0.5 rounded-full border border-current opacity-85">
                  AI Action Recommended
                </span>
              </div>
              <p className="text-xs mt-1 max-w-2xl leading-relaxed opacity-85">
                {recommendations[0].description}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              const payload = JSON.parse(recommendations[0].actionPayload);
              setActiveReallocation({
                fromCategoryId: payload.fromCategoryId || "Entertainment",
                fromCategoryName: payload.fromCategory || "Entertainment",
                toCategoryId: payload.toCategoryId || "Food & Dining",
                toCategoryName: payload.toCategory || "Food & Dining",
                recommendedAmount: payload.amount || 1500,
                reason: recommendations[0].description,
                impactAnalysis:
                  "Safely balances your dining allocation without exceeding your monthly budget.",
                recommendationId: recommendations[0].id,
              });
            }}
            className="ns-btn-primary px-4 py-2.5 text-xs shrink-0 flex items-center space-x-2"
          >
            <span>Review &amp; Approve</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Main Content Grid: Daily Spending Velocity + Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Spending Trend Chart */}
        <div
          className={`ns-shell p-6 lg:col-span-2 ${playOpening ? "ns-open-panel" : "ns-animate-in ns-delay-2"}`}
          style={playOpening ? { animationDelay: "860ms" } : undefined}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Daily Spending Velocity
              </h2>
              <p className="text-xs text-ink-subtle">
                Daily expenditure across Day 1 to Day {summary?.daysPassed} vs safe benchmark
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase tracking-wider text-accent-major font-bold">
                Average Velocity
              </span>
              <div className="text-sm font-extrabold text-ink tabular-nums">
                {formatINR(summary?.spendingVelocity)} / day
              </div>
            </div>
          </div>

          {/* Animated Northstar Bar Chart */}
          <div
            className="h-56 w-full flex items-end space-x-2 pt-6 pb-2 px-2"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            {dailySpending.map((item: any, index: number) => {
              const maxVal = Math.max(
                ...dailySpending.map((d: any) => d.amount),
                item.safeBudget * 1.5,
                1000
              );
              const heightPct = Math.min(100, Math.max(8, (item.amount / maxVal) * 100));
              const isOverSafe = item.amount > item.safeBudget;

              return (
                <div
                  key={item.dayNum}
                  className="flex-1 flex flex-col items-center h-full justify-end group relative"
                >
                  <div className="ns-pill absolute -top-9 opacity-0 group-hover:opacity-100 text-[10px] px-2.5 py-1 pointer-events-none transition-opacity whitespace-nowrap z-20 shadow-lg">
                    Day {item.dayNum}: {formatINR(item.amount)}
                  </div>
                  <div
                    style={{
                      height: `${heightPct}%`,
                      animationDelay: `${(playOpening ? 1020 : 0) + index * 35}ms`,
                      backgroundColor: isOverSafe
                        ? "var(--status-warn)"
                        : "var(--accent-major)",
                    }}
                    className="ns-bar-animate w-full rounded-t-md transition-opacity group-hover:opacity-85"
                  />
                  <span className="text-[10px] text-ink-subtle mt-2 font-mono">
                    {item.dayNum}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle mt-3 pt-1">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ backgroundColor: "var(--accent-major)" }}
                />
                <span>Within Safe Pace</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ backgroundColor: "var(--status-warn)" }}
                />
                <span>Elevated Spend</span>
              </div>
            </div>
            <span className="tabular-nums font-medium">
              Benchmark: {formatINR(summary?.totalAllocatedBudget / summary?.totalDaysInMonth)}/day
            </span>
          </div>
        </div>

        {/* Category Breakdown */}
        <div
          className={`ns-shell p-6 flex flex-col ${playOpening ? "ns-open-panel" : "ns-animate-in ns-delay-3"}`}
          style={playOpening ? { animationDelay: "960ms" } : undefined}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">Category Distribution</h2>
            <Link
              href="/budgets"
              onClick={(e) => handleLinkClick(e, "/budgets")}
              className="ns-nav-link text-xs font-bold text-accent-major hover:underline"
            >
              Manage &rarr;
            </Link>
          </div>

          <div className="space-y-3.5 flex-1">
            {categoryBreakdown.slice(0, 6).map((cat: any) => {
              const pct = Math.min(100, (cat.value / (cat.allocated || 1)) * 100);
              const barColor =
                cat.value > cat.allocated
                  ? "var(--status-danger)"
                  : pct > 80
                  ? "var(--status-warn)"
                  : "var(--accent-major)";

              return (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">{cat.name}</span>
                    <div className="text-right tabular-nums">
                      <span className="font-bold text-ink">{formatINR(cat.value)}</span>
                      <span className="text-[11px] text-ink-subtle ml-1">
                        ({cat.percentage}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden">
                    <div
                      style={{ width: `${pct}%`, backgroundColor: barColor }}
                      className="h-full rounded-full transition-all duration-500"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className="mt-4 pt-3 flex items-center justify-between text-xs text-ink-subtle"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <span>Discretionary Utilized</span>
            <span className="font-extrabold text-accent-major tabular-nums">
              {summary?.budgetUtilizationPercentage}%
            </span>
          </div>
        </div>
      </div>

      {/* Proactive AI Insights & Recent Transactions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Proactive Financial Insights List */}
        <div
          className={`ns-shell p-6 ${playOpening ? "ns-open-panel" : "ns-animate-in ns-delay-3"}`}
          style={playOpening ? { animationDelay: "1060ms" } : undefined}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-accent-major" />
              <h2 className="text-base font-bold text-ink">Fin-Lit AI Insights</h2>
            </div>
            <Link
              href="/ai-assistant"
              onClick={(e) => handleLinkClick(e, "/ai-assistant")}
              className="ns-nav-link text-xs font-bold text-accent-major hover:underline"
            >
              Ask AI &rarr;
            </Link>
          </div>

          <div className="space-y-3">
            {insights.slice(0, 3).map((insight: any, idx: number) => (
              <div key={idx} className="ns-card ns-card-hover p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">{insight.title}</span>
                  <span className="ns-badge text-[9px] uppercase tracking-wider px-2 py-0.5 shrink-0">
                    {insight.category}
                  </span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  {insight.summary}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions List */}
        <div
          className={`ns-shell p-6 lg:col-span-2 ${playOpening ? "ns-open-panel" : "ns-animate-in ns-delay-4"}`}
          style={playOpening ? { animationDelay: "1140ms" } : undefined}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-ink">Recent Transactions</h2>
              <p className="text-xs text-ink-subtle">
                Unified passbook feed across connected UPI sources
              </p>
            </div>
            <Link
              href="/transactions"
              onClick={(e) => handleLinkClick(e, "/transactions")}
              className="ns-nav-link text-xs font-bold text-accent-major hover:underline"
            >
              View All &rarr;
            </Link>
          </div>

          <div className="space-y-2">
            {recentTransactions.map((tx: any) => (
              <div
                key={tx.id}
                className="ns-card ns-card-hover px-4 py-3 flex items-center justify-between text-xs"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center font-bold text-sm shrink-0">
                    {tx.type === "INCOME" ? (
                      <ArrowDownRight className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="font-bold text-ink text-sm">
                      {tx.merchant || tx.category?.name || "General Entry"}
                    </div>
                    <div className="text-[11px] text-ink-subtle flex items-center space-x-2">
                      <span>{tx.category?.name || "General"}</span>
                      <span>&bull;</span>
                      <span>
                        {new Date(tx.date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <span>&bull;</span>
                      <span className="font-mono text-[10px]">{tx.paymentMethod}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right tabular-nums">
                  <div
                    className={`font-extrabold text-sm ${
                      tx.type === "INCOME" ? "text-accent-major" : "text-ink"
                    }`}
                  >
                    {tx.type === "INCOME" ? "+" : "-"}
                    {formatINR(tx.amount)}
                  </div>
                  <span className="text-[10px] text-accent-major font-semibold">
                    ✓ Verified
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reallocation Modal */}
      {activeReallocation && (
        <ReallocationModal
          isOpen={!!activeReallocation}
          onClose={() => setActiveReallocation(null)}
          onSuccess={() => {
            setActiveReallocation(null);
            fetchDashboardData();
          }}
          recommendation={activeReallocation}
        />
      )}

      {/* Add Transaction Modal */}
      {isAddModalOpen && (
        <AddTransactionModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={() => {
            setIsAddModalOpen(false);
            fetchDashboardData();
          }}
        />
      )}
    </div>
  );
}

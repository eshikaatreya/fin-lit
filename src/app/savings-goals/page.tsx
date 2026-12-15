"use client";

import React, { useState, useEffect } from "react";
import { Plus, CheckCircle2, Edit2, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/constants";

export default function SavingsGoalsPage() {
  const [goals, setGoals] = useState<any[]>([]);
  const [totalTarget, setTotalTarget] = useState(0);
  const [totalSaved, setTotalSaved] = useState(0);
  const [overallProgress, setOverallProgress] = useState(0);
  const [loading, setLoading] = useState(true);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [addFundsGoal, setAddFundsGoal] = useState<any>(null);
  const [addFundsAmount, setAddFundsAmount] = useState("");

  const [goalName, setGoalName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [savedAmount, setSavedAmount] = useState("");
  const [category, setCategory] = useState("EMERGENCY");
  const [deadline, setDeadline] = useState("");

  useEffect(() => {
    fetchGoals();
  }, []);

  const fetchGoals = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/savings-goals");
      if (res.ok) {
        const json = await res.json();
        setGoals(json.goals || []);
        setTotalTarget(json.totalTarget || 0);
        setTotalSaved(json.totalSaved || 0);
        setOverallProgress(json.overallProgress || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openNewGoalModal = () => {
    setEditingGoalId(null);
    setGoalName("");
    setTargetAmount("");
    setSavedAmount("0");
    setCategory("EMERGENCY");
    setDeadline("");
    setIsAddModalOpen(true);
  };

  const openEditGoalModal = (goal: any) => {
    setEditingGoalId(goal.id);
    setGoalName(goal.name);
    setTargetAmount(String(goal.targetAmount));
    setSavedAmount(String(goal.currentAmount));
    setCategory(goal.category || "OTHER");
    setDeadline(goal.deadline ? new Date(goal.deadline).toISOString().slice(0, 10) : "");
    setIsAddModalOpen(true);
  };

  const handleDeleteGoal = async (id: string, name: string) => {
    if (!confirm(`Delete savings goal "${name}"?`)) return;
    try {
      const res = await fetch(`/api/savings-goals?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchGoals();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName || !targetAmount) return;

    try {
      const res = await fetch("/api/savings-goals", {
        method: editingGoalId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingGoalId ? { id: editingGoalId } : {}),
          name: goalName,
          targetAmount: parseFloat(targetAmount),
          ...(editingGoalId ? { currentAmount: parseFloat(savedAmount) || 0 } : {}),
          category,
          deadline: deadline || null,
        }),
      });

      if (res.ok) {
        setIsAddModalOpen(false);
        setEditingGoalId(null);
        setGoalName("");
        setTargetAmount("");
        fetchGoals();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddFunds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFundsGoal || !addFundsAmount) return;

    try {
      const res = await fetch("/api/savings-goals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: addFundsGoal.id,
          addAmount: parseFloat(addFundsAmount),
        }),
      });

      if (res.ok) {
        setAddFundsGoal(null);
        setAddFundsAmount("");
        fetchGoals();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ns-animate-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Savings Goals &amp; <span className="text-accent-major">Milestones</span>
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Build disciplined wealth for emergencies, travel, gadgets, and personal milestones.
          </p>
        </div>

        <button
          onClick={openNewGoalModal}
          className="ns-btn-primary px-4 py-2 text-xs flex items-center space-x-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Savings Goal</span>
        </button>
      </div>

      {/* Inverted Contrast Band — Aggregate Progress Overview */}
      <div className="ns-band p-6 sm:p-7 shadow-shell space-y-4 ns-animate-in ns-delay-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] uppercase font-extrabold tracking-widest opacity-80">
              Cumulative Wealth Progress
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold mt-1 tabular-nums">
              {formatINR(totalSaved)}{" "}
              <span className="text-base font-normal opacity-75">
                / {formatINR(totalTarget)} Target
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-3xl font-black font-mono tabular-nums">
              {overallProgress}%
            </span>
            <span className="text-xs block opacity-75">Overall Target Achieved</span>
          </div>
        </div>

        <div className="w-full h-3 rounded-full bg-current/15 overflow-hidden p-0.5">
          <div
            style={{
              width: `${Math.min(100, overallProgress)}%`,
              backgroundColor: "var(--accent-minor)",
            }}
            className="h-full rounded-full transition-all duration-500"
          />
        </div>
      </div>

      {/* Goals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 ns-animate-in ns-delay-2">
        {loading ? (
          <div className="col-span-full py-12 text-center text-ink-subtle animate-pulse">
            Loading savings goals...
          </div>
        ) : goals.length === 0 ? (
          <div className="col-span-full py-12 text-center text-ink-subtle">
            No savings goals established yet. Click &ldquo;New Savings Goal&rdquo; to start!
          </div>
        ) : (
          goals.map((goal) => {
            const progress =
              goal.targetAmount > 0
                ? Math.round((goal.currentAmount / goal.targetAmount) * 100)
                : 0;
            const isDone = goal.status === "COMPLETED" || progress >= 100;

            return (
              <div
                key={goal.id}
                className="ns-card ns-card-hover p-5 space-y-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-base text-ink">{goal.name}</h3>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-accent-major mt-0.5 block">
                        {goal.category}
                      </span>
                    </div>
                    {isDone ? (
                      <span className="ns-pill text-[10px] uppercase px-2.5 py-0.5 flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Achieved</span>
                      </span>
                    ) : (
                      <span className="ns-badge text-[10px] uppercase px-2.5 py-0.5 tabular-nums">
                        {progress}% Saved
                      </span>
                    )}
                  </div>

                  {/* Amounts */}
                  <div className="mt-4 flex items-baseline justify-between tabular-nums">
                    <div>
                      <span className="text-[10px] text-ink-subtle block font-semibold uppercase tracking-wider">
                        Saved So Far
                      </span>
                      <span className="text-xl font-extrabold text-ink">
                        {formatINR(goal.currentAmount)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-ink-subtle block font-semibold uppercase tracking-wider">
                        Target
                      </span>
                      <span className="text-sm font-bold text-ink-muted">
                        {formatINR(goal.targetAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3 w-full h-2 rounded-full bg-elevated border border-[var(--border-subtle)] overflow-hidden">
                    <div
                      style={{
                        width: `${Math.min(100, progress)}%`,
                        backgroundColor: "var(--accent-major)",
                      }}
                      className="h-full rounded-full transition-all duration-500"
                    />
                  </div>
                </div>

                {/* Card footer action */}
                <div
                  className="pt-3 flex items-center justify-between text-xs"
                  style={{ borderTop: "1px solid var(--border-subtle)" }}
                >
                  <span className="text-ink-subtle text-[11px] tabular-nums">
                    {formatINR(Math.max(0, goal.targetAmount - goal.currentAmount))} to go
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => openEditGoalModal(goal)}
                      className="p-1.5 rounded-lg text-ink-subtle hover:text-accent-major transition-colors"
                      title="Edit goal"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteGoal(goal.id, goal.name)}
                      className="p-1.5 rounded-lg text-ink-subtle hover:text-[var(--status-danger)] transition-colors"
                      title="Delete goal"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setAddFundsGoal(goal);
                        setAddFundsAmount("");
                      }}
                      className="ns-btn-secondary px-3 py-1.5 text-xs"
                    >
                      + Add Funds
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Funds Modal */}
      {addFundsGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-sm p-6 ns-animate-in">
            <h3 className="text-base font-bold text-ink mb-1">
              Add Funds to &ldquo;{addFundsGoal.name}&rdquo;
            </h3>
            <p className="text-xs text-ink-subtle mb-4">
              Allocate money towards this milestone.
            </p>

            <form onSubmit={handleAddFunds} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-accent-major mb-1.5">
                  Amount to Add (₹ INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-ink-subtle">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="100"
                    required
                    placeholder="2000"
                    value={addFundsAmount}
                    onChange={(e) => setAddFundsAmount(e.target.value)}
                    className="ns-input w-full pl-8 pr-4 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddFundsGoal(null)}
                  className="ns-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="ns-btn-primary px-5 py-2 text-xs">
                  Deposit to Goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New Goal Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-sm p-6 ns-animate-in">
            <h3 className="text-base font-bold text-ink mb-3">
              {editingGoalId ? "Edit Savings Goal" : "Create Savings Goal"}
            </h3>

            <form onSubmit={handleCreateGoal} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Goal Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Emergency Fund, Goa Trip, MacBook"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  className="ns-input w-full px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Target Amount (₹ INR) *
                </label>
                <input
                  type="number"
                  step="500"
                  required
                  placeholder="50000"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="ns-input w-full px-3 py-2 font-bold tabular-nums"
                />
              </div>

              {editingGoalId && (
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Amount Saved So Far (₹ INR)
                  </label>
                  <input
                    type="number"
                    step="100"
                    value={savedAmount}
                    onChange={(e) => setSavedAmount(e.target.value)}
                    className="ns-input w-full px-3 py-2 font-bold tabular-nums"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="ns-input w-full px-3 py-2"
                >
                  <option value="EMERGENCY">Emergency Fund</option>
                  <option value="TRAVEL">Travel &amp; Vacations</option>
                  <option value="GADGETS">Gadgets &amp; Tech</option>
                  <option value="EDUCATION">Education &amp; Career</option>
                  <option value="INVESTMENTS">Investments</option>
                  <option value="OTHER">Other Personal Goal</option>
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Target Deadline (Optional)
                </label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="ns-input w-full px-3 py-2"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="ns-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="ns-btn-primary px-5 py-2 text-xs">
                  {editingGoalId ? "Save Changes" : "Create Goal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

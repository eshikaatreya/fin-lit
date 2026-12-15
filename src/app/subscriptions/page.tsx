"use client";

import React, { useState, useEffect } from "react";
import {
  Plus,
  Sparkles,
  PauseCircle,
  PlayCircle,
  Edit2,
  Trash2,
} from "lucide-react";
import { formatINR } from "@/lib/constants";

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [totalMonthly, setTotalMonthly] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [billingCycle, setBillingCycle] = useState("MONTHLY");
  const [nextBillingDate, setNextBillingDate] = useState(
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [paymentMethod, setPaymentMethod] = useState("UPI");

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/subscriptions");
      if (res.ok) {
        const json = await res.json();
        setSubscriptions(json.subscriptions || []);
        setTotalMonthly(json.totalMonthly || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "ACTIVE" ? "PAUSED" : "ACTIVE";
    try {
      const res = await fetch("/api/subscriptions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: newStatus }),
      });
      if (res.ok) {
        fetchSubscriptions();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const openNewSubModal = () => {
    setEditingSubId(null);
    setName("");
    setAmount("");
    setBillingCycle("MONTHLY");
    setNextBillingDate(
      new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    );
    setPaymentMethod("UPI");
    setIsAddModalOpen(true);
  };

  const openEditSubModal = (sub: any) => {
    setEditingSubId(sub.id);
    setName(sub.name);
    setAmount(String(sub.amount));
    setBillingCycle(sub.billingCycle || "MONTHLY");
    setNextBillingDate(new Date(sub.nextBillingDate).toISOString().slice(0, 10));
    setPaymentMethod(sub.paymentMethod || "UPI");
    setIsAddModalOpen(true);
  };

  const handleDeleteSubscription = async (id: string, subName: string) => {
    if (!confirm(`Delete subscription "${subName}"?`)) return;
    try {
      const res = await fetch(`/api/subscriptions?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchSubscriptions();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount) return;

    try {
      const res = await fetch("/api/subscriptions", {
        method: editingSubId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingSubId ? { id: editingSubId } : {}),
          name,
          amount: parseFloat(amount),
          billingCycle,
          nextBillingDate,
          paymentMethod,
        }),
      });

      if (res.ok) {
        setIsAddModalOpen(false);
        setEditingSubId(null);
        setName("");
        setAmount("");
        fetchSubscriptions();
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
            Subscription <span className="text-accent-major">Management</span>
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Track recurring memberships, auto-debits, renewal countdowns, and potential savings.
          </p>
        </div>

        <button
          onClick={openNewSubModal}
          className="ns-btn-primary px-4 py-2 text-xs flex items-center space-x-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Subscription</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="ns-shell p-5 ns-animate-in ns-delay-1">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="ns-card ns-card-hover p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent-major">
              Monthly Subscriptions Burn
            </span>
            <div className="text-2xl font-extrabold text-ink mt-2 tabular-nums">
              {formatINR(totalMonthly)} / mo
            </div>
            <span className="text-[11px] text-ink-subtle mt-1 block tabular-nums">
              Annual commitment: {formatINR(totalMonthly * 12)}
            </span>
          </div>

          <div className="ns-card ns-card-hover p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent-major">
              Active Services
            </span>
            <div className="text-2xl font-extrabold text-accent-major mt-2 tabular-nums">
              {subscriptions.filter((s) => s.status === "ACTIVE").length} Active
            </div>
            <span className="text-[11px] text-ink-subtle mt-1 block">
              {subscriptions.filter((s) => s.status === "PAUSED").length} Paused
            </span>
          </div>

          <div className="ns-band p-5 flex flex-col justify-between">
            <div className="flex items-center space-x-2 text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>AI Subscription Insight</span>
            </div>
            <p className="text-xs mt-2 leading-relaxed opacity-90">
              Switching monthly streaming plans to an annual or family bundle could save up to{" "}
              <strong className="underline tabular-nums">
                {formatINR(Math.round(totalMonthly * 0.25))}/mo
              </strong>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Subscriptions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 ns-animate-in ns-delay-2">
        {loading ? (
          <div className="col-span-full py-12 text-center text-ink-subtle animate-pulse">
            Loading subscriptions...
          </div>
        ) : subscriptions.length === 0 ? (
          <div className="col-span-full py-12 text-center text-ink-subtle">
            No subscriptions tracked yet.
          </div>
        ) : (
          subscriptions.map((sub) => {
            const nextDate = new Date(sub.nextBillingDate);
            const daysLeft = Math.ceil(
              (nextDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
            );
            const isActive = sub.status === "ACTIVE";

            return (
              <div key={sub.id} className="ns-card ns-card-hover p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-base text-ink">{sub.name}</h3>
                    <div className="text-xs font-extrabold text-accent-major mt-0.5 tabular-nums">
                      {formatINR(sub.amount)} / {sub.billingCycle.toLowerCase()}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full ${
                      isActive ? "ns-badge" : ""
                    }`}
                    style={
                      !isActive
                        ? {
                            backgroundColor: "var(--status-warn-bg)",
                            color: "var(--status-warn)",
                          }
                        : undefined
                    }
                  >
                    {sub.status}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-elevated border border-[var(--border-subtle)] text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-subtle">Next Renewal</span>
                    <span className="font-mono font-semibold text-ink">
                      {nextDate.toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-subtle">Renewal In</span>
                    <span
                      className="font-bold"
                      style={{
                        color:
                          daysLeft <= 5
                            ? "var(--status-warn)"
                            : "var(--text-primary)",
                      }}
                    >
                      {daysLeft > 0 ? `${daysLeft} days` : "Renews today"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-subtle">Payment Mode</span>
                    <span className="font-mono text-ink-muted">{sub.paymentMethod}</span>
                  </div>
                </div>

                <div className="pt-1 flex items-center justify-between">
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => openEditSubModal(sub)}
                      className="p-1.5 rounded-lg text-ink-subtle hover:text-accent-major transition-colors"
                      title="Edit subscription"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteSubscription(sub.id, sub.name)}
                      className="p-1.5 rounded-lg text-ink-subtle hover:text-[var(--status-danger)] transition-colors"
                      title="Delete subscription"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    onClick={() => handleToggleStatus(sub.id, sub.status)}
                    className="text-xs font-semibold text-ink-muted hover:text-accent-major flex items-center space-x-1.5 transition-colors"
                  >
                    {isActive ? (
                      <>
                        <PauseCircle
                          className="w-3.5 h-3.5"
                          style={{ color: "var(--status-warn)" }}
                        />
                        <span>Pause Tracking</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5 text-accent-major" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Subscription Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-sm p-6 ns-animate-in">
            <h3 className="text-base font-bold text-ink mb-3">
              {editingSubId ? "Edit Subscription" : "Add New Subscription"}
            </h3>

            <form onSubmit={handleAddSubscription} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Service Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Netflix, Spotify, Gym, Prime"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="ns-input w-full px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Amount (₹ INR) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="649.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="ns-input w-full px-3 py-2 font-bold tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Billing Cycle
                  </label>
                  <select
                    value={billingCycle}
                    onChange={(e) => setBillingCycle(e.target.value)}
                    className="ns-input w-full px-3 py-2"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="ANNUAL">Annual</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="ns-input w-full px-3 py-2"
                  >
                    <option value="UPI">UPI AutoPay</option>
                    <option value="CREDIT_CARD">Credit Card</option>
                    <option value="DEBIT_CARD">Debit Card</option>
                    <option value="NET_BANKING">Net Banking</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-accent-major mb-1">
                  Next Renewal Date
                </label>
                <input
                  type="date"
                  value={nextBillingDate}
                  onChange={(e) => setNextBillingDate(e.target.value)}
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
                  Save Subscription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  Upload,
  Plus,
  Trash2,
  Edit2,
  FileText,
  Zap,
  ChevronDown,
} from "lucide-react";
import { formatINR, DEFAULT_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import AddTransactionModal from "@/components/common/AddTransactionModal";

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedMethod, setSelectedMethod] = useState("ALL");
  const [selectedType, setSelectedType] = useState("ALL");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<any>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [csvInput, setCsvInput] = useState("");
  const [importResult, setImportResult] = useState<any>(null);
  const [simulating, setSimulating] = useState(false);

  const showSimulateButton =
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_ENABLE_DEMO_TOOLS === "true";

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchTransactions(controller.signal);
    }, search ? 250 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, selectedCategory, selectedMethod, selectedType]);

  const fetchTransactions = async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (selectedCategory !== "ALL") params.set("category", selectedCategory);
      if (selectedMethod !== "ALL") params.set("paymentMethod", selectedMethod);
      if (selectedType !== "ALL") params.set("type", selectedType);

      const res = await fetch(`/api/transactions?${params.toString()}`, { signal });
      if (res.ok) {
        const json = await res.json();
        setTransactions(json.transactions || []);
        setTotalCount(json.totalCount || 0);
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        console.error(e);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateUPI = async () => {
    setSimulating(true);
    try {
      const res = await fetch("/api/transactions/simulate", { method: "POST" });
      if (res.ok) {
        fetchTransactions();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSimulating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !confirm(
        "Are you sure you want to delete this transaction? This will readjust your budget spent amount."
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/transactions?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchTransactions();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleImportCSV = async () => {
    if (!csvInput.trim()) return;
    try {
      const res = await fetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvContent: csvInput }),
      });
      const data = await res.json();
      setImportResult(data);
      if (data.success) {
        fetchTransactions();
      }
    } catch (e: any) {
      setImportResult({ error: e.message });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ns-animate-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Unified Digital <span className="text-accent-major">Passbook</span>
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Consolidated transaction feed across Google Pay, PhonePe, Paytm, BHIM and connected bank accounts.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {showSimulateButton && (
            <button
              onClick={handleSimulateUPI}
              disabled={simulating}
              className="ns-btn-secondary px-3.5 py-2 text-xs flex items-center space-x-1.5"
              title="Simulate incoming UPI transaction (local dev)"
            >
              <Zap className="w-3.5 h-3.5 text-accent-major" />
              <span>{simulating ? "Receiving UPI..." : "Simulate UPI"}</span>
            </button>
          )}

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="ns-btn-secondary px-3.5 py-2 text-xs flex items-center space-x-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="ns-btn-primary px-4 py-2 text-xs flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="ns-shell p-4 ns-animate-in ns-delay-1">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
            <input
              type="text"
              placeholder="Search by merchant, description or reference ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ns-input w-full pl-9 pr-4 py-2 text-xs"
            />
          </div>

          <div className="relative">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="ns-input ns-select w-full md:w-auto pl-3 pr-8 py-2 text-xs cursor-pointer"
            >
              <option value="ALL">All Categories</option>
              {DEFAULT_CATEGORIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-accent-major absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={selectedMethod}
              onChange={(e) => setSelectedMethod(e.target.value)}
              className="ns-input ns-select w-full md:w-auto pl-3 pr-8 py-2 text-xs cursor-pointer"
            >
              <option value="ALL">All Methods</option>
              {PAYMENT_METHODS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-accent-major absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="ns-input ns-select w-full md:w-auto pl-3 pr-8 py-2 text-xs cursor-pointer"
            >
              <option value="ALL">All Types</option>
              <option value="EXPENSE">Expense (-)</option>
              <option value="INCOME">Income (+)</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-accent-major absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="ns-shell overflow-hidden ns-animate-in ns-delay-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className="text-accent-major font-bold uppercase tracking-wider text-[10px]"
                style={{ borderBottom: "1px solid var(--border-subtle)" }}
              >
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Merchant / Particulars</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Payment Method</th>
                <th className="py-3.5 px-4">Reference ID</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-subtle animate-pulse">
                    Loading transactions...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ink-subtle">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No transactions found matching your criteria.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-[var(--bg-card)] transition-colors"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <td className="py-3.5 px-4 font-mono text-ink-muted whitespace-nowrap">
                      {new Date(tx.date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-ink">
                        {tx.merchant || tx.category?.name || "General Entry"}
                      </div>
                      {tx.description && (
                        <div className="text-[11px] text-ink-subtle truncate max-w-xs">
                          {tx.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="ns-badge inline-flex items-center px-2.5 py-0.5 text-[11px]">
                        {tx.category?.name || "General"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono text-[11px] text-ink-muted">
                        {tx.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[10px] text-ink-subtle whitespace-nowrap">
                      {tx.referenceId || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold whitespace-nowrap tabular-nums">
                      <span
                        className={
                          tx.type === "INCOME" ? "text-accent-major" : "text-ink"
                        }
                      >
                        {tx.type === "INCOME" ? "+" : "-"}
                        {formatINR(tx.amount)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="inline-flex items-center space-x-1">
                        <button
                          onClick={() => setEditingTx(tx)}
                          className="p-1.5 rounded-lg text-ink-subtle hover:text-accent-major transition-colors"
                          title="Edit transaction"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(tx.id)}
                          className="p-1.5 rounded-lg text-ink-subtle hover:text-[var(--status-danger)] transition-colors"
                          title="Delete transaction"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div
          className="px-4 py-3 flex items-center justify-between text-[11px] text-ink-subtle"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <span>
            Showing {transactions.length} of {totalCount} records
          </span>
          <span className="font-semibold text-accent-major">
            Deduplication &amp; Idempotency Key Active
          </span>
        </div>
      </div>

      {/* CSV Statement Import Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2130]/75 backdrop-blur-sm">
          <div className="ns-shell w-full max-w-lg p-6 ns-animate-in">
            <h3 className="text-base font-bold text-ink mb-1">
              Import Bank / UPI Statement CSV
            </h3>
            <p className="text-xs text-ink-subtle mb-4">
              Paste your exported statement CSV. Column headers (Date, Description, Debit/Credit) are auto-detected and duplicates are automatically prevented.
            </p>

            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-accent-major">
                CSV Statement Data
              </span>
              <button
                type="button"
                onClick={() => {
                  setCsvInput(
                    `Date,Narration,Debit,Credit,RefNo\n2026-11-04,UPI/SWIGGY/412891,450.00,,UPI123456\n2026-11-05,UPI/BLINKIT/987654,620.00,,UPI987654\n2026-11-06,UPI/CHAI-POINT/33421,140.00,,UPI334211\n2026-11-07,UPI/UBER-INDIA/88219,380.00,,UPI882190\n2026-11-08,SALARY CREDIT,,85000.00,SAL202611\n2026-11-09,UPI/ZEPTO/554129,590.00,,UPI554129`
                  );
                }}
                className="text-[11px] text-accent-major hover:underline font-bold"
              >
                + Load Sample Indian UPI Statement
              </button>
            </div>

            <textarea
              rows={8}
              placeholder={`Date,Narration,Debit,Credit,RefNo\n2026-11-04,UPI/SWIGGY/123,450.00,,UPI123456\n2026-11-05,UPI/BLINKIT/987,620.00,,UPI987654`}
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              className="ns-input w-full p-3 font-mono text-xs"
            />

            {importResult && (
              <div className="mt-3 p-3 rounded-xl bg-[var(--badge-bg)] border border-[var(--badge-border)] text-xs">
                {importResult.success ? (
                  <div className="text-accent-major font-semibold">
                    ✅ Successfully imported {importResult.importedCount} transactions! (
                    {importResult.duplicatesCount} duplicate rows skipped).
                  </div>
                ) : (
                  <div style={{ color: "var(--status-danger)" }}>
                    ❌ {importResult.errors?.[0] || importResult.error || "Failed to parse CSV."}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportResult(null);
                }}
                className="ns-btn-secondary px-4 py-2 text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleImportCSV}
                className="ns-btn-primary px-5 py-2 text-xs"
              >
                Process &amp; Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Transaction Modal */}
      {(isAddModalOpen || editingTx) && (
        <AddTransactionModal
          isOpen={isAddModalOpen || !!editingTx}
          editingTransaction={editingTx}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingTx(null);
          }}
          onSuccess={() => {
            setIsAddModalOpen(false);
            setEditingTx(null);
            fetchTransactions();
          }}
        />
      )}
    </div>
  );
}

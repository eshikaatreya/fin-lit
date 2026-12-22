"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Bot,
  Send,
  Sparkles,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Calculator,
} from "lucide-react";
import { formatINR } from "@/lib/constants";
import ReallocationModal from "@/components/common/ReallocationModal";
import IntelligencePipelineCard from "@/components/common/IntelligencePipelineCard";

const SUGGESTED_QUERIES = [
  "Can I afford to purchase something worth ₹2,500?",
  "How much did I spend today?",
  "How much did I spend on food this month?",
  "Which category is consuming most of my money?",
  "How much money can I safely spend this week?",
  "How much have I saved this month?",
  "Which subscriptions are costing me the most?",
  "Suggest a budget reallocation",
];

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: any;
}

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeReallocation, setActiveReallocation] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [testAmount, setTestAmount] = useState("");
  const [affordResult, setAffordResult] = useState<any>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [activeEngine, setActiveEngine] = useState<"gemini-2.5-flash" | "deterministic">("deterministic");
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [aiConsentGiven, setAiConsentGiven] = useState(false);
  const [enablingAi, setEnablingAi] = useState(false);

  useEffect(() => {
    fetch("/api/ai/chat")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.activeEngine) setActiveEngine(data.activeEngine);
        if (typeof data?.geminiConfigured === "boolean") setGeminiConfigured(data.geminiConfigured);
        if (typeof data?.aiConsentGiven === "boolean") setAiConsentGiven(data.aiConsentGiven);
      })
      .catch(() => {});
    setMessages([
      {
        id: "1",
        role: "assistant",
        content: `Hello! I am **Fin-Lit AI**, your personal financial intelligence advisor.

I have direct access to your verified transactions, active budgets, velocity metrics, and subscriptions.

You can ask me questions about your spending, test if you can afford upcoming purchases, or ask for budget rebalancing recommendations. What would you like to explore today?`,
        metadata: {
          suggestedActions: [
            "Can I afford ₹2,000?",
            "How much did I spend on food?",
            "Suggest a budget reallocation",
          ],
        },
      },
    ]);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || input;
    if (!textToSend.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: textToSend,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!queryText) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          chatHistory: messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const reply = data.message;
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content: reply.content,
            metadata: reply.metadata,
          },
        ]);
      } else {
        const errData = await res.json().catch(() => ({}));
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content:
              errData.error ||
              "I encountered an error accessing your financial data. Please try again.",
          },
        ]);
      }
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `Error: ${e.message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAffordabilityCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(testAmount);
    if (isNaN(amt) || amt <= 0) return;

    setEvaluating(true);
    try {
      const res = await fetch("/api/ai/affordability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amt }),
      });
      if (res.ok) {
        const data = await res.json();
        setAffordResult(data.assessment);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setEvaluating(false);
    }
  };

  const handleEnableGeminiConsent = async () => {
    setEnablingAi(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiConsentGiven: true }),
      });
      if (res.ok) {
        setAiConsentGiven(true);
        if (geminiConfigured) setActiveEngine("gemini-2.5-flash");
      }
    } finally {
      setEnablingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-4 ns-animate-in">
        <div>
          <div className="ns-badge inline-flex items-center space-x-1.5 px-3 py-1 text-[11px] uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Personalized Financial Advisor</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Fin-Lit <span className="text-accent-major">AI Assistant</span>
          </h1>
        </div>
        <div className="ns-badge hidden sm:inline-flex items-center space-x-2 text-xs px-3.5 py-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>Grounded in Deterministic Data</span>
        </div>
      </div>

      {/* Explicit Opt-In Banner for External Gemini AI (Audit Check 12.2) */}
      {geminiConfigured && !aiConsentGiven && (
        <div className="ns-shell p-4 flex flex-wrap items-center justify-between gap-3 text-xs border border-[var(--badge-border)]">
          <div className="space-y-0.5 max-w-2xl">
            <div className="font-bold text-ink">
              Running in Local Deterministic Mode (Zero External AI Data Sharing)
            </div>
            <p className="text-[11px] text-ink-muted">
              To unlock conversational Gemini 2.5 Flash reasoning using anonymized category totals
              only (zero PII or raw transactions), opt in below. You can turn this off anytime in
              Settings.
            </p>
          </div>
          <button
            type="button"
            onClick={handleEnableGeminiConsent}
            disabled={enablingAi}
            className="ns-btn-primary px-4 py-2 text-xs shrink-0 disabled:opacity-50"
          >
            {enablingAi ? "Enabling..." : "Enable Gemini AI (Anonymized Aggregates)"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Column: Affordability Check & Suggested Queries */}
        <div className="space-y-4 lg:col-span-1 order-2 lg:order-1 ns-animate-in ns-delay-1">
          {/* Quick Affordability Calculator */}
          <div className="ns-shell p-4 space-y-3">
            <div className="flex items-center space-x-2">
              <Calculator className="w-4 h-4 text-accent-major" />
              <h2 className="text-xs font-bold text-accent-major uppercase tracking-wider">
                Instant Affordability Check
              </h2>
            </div>
            <p className="text-[11px] text-ink-subtle leading-relaxed">
              Test an unplanned purchase against your remaining budget and days left.
            </p>

            <form onSubmit={handleAffordabilityCheck} className="space-y-2.5">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle font-bold text-xs">
                  ₹
                </span>
                <input
                  type="number"
                  placeholder="e.g. 2500"
                  value={testAmount}
                  onChange={(e) => setTestAmount(e.target.value)}
                  className="ns-input w-full pl-7 pr-3 py-2 text-xs font-bold tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={evaluating || !testAmount}
                className="ns-btn-primary w-full py-2 text-xs disabled:opacity-50"
              >
                {evaluating ? "Evaluating..." : "Evaluate Purchase"}
              </button>
            </form>

            {affordResult && (
              <div
                style={{
                  backgroundColor: affordResult.isAffordable
                    ? "var(--badge-bg)"
                    : "var(--status-danger-bg)",
                  borderColor: affordResult.isAffordable
                    ? "var(--badge-border)"
                    : "var(--status-danger)",
                }}
                className="p-3 rounded-xl text-xs space-y-1 border"
              >
                <div className="font-bold flex items-center space-x-1.5 text-ink">
                  {affordResult.isAffordable ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-accent-major shrink-0" />
                  ) : (
                    <AlertCircle
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: "var(--status-danger)" }}
                    />
                  )}
                  <span>{affordResult.shortReason}</span>
                </div>
                <p className="text-[11px] leading-relaxed text-ink-muted">
                  {affordResult.detailedAnalysis}
                </p>
              </div>
            )}
          </div>

          {/* Suggested Queries */}
          <div className="ns-shell p-4 space-y-2.5">
            <h2 className="text-xs font-bold text-accent-major uppercase tracking-wider flex items-center space-x-1.5">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Suggested Queries</span>
            </h2>
            <div className="space-y-1.5">
              {SUGGESTED_QUERIES.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(q)}
                  className="ns-card ns-card-hover w-full text-left px-3 py-2 text-[11px] font-medium text-ink-muted hover:text-accent-major"
                >
                  &ldquo;{q}&rdquo;
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Chat Window */}
        <div className="ns-shell lg:col-span-3 order-1 lg:order-2 flex flex-col h-[650px] overflow-hidden ns-animate-in ns-delay-2">
          {/* Chat Header */}
          <div
            className="p-4 flex items-center justify-between"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-major)] text-[var(--accent-major-text)] flex items-center justify-center shadow-sm">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm text-ink">
                  Fin-Lit AI Financial Advisor
                </div>
                <div className="text-[11px] text-accent-major flex items-center space-x-1.5 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                  <span>Online &amp; Context-Grounded</span>
                </div>
              </div>
            </div>
            <span className="ns-pill text-[10px] px-2.5 py-1 hidden sm:inline-block">
              {activeEngine === "gemini-2.5-flash"
                ? "Gemini 2.5 Flash Live"
                : "Deterministic Engine"}
            </span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-[var(--accent-major)] text-[var(--accent-major-text)] rounded-tr-none font-semibold"
                      : "ns-card text-ink rounded-tl-none whitespace-pre-line"
                  }`}
                >
                  {m.content}

                  {m.metadata?.reallocation && (
                    <div className="ns-band mt-3 p-3.5 text-xs">
                      <div className="font-extrabold mb-1 flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Interactive Approval Action</span>
                      </div>
                      <p className="text-[11px] opacity-85 mb-2.5">
                        Transfer {formatINR(m.metadata.reallocation.recommendedAmount)} from{" "}
                        {m.metadata.reallocation.fromCategoryName} to{" "}
                        {m.metadata.reallocation.toCategoryName}.
                      </p>
                      <button
                        onClick={() => setActiveReallocation(m.metadata.reallocation)}
                        className="ns-btn-primary w-full py-2 text-xs"
                      >
                        Review &amp; Authorize Transfer
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="ns-card rounded-tl-none p-4 text-ink-muted text-xs flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent-major)] animate-ping" />
                  <span>Analyzing financial records and calculating metrics...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div
            className="p-3.5 sm:p-4"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center space-x-2.5"
            >
              <input
                type="text"
                placeholder="Ask Fin-Lit AI about your spending, budget, or can I afford X..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
                className="ns-input flex-1 px-4 py-2.5 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="ns-btn-primary p-2.5 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Fin-Lit Intelligence Architecture Pipeline */}
      <IntelligencePipelineCard />

      {/* Reallocation Modal */}
      {activeReallocation && (
        <ReallocationModal
          isOpen={!!activeReallocation}
          onClose={() => setActiveReallocation(null)}
          onSuccess={() => {
            setActiveReallocation(null);
            setMessages((prev) => [
              ...prev,
              {
                id: Date.now().toString(),
                role: "assistant",
                content:
                  "✅ The budget reallocation has been executed and logged. Your updated category allocations are live!",
              },
            ]);
          }}
          recommendation={activeReallocation}
        />
      )}
    </div>
  );
}

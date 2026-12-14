"use client";

import React from "react";
import {
  Database,
  Cpu,
  Brain,
  Lightbulb,
  RefreshCw,
  ArrowDown,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

interface Props {
  data?: {
    txCount?: number;
    totalIncome?: number;
    categoryCount?: number;
    subCount?: number;
    velocity?: number;
    healthScore?: number;
    projectedSpend?: number;
    userRole?: string;
    patternCount?: number;
    recommendationCount?: number;
    feedbackCount?: number;
  };
}

export default function IntelligencePipelineCard({ data }: Props) {
  const txCount = data?.txCount || 14;
  const totalIncome = data?.totalIncome
    ? `₹${data.totalIncome.toLocaleString("en-IN")}`
    : "₹85,000";
  const velocity = data?.velocity
    ? `₹${Math.round(data.velocity).toLocaleString("en-IN")}/day`
    : "₹467/day";
  const healthScore = data?.healthScore || 82;
  const userRole =
    data?.userRole === "STUDENT" ? "College Student" : "Working Professional";
  const recommendationCount = data?.recommendationCount ?? 1;

  const layers = [
    {
      num: "Layer 1",
      title: "Financial Data",
      icon: Database,
      metric: `${txCount} Txns • ${totalIncome}`,
      desc: "Ingestion & normalization • Transactions • Income • Budgets • Subscriptions",
    },
    {
      num: "Layer 2",
      title: "Financial Analytics Engine",
      icon: Cpu,
      metric: `Velocity: ${velocity} • Score: ${healthScore}/100`,
      desc: "Deterministic calculations • Merchant categorization • Month-end velocity forecasting • Surplus/deficit detection",
    },
    {
      num: "Layer 3",
      title: "Personalized AI Intelligence",
      icon: Brain,
      metric: `Profile: ${userRole}`,
      desc: "User context integration • Behavioural patterns (weekend spikes, micro-spends) • Grounded financial reasoning",
    },
    {
      num: "Layer 4",
      title: "Actionable Recommendations",
      icon: Lightbulb,
      metric: `${recommendationCount} Pending Action`,
      desc: "Budget reallocation alerts • Savings boost opportunities • Unplanned spending adjustments • Affordability checks",
    },
    {
      num: "Layer 5",
      title: "User Feedback & Learning",
      icon: RefreshCw,
      metric: "Continuous Adaptation",
      desc: "Accepted suggestions • User corrections • Category preference memory • Closed-loop personalization",
      isFinal: true,
    },
  ];

  return (
    <div className="ns-shell p-6 space-y-4 ns-animate-in">
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3.5"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div>
          <div className="flex items-center space-x-2 text-accent-major text-[11px] font-bold uppercase tracking-widest mb-0.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>The Heart of Fin-Lit</span>
          </div>
          <h2 className="text-lg font-extrabold text-ink">
            Fin-Lit Intelligence Architecture
          </h2>
        </div>
        <span className="ns-pill text-[11px] px-3 py-1 flex items-center space-x-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
          <span>Active Feedback Loop</span>
        </span>
      </div>

      <p className="text-xs text-ink-muted leading-relaxed">
        How financial data flows through our 5-layer intelligence pipeline to generate mathematically safe, personalized recommendations.
      </p>

      {/* 5-Layer Stack Diagram */}
      <div className="space-y-2 pt-1">
        {layers.map((layer, idx) => {
          const Icon = layer.icon;
          return (
            <React.Fragment key={layer.num}>
              <div className="ns-card ns-card-hover p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-accent-major uppercase tracking-widest block">
                        {layer.num}
                      </span>
                      <h3 className="font-bold text-sm text-ink">{layer.title}</h3>
                    </div>
                  </div>
                  <div className="text-right text-[11px] font-semibold text-accent-major font-mono flex items-center space-x-1">
                    {layer.isFinal && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{layer.metric}</span>
                  </div>
                </div>
                <p className="text-[11px] text-ink-subtle mt-2 leading-relaxed">
                  {layer.desc}
                </p>
              </div>
              {idx < layers.length - 1 && (
                <div className="flex justify-center -my-1 text-accent-minor">
                  <ArrowDown className="w-4 h-4" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

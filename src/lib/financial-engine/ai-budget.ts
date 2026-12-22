// Fin-Lit AI Budget Recommendation Eligibility & History-Backed Allocator
// Product Rule: AI-recommended budget allocation unlocks after 30 days (1 month)
// of using Fin-Lit so the engine has sufficient real spending data to allocate smartly.

import { DEFAULT_CATEGORIES } from "../constants";

export const AI_BUDGET_UNLOCK_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface AiBudgetEligibility {
  unlocked: boolean;
  requiredDays: number;
  daysUsed: number;
  daysRemaining: number;
  progressPct: number;
  unlockDate: string;
}

export function getAiBudgetEligibility(
  accountCreatedAt: Date | string,
  now: Date = new Date()
): AiBudgetEligibility {
  const created =
    accountCreatedAt instanceof Date
      ? accountCreatedAt
      : new Date(accountCreatedAt);
  const elapsedMs = Math.max(0, now.getTime() - created.getTime());
  const daysUsed = Math.floor(elapsedMs / MS_PER_DAY);
  const unlocked = daysUsed >= AI_BUDGET_UNLOCK_DAYS;
  const daysRemaining = Math.max(0, AI_BUDGET_UNLOCK_DAYS - daysUsed);
  const progressPct = Math.min(
    100,
    Math.round((daysUsed / AI_BUDGET_UNLOCK_DAYS) * 100)
  );
  const unlockDate = new Date(
    created.getTime() + AI_BUDGET_UNLOCK_DAYS * MS_PER_DAY
  ).toISOString();

  return {
    unlocked,
    requiredDays: AI_BUDGET_UNLOCK_DAYS,
    daysUsed,
    daysRemaining,
    progressPct,
    unlockDate,
  };
}

export interface HistoricalCategoryInput {
  id: string;
  name: string;
}

export interface HistoricalExpenseInput {
  categoryId: string;
  amount: number;
}

export interface AiBudgetRecommendationResult {
  basedOnRealHistory: boolean;
  analyzedTransactions: number;
  discretionaryPool: number;
  allocations: Array<{
    categoryId: string;
    categoryName: string;
    allocatedAmount: number;
    historicalSpend: number;
    sharePct: number;
  }>;
}

/**
 * Computes data-driven category budget allocations for users who have unlocked
 * AI Budget Recommendations (>= 30 days on Fin-Lit).
 *
 * Uses the user's real trailing spending distribution blended smoothly with
 * occupation baselines (85% real history / 15% baseline floor) so active
 * categories reflect actual habits while unused categories stay sensible.
 * Scales cleanly to fit within discretionaryPool = max(0, totalIncome - savingsTarget).
 */
export function computeHistoryBackedAiAllocations(params: {
  categories: HistoricalCategoryInput[];
  historicalExpenses: HistoricalExpenseInput[];
  totalIncome: number;
  savingsTarget: number;
  occupationType: "STUDENT" | "WORKING_PROFESSIONAL" | string;
}): AiBudgetRecommendationResult {
  const {
    categories,
    historicalExpenses,
    totalIncome,
    savingsTarget,
    occupationType,
  } = params;

  const discretionaryPool = Math.max(0, Math.round(totalIncome - savingsTarget));
  const spendByCat = new Map<string, number>();
  let totalHistoricalSpend = 0;

  for (const tx of historicalExpenses) {
    if (!Number.isFinite(tx.amount) || tx.amount <= 0) continue;
    spendByCat.set(tx.categoryId, (spendByCat.get(tx.categoryId) || 0) + tx.amount);
    totalHistoricalSpend += tx.amount;
  }

  const basedOnRealHistory = totalHistoricalSpend > 0;

  const rawWeights = categories.map((cat) => {
    const def = DEFAULT_CATEGORIES.find((d) => d.name === cat.name);
    const baselinePct = def
      ? occupationType === "STUDENT"
        ? def.suggestedPercentage.student
        : def.suggestedPercentage.professional
      : 3;
    const baselineShare = Math.max(0, baselinePct) / 100;
    const histSpend = spendByCat.get(cat.id) || 0;

    if (!basedOnRealHistory) {
      return { cat, histSpend, weight: baselineShare };
    }

    const histShare = histSpend / totalHistoricalSpend;
    // Blend 85% real observed spending pattern + 15% benchmark floor so habits drive the budget
    const blendedWeight = histShare * 0.85 + baselineShare * 0.15;
    return { cat, histSpend, weight: blendedWeight };
  });

  const totalWeight = rawWeights.reduce((sum, w) => sum + w.weight, 0);

  if (totalWeight <= 0 || discretionaryPool <= 0) {
    return {
      basedOnRealHistory,
      analyzedTransactions: historicalExpenses.length,
      discretionaryPool,
      allocations: categories.map((cat) => ({
        categoryId: cat.id,
        categoryName: cat.name,
        allocatedAmount: 0,
        historicalSpend: Math.round(spendByCat.get(cat.id) || 0),
        sharePct: 0,
      })),
    };
  }

  // Round to nearest ₹50 where pool is large enough, and absorb rounding remainder into top category
  let allocatedSum = 0;
  const allocations = rawWeights.map(({ cat, histSpend, weight }) => {
    const exact = (discretionaryPool * weight) / totalWeight;
    const rounded =
      discretionaryPool >= 1000 ? Math.round(exact / 50) * 50 : Math.round(exact);
    allocatedSum += rounded;
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      allocatedAmount: rounded,
      historicalSpend: Math.round(histSpend),
      sharePct: Math.round((weight / totalWeight) * 1000) / 10,
    };
  });

  const diff = discretionaryPool - allocatedSum;
  if (diff !== 0 && allocations.length > 0) {
    // Adjust the largest allocation so totalAllocated matches discretionaryPool exactly
    let maxIdx = 0;
    for (let i = 1; i < allocations.length; i++) {
      if (allocations[i].allocatedAmount > allocations[maxIdx].allocatedAmount) {
        maxIdx = i;
      }
    }
    allocations[maxIdx].allocatedAmount = Math.max(
      0,
      allocations[maxIdx].allocatedAmount + diff
    );
  }

  return {
    basedOnRealHistory,
    analyzedTransactions: historicalExpenses.length,
    discretionaryPool,
    allocations,
  };
}

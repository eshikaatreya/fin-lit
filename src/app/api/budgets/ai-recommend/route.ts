import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  assertSameOrigin,
  checkRateLimit,
  rateLimitExceededResponse,
  safeServerError,
} from "@/lib/security";
import {
  AI_BUDGET_UNLOCK_DAYS,
  computeHistoryBackedAiAllocations,
  getAiBudgetEligibility,
} from "@/lib/financial-engine/ai-budget";
import {
  aiBudgetRecommendSchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

// POST /api/budgets/ai-recommend — Server-gated AI budget allocation (unlocks after 30 days)
export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const limit = await checkRateLimit({
      key: `budgets:ai-recommend:${user.id}`,
      limit: 30,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    // Strict server-side 1-month (30-day) unlock gate
    const eligibility = getAiBudgetEligibility(user.createdAt);
    if (!eligibility.unlocked) {
      return NextResponse.json(
        {
          error: `AI Budget Recommendation unlocks after ${AI_BUDGET_UNLOCK_DAYS} days of using Fin-Lit so the AI has enough spending history to allocate smartly. Unlocks in ${eligibility.daysRemaining} day${eligibility.daysRemaining === 1 ? "" : "s"}.`,
          eligibility,
        },
        { status: 403 }
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = aiBudgetRecommendSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const totalIncome =
      parsed.data.totalIncome ?? user.userProfile?.monthlyIncome ?? 50000;
    const savingsTarget =
      parsed.data.savingsTarget ??
      user.financialProfile?.monthlySavingsTarget ??
      10000;

    // Analyze trailing 60 days of completed expense transactions for smarter allocation
    const lookbackStart = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const [categories, historicalExpenses] = await Promise.all([
      prisma.transactionCategory.findMany({
        where: { OR: [{ isSystemDefault: true }, { userId: user.id }] },
        select: { id: true, name: true },
        orderBy: [{ isSystemDefault: "desc" }, { name: "asc" }],
        take: 100,
      }),
      prisma.transaction.findMany({
        where: {
          userId: user.id,
          type: "EXPENSE",
          status: "COMPLETED",
          date: { gte: lookbackStart },
        },
        select: { categoryId: true, amount: true },
        take: 2000,
      }),
    ]);

    const recommendation = computeHistoryBackedAiAllocations({
      categories,
      historicalExpenses,
      totalIncome,
      savingsTarget,
      occupationType: user.userProfile?.occupationType || "WORKING_PROFESSIONAL",
    });

    return NextResponse.json({
      success: true,
      eligibility,
      recommendation,
    });
  } catch (error) {
    return safeServerError("POST /api/budgets/ai-recommend", error);
  }
}

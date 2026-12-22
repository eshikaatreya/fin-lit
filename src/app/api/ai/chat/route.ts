import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { getCurrentMonthString } from "@/lib/constants";
import { calculateFinancialSummary } from "@/lib/financial-engine/calculator";
import { generateAssistantResponse, AssistantContext } from "@/lib/ai/assistant";
import {
  assertSameOrigin,
  checkRateLimit,
  rateLimitExceededResponse,
  safeServerError,
} from "@/lib/security";
import { aiChatSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    // Check 12.2: Explicit opt-in default (false when unset)
    const aiConsentGiven = user.financialProfile?.aiConsentGiven ?? false;

    return NextResponse.json({
      geminiConfigured,
      aiConsentGiven,
      activeEngine:
        geminiConfigured && aiConsentGiven ? "gemini-2.5-flash" : "deterministic",
    });
  } catch (error) {
    return safeServerError("GET /api/ai/chat", error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    // Per-user burst + daily AI quotas (Check 6.1, 8.1, 11.2)
    const [burstLimit, dailyLimit] = await Promise.all([
      checkRateLimit({
        key: `ai:chat:burst:${user.id}`,
        limit: 20,
        windowMs: 15 * 60 * 1000,
      }),
      checkRateLimit({
        key: `ai:chat:daily:${user.id}`,
        limit: 100,
        windowMs: 24 * 60 * 60 * 1000,
      }),
    ]);

    if (!burstLimit.allowed) {
      return rateLimitExceededResponse(burstLimit.retryAfterSeconds);
    }
    if (!dailyLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Daily Fin-Lit AI quota (100 prompts/day) reached. Your quota resets automatically within 24 hours.",
        },
        { status: 429, headers: { "Retry-After": String(dailyLimit.retryAfterSeconds) } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = aiChatSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { message, chatHistory } = parsed.data;
    const currentMonth = getCurrentMonthString();

    const [budget, transactions, subscriptions, savingsGoals] = await Promise.all([
      prisma.budget.findUnique({
        where: { userId_month: { userId: user.id, month: currentMonth } },
        include: {
          allocations: {
            include: { category: { select: { id: true, name: true } } },
          },
        },
      }),
      prisma.transaction.findMany({
        where: {
          userId: user.id,
          date: { gte: new Date(`${currentMonth}-01T00:00:00.000Z`) },
        },
        include: { category: { select: { name: true } } },
        orderBy: { date: "desc" },
        take: 1000,
      }),
      prisma.subscription.findMany({ where: { userId: user.id }, take: 100 }),
      prisma.savingsGoal.findMany({ where: { userId: user.id }, take: 50 }),
    ]);

    const income = budget?.totalIncome || user.userProfile?.monthlyIncome || 50000;
    const savingsTarget =
      budget?.savingsTarget || user.financialProfile?.monthlySavingsTarget || 10000;

    const summary = calculateFinancialSummary({
      totalMonthlyIncome: income,
      savingsTarget,
      fixedRecurringExpenses: subscriptions.reduce((sum, s) => sum + s.amount, 0),
      transactions: transactions.map((t) => ({
        id: t.id,
        amount: t.amount,
        type: t.type,
        date: t.date,
        categoryId: t.categoryId,
        status: t.status,
      })),
      allocations: (budget?.allocations || []).map((a) => ({
        categoryId: a.categoryId,
        categoryName: a.category.name,
        allocatedAmount: a.allocatedAmount,
        spentAmount: a.spentAmount,
      })),
    });

    const context: AssistantContext = {
      userName: user.fullName,
      occupationType: user.userProfile?.occupationType || "WORKING_PROFESSIONAL",
      currency: user.currency,
      // Check 12.2: Strict opt-in default (false when unset)
      aiConsentGiven: user.financialProfile?.aiConsentGiven ?? false,
      summary,
      recentTransactions: transactions.slice(0, 15).map((t) => ({
        amount: t.amount,
        merchant: t.merchant,
        category: t.category.name,
        date: t.date.toISOString(),
        type: t.type,
      })),
      subscriptions: subscriptions.map((s) => ({
        name: s.name,
        amount: s.amount,
        billingCycle: s.billingCycle,
        nextBillingDate: s.nextBillingDate.toISOString(),
      })),
      savingsGoals: savingsGoals.map((g) => ({
        name: g.name,
        targetAmount: g.targetAmount,
        currentAmount: g.currentAmount,
      })),
    };

    const reply = await generateAssistantResponse(message, context, chatHistory);

    return NextResponse.json({
      message: reply,
    });
  } catch (error) {
    return safeServerError("POST /api/ai/chat", error);
  }
}

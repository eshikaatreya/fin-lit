import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { getCurrentMonthString } from "@/lib/constants";
import { calculateFinancialSummary } from "@/lib/financial-engine/calculator";
import { evaluateAffordability } from "@/lib/financial-engine/affordability";
import {
  assertSameOrigin,
  checkRateLimit,
  rateLimitExceededResponse,
  safeServerError,
} from "@/lib/security";
import {
  aiAffordabilitySchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const limit = await checkRateLimit({
      key: `ai:affordability:${user.id}`,
      limit: 30,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = aiAffordabilitySchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { amount: parsedAmount, categoryName } = parsed.data;
    const currentMonth = getCurrentMonthString();

    const [budget, transactions, subscriptions] = await Promise.all([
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
        take: 1000,
      }),
      prisma.subscription.findMany({ where: { userId: user.id }, take: 100 }),
    ]);

    const income = budget?.totalIncome || user.userProfile?.monthlyIncome || 50000;
    const savingsTarget = budget?.savingsTarget || 10000;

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

    const assessment = evaluateAffordability(parsedAmount, summary, categoryName);

    return NextResponse.json({ assessment });
  } catch (error) {
    return safeServerError("POST /api/ai/affordability", error);
  }
}

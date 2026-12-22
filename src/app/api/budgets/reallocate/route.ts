import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { getCurrentMonthString } from "@/lib/constants";
import { calculateFinancialSummary } from "@/lib/financial-engine/calculator";
import { findBestReallocation } from "@/lib/financial-engine/reallocator";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import { reallocateSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const currentMonth = getCurrentMonthString();
    const budget = await prisma.budget.findUnique({
      where: {
        userId_month: {
          userId: user.id,
          month: currentMonth,
        },
      },
      include: {
        allocations: {
          include: { category: true },
        },
      },
    });

    if (!budget) {
      return NextResponse.json({ recommendation: null });
    }

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: user.id,
        date: {
          gte: new Date(`${currentMonth}-01T00:00:00.000Z`),
        },
      },
      take: 2000,
    });

    const summary = calculateFinancialSummary({
      totalMonthlyIncome: budget.totalIncome,
      savingsTarget: budget.savingsTarget,
      fixedRecurringExpenses: 0,
      transactions: transactions.map((t) => ({
        id: t.id,
        amount: t.amount,
        type: t.type,
        date: t.date,
        categoryId: t.categoryId,
        status: t.status,
      })),
      allocations: budget.allocations.map((a) => ({
        categoryId: a.categoryId,
        categoryName: a.category.name,
        allocatedAmount: a.allocatedAmount,
        spentAmount: a.spentAmount,
      })),
    });

    const recommendation = findBestReallocation(
      summary.categoryMetrics,
      summary.daysRemaining
    );

    return NextResponse.json({
      recommendation,
      daysRemaining: summary.daysRemaining,
    });
  } catch (error) {
    return safeServerError("GET /api/budgets/reallocate", error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `budgets:reallocate:${user.id}`,
      limit: 30,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = reallocateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { fromCategoryId, toCategoryId, amount: transferAmount, reason, recommendationId } =
      parsed.data;

    const currentMonth = getCurrentMonthString();

    // Atomic TOCTOU-safe transfer & ownership-scoped recommendation update (Check 3.1 & 5.6)
    const txOutcome = await prisma.$transaction(async (tx) => {
      const budget = await tx.budget.findUnique({
        where: {
          userId_month: {
            userId: user.id,
            month: currentMonth,
          },
        },
        include: { allocations: true },
      });

      if (!budget) {
        return { error: "Active budget not found.", status: 404 as const };
      }

      const fromAlloc = budget.allocations.find(
        (a) => a.categoryId === fromCategoryId
      );
      const toAlloc = budget.allocations.find(
        (a) => a.categoryId === toCategoryId
      );

      if (!fromAlloc || !toAlloc) {
        return {
          error:
            "One or both category allocations do not exist in active budget.",
          status: 400 as const,
        };
      }

      // Conditional atomic decrement prevents concurrent double-spend below 0
      const debited = await tx.budgetAllocation.updateMany({
        where: {
          id: fromAlloc.id,
          budgetId: budget.id,
          allocatedAmount: { gte: transferAmount },
        },
        data: { allocatedAmount: { decrement: transferAmount } },
      });

      if (debited.count !== 1) {
        return {
          error: `Insufficient allocation in source category to transfer ₹${transferAmount}.`,
          status: 400 as const,
        };
      }

      await tx.budgetAllocation.update({
        where: { id: toAlloc.id },
        data: { allocatedAmount: { increment: transferAmount } },
      });

      const transfer = await tx.budgetTransfer.create({
        data: {
          budgetId: budget.id,
          fromAllocId: fromAlloc.id,
          toAllocId: toAlloc.id,
          amount: transferAmount,
          reason: reason || "AI suggested budget rebalance approved by user",
          suggestedByAI: true,
          userApproved: true,
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Budget Reallocation Approved",
          message: `Successfully reallocated ₹${transferAmount.toLocaleString("en-IN")} from source category to target category.`,
          type: "BUDGET_ALERT",
          priority: "LOW",
        },
      });

      // IDOR FIX (Check 3.1): Scope AIRecommendation update by userId inside transaction
      if (recommendationId) {
        const recUpdated = await tx.aIRecommendation.updateMany({
          where: { id: recommendationId, userId: user.id },
          data: { status: "ACCEPTED" },
        });
        if (recUpdated.count === 0) {
          throw new Error("REC_NOT_FOUND");
        }
      }

      return { transferId: transfer.id, status: 200 as const };
    });

    if ("error" in txOutcome) {
      return NextResponse.json(
        { error: txOutcome.error },
        { status: txOutcome.status }
      );
    }

    await writeAuditLog({
      userId: user.id,
      action: "APPROVE_REALLOCATION",
      entityType: "BudgetTransfer",
      entityId: txOutcome.transferId,
      details: { amount: transferAmount, fromCategoryId, toCategoryId },
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      message: `Reallocated ₹${transferAmount.toLocaleString("en-IN")} successfully.`,
    });
  } catch (error: any) {
    if (error?.message === "REC_NOT_FOUND") {
      return NextResponse.json(
        { error: "Recommendation not found." },
        { status: 404 }
      );
    }
    return safeServerError("POST /api/budgets/reallocate", error);
  }
}

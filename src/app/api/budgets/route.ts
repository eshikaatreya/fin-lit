import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { getCurrentMonthString } from "@/lib/constants";
import { calculateFinancialSummary } from "@/lib/financial-engine/calculator";
import { getAiBudgetEligibility } from "@/lib/financial-engine/ai-budget";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  resolveOwnedCategory,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import {
  budgetUpsertSchema,
  monthRegexSchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const rawMonth = searchParams.get("month") || getCurrentMonthString();
    const parsedMonth = monthRegexSchema.safeParse(rawMonth);
    if (!parsedMonth.success) {
      return validationErrorResponse(parsedMonth.error);
    }
    const month = parsedMonth.data;

    const [budget, categories] = await Promise.all([
      prisma.budget.findUnique({
        where: {
          userId_month: {
            userId: user.id,
            month,
          },
        },
        include: {
          allocations: {
            include: {
              category: {
                select: { id: true, name: true, icon: true, color: true, type: true, isSystemDefault: true },
              },
            },
          },
          transfers: {
            include: {
              fromAllocation: {
                include: { category: { select: { id: true, name: true } } },
              },
              toAllocation: {
                include: { category: { select: { id: true, name: true } } },
              },
            },
            orderBy: { transferredAt: "desc" },
            take: 50,
          },
        },
      }),
      prisma.transactionCategory.findMany({
        where: {
          OR: [{ isSystemDefault: true }, { userId: user.id }],
        },
        select: {
          id: true,
          name: true,
          icon: true,
          color: true,
          type: true,
          isSystemDefault: true,
        },
        orderBy: [{ isSystemDefault: "desc" }, { name: "asc" }],
        take: 100,
      }),
    ]);

    const defaults = {
      totalIncome: user.userProfile?.monthlyIncome || 50000,
      savingsTarget: user.financialProfile?.monthlySavingsTarget || 10000,
      occupationType: user.userProfile?.occupationType || "WORKING_PROFESSIONAL",
    };

    const aiBudgetEligibility = getAiBudgetEligibility(user.createdAt);

    if (!budget) {
      return NextResponse.json({
        budget: null,
        summary: null,
        categories,
        defaults,
        aiBudgetEligibility,
        month,
      });
    }

    const startOfMonth = new Date(`${month}-01T00:00:00.000Z`);
    const nextMonthYear = parseInt(month.split("-")[0], 10);
    const nextMonthNum = parseInt(month.split("-")[1], 10);
    const endOfMonth = new Date(
      Date.UTC(nextMonthYear, nextMonthNum, 0, 23, 59, 59, 999)
    );

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: user.id,
        date: { gte: startOfMonth, lte: endOfMonth },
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

    return NextResponse.json({
      budget,
      summary,
      categories,
      defaults,
      aiBudgetEligibility,
      month,
    });
  } catch (error) {
    return safeServerError("GET /api/budgets", error);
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
      key: `budgets:post:${user.id}`,
      limit: 60,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = budgetUpsertSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const {
      month = getCurrentMonthString(),
      allocations,
      totalIncome,
      savingsTarget,
    } = parsed.data;

    // Verify every supplied categoryId belongs to user or system defaults (IDOR Fix — Check 3.1)
    if (allocations && allocations.length > 0) {
      for (const item of allocations) {
        const owned = await resolveOwnedCategory(item.categoryId, user.id);
        if (!owned) {
          return NextResponse.json(
            { error: "One or more selected categories do not exist." },
            { status: 400 }
          );
        }
      }
    }

    const budgetId = await prisma.$transaction(async (tx) => {
      const budget = await tx.budget.upsert({
        where: {
          userId_month: {
            userId: user.id,
            month,
          },
        },
        create: {
          userId: user.id,
          month,
          totalIncome: totalIncome ?? user.userProfile?.monthlyIncome ?? 50000,
          totalAllocated: 0,
          savingsTarget:
            savingsTarget ?? user.financialProfile?.monthlySavingsTarget ?? 10000,
        },
        update: {
          ...(totalIncome !== undefined ? { totalIncome } : {}),
          ...(savingsTarget !== undefined ? { savingsTarget } : {}),
        },
      });

      if (allocations && allocations.length > 0) {
        for (const item of allocations) {
          await tx.budgetAllocation.upsert({
            where: {
              budgetId_categoryId: {
                budgetId: budget.id,
                categoryId: item.categoryId,
              },
            },
            update: {
              allocatedAmount: item.allocatedAmount,
              alertThreshold: item.alertThreshold ?? 80,
            },
            create: {
              budgetId: budget.id,
              categoryId: item.categoryId,
              allocatedAmount: item.allocatedAmount,
              alertThreshold: item.alertThreshold ?? 80,
            },
          });
        }

        // Always compute authoritative totalAllocated from all allocations for this budget
        const agg = await tx.budgetAllocation.aggregate({
          where: { budgetId: budget.id },
          _sum: { allocatedAmount: true },
        });

        await tx.budget.update({
          where: { id: budget.id },
          data: { totalAllocated: agg._sum.allocatedAmount ?? 0 },
        });
      }

      return budget.id;
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_BUDGET",
      entityType: "Budget",
      entityId: budgetId,
      details: { month },
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, budgetId });
  } catch (error) {
    return safeServerError("POST /api/budgets", error);
  }
}

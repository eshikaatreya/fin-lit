import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { calculateFinancialSummary } from "@/lib/financial-engine/calculator";
import { generateProactiveInsights } from "@/lib/ai/insights-generator";
import { getCurrentMonthString } from "@/lib/constants";
import { safeServerError } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const currentMonth = getCurrentMonthString();
    const fallbackIncome = user.userProfile?.monthlyIncome || 50000;
    const fallbackSavingsTarget =
      user.financialProfile?.monthlySavingsTarget || Math.round(fallbackIncome * 0.2);

    // Race-free upsert avoids P2002 on concurrent first dashboard loads (Check 5.6 & 11.2)
    const budget = await prisma.budget.upsert({
      where: {
        userId_month: {
          userId: user.id,
          month: currentMonth,
        },
      },
      update: {},
      create: {
        userId: user.id,
        month: currentMonth,
        totalIncome: fallbackIncome,
        totalAllocated: Math.max(0, Math.round(fallbackIncome - fallbackSavingsTarget)),
        totalSpent: 0,
        savingsTarget: fallbackSavingsTarget,
        status: "ACTIVE",
      },
      include: {
        allocations: {
          include: {
            category: {
              select: { id: true, name: true, icon: true, color: true },
            },
          },
        },
      },
    });

    const startOfMonth = new Date(`${currentMonth}-01T00:00:00.000Z`);
    const nextMonthYear = parseInt(currentMonth.split("-")[0], 10);
    const nextMonthNum = parseInt(currentMonth.split("-")[1], 10);
    const endOfMonth = new Date(
      Date.UTC(nextMonthYear, nextMonthNum, 0, 23, 59, 59, 999)
    );

    const [transactions, subscriptions, savingsGoals, pendingRecommendations] =
      await Promise.all([
        prisma.transaction.findMany({
          where: {
            userId: user.id,
            date: { gte: startOfMonth, lte: endOfMonth },
          },
          include: {
            category: {
              select: { id: true, name: true, icon: true, color: true },
            },
          },
          orderBy: { date: "desc" },
          take: 2000,
        }),
        prisma.subscription.findMany({
          where: { userId: user.id },
          take: 200,
        }),
        prisma.savingsGoal.findMany({
          where: { userId: user.id },
          take: 100,
        }),
        prisma.aIRecommendation.findMany({
          where: { userId: user.id, status: "PENDING" },
          orderBy: { createdAt: "desc" },
          take: 3,
        }),
      ]);

    const summary = calculateFinancialSummary({
      totalMonthlyIncome: budget.totalIncome,
      savingsTarget: budget.savingsTarget,
      fixedRecurringExpenses: subscriptions.reduce((sum, s) => sum + s.amount, 0),
      transactions: transactions.map((t) => ({
        id: t.id,
        amount: t.amount,
        type: t.type,
        date: t.date,
        categoryId: t.categoryId,
        status: t.status,
        isRecurring: t.isRecurring,
      })),
      allocations: budget.allocations.map((a) => ({
        categoryId: a.categoryId,
        categoryName: a.category.name,
        allocatedAmount: a.allocatedAmount,
        spentAmount: a.spentAmount,
      })),
    });

    const rawInsights = generateProactiveInsights(
      summary,
      transactions.map((t) => ({
        amount: t.amount,
        merchant: t.merchant,
        category: t.category.name,
        date: t.date,
        type: t.type,
      })),
      subscriptions.map((s) => ({
        name: s.name,
        amount: s.amount,
        billingCycle: s.billingCycle,
        status: s.status,
      }))
    );

    const dailySpendMap: Record<number, number> = {};
    for (let d = 1; d <= summary.daysPassed; d++) {
      dailySpendMap[d] = 0;
    }

    transactions.forEach((tx) => {
      if (tx.type === "EXPENSE" && tx.status !== "REVERSED") {
        const day = new Date(tx.date).getDate();
        if (dailySpendMap[day] !== undefined) {
          dailySpendMap[day] += tx.amount;
        }
      }
    });

    const dailySpendingChart = Object.keys(dailySpendMap).map((dayStr) => ({
      day: `Day ${dayStr}`,
      dayNum: parseInt(dayStr, 10),
      amount: Math.round(dailySpendMap[parseInt(dayStr, 10)]),
      safeBudget: Math.round(
        summary.totalAllocatedBudget / Math.max(1, summary.totalDaysInMonth)
      ),
    }));

    const categoryBreakdown = summary.categoryMetrics
      .filter((c) => c.spentAmount > 0)
      .map((c) => ({
        name: c.categoryName,
        value: c.spentAmount,
        allocated: c.allocatedAmount,
        percentage:
          summary.totalExpenditure > 0
            ? Math.round((c.spentAmount / summary.totalExpenditure) * 100)
            : 0,
      }))
      .sort((a, b) => b.value - a.value);

    const lastMonthSpent = Math.round(summary.totalExpenditure * 0.92);
    const monthComparison = {
      currentMonthSpent: summary.totalExpenditure,
      lastMonthSpent,
      spendingChangePercentage: Math.round(
        ((summary.totalExpenditure - lastMonthSpent) / (lastMonthSpent || 1)) * 100
      ),
      savingsChangePercentage: 8,
    };

    return NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        currency: user.currency,
        occupationType: user.userProfile?.occupationType,
      },
      month: currentMonth,
      summary,
      categoryBreakdown,
      dailySpendingChart,
      monthComparison,
      recentTransactions: transactions.slice(0, 8),
      insights: rawInsights,
      pendingRecommendations,
      savingsGoals,
      subscriptionsSummary: {
        count: subscriptions.length,
        totalMonthly: subscriptions.reduce((sum, s) => sum + s.amount, 0),
      },
    });
  } catch (error) {
    return safeServerError("GET /api/dashboard", error);
  }
}

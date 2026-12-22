import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  sanitizeFilename,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `settings:export:${user.id}`,
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    // Complete portability export across all user-owned financial records (Check 12.3)
    const [
      transactions,
      budgets,
      savingsGoals,
      subscriptions,
      notifications,
      incomeSources,
      recurringExpenses,
      paymentSources,
      importedStatements,
      aiInsights,
      aiRecommendations,
      userFeedback,
    ] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: user.id },
        include: { category: { select: { id: true, name: true, type: true } } },
        orderBy: { date: "desc" },
        take: 10_000,
      }),
      prisma.budget.findMany({
        where: { userId: user.id },
        include: {
          allocations: {
            include: { category: { select: { id: true, name: true } } },
          },
        },
        take: 120,
      }),
      prisma.savingsGoal.findMany({ where: { userId: user.id }, take: 200 }),
      prisma.subscription.findMany({ where: { userId: user.id }, take: 200 }),
      prisma.notification.findMany({ where: { userId: user.id }, take: 500 }),
      prisma.incomeSource.findMany({ where: { userId: user.id }, take: 100 }),
      prisma.recurringTransaction.findMany({ where: { userId: user.id }, take: 200 }),
      prisma.paymentSource.findMany({ where: { userId: user.id }, take: 100 }),
      prisma.importedStatement.findMany({ where: { userId: user.id }, take: 200 }),
      prisma.aIInsight.findMany({ where: { userId: user.id }, take: 200 }),
      prisma.aIRecommendation.findMany({ where: { userId: user.id }, take: 200 }),
      prisma.userFeedback.findMany({ where: { userId: user.id }, take: 200 }),
    ]);

    const exportData = {
      exportTimestamp: new Date().toISOString(),
      platform: "Fin-Lit",
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        age: user.age,
        currency: user.currency,
        financialExperience: user.financialExperience,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        profile: user.userProfile,
        financialProfile: user.financialProfile,
      },
      incomeSources,
      transactions,
      budgets,
      savingsGoals,
      subscriptions,
      recurringExpenses,
      paymentSources,
      importedStatements,
      notifications,
      aiInsights,
      aiRecommendations,
      userFeedback,
    };

    await writeAuditLog({
      userId: user.id,
      action: "DATA_EXPORTED",
      entityType: "User",
      entityId: user.id,
      details: { transactionCount: transactions.length },
      ipAddress: ip,
    });

    const safeName = sanitizeFilename(user.fullName, "account");
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="finlit_export_${safeName}_${dateStamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return safeServerError("GET /api/settings/export", error);
  }
}

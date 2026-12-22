import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { DEFAULT_CATEGORIES, getCurrentMonthString } from "@/lib/constants";
import {
  AI_BUDGET_UNLOCK_DAYS,
  getAiBudgetEligibility,
} from "@/lib/financial-engine/ai-budget";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import { onboardingSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const activeUser = await getActiveUser(request);
    if (!activeUser) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `onboarding:post:${activeUser.id}`,
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = onboardingSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const {
      fullName,
      age,
      mobileNumber,
      currency,
      financialExperience,
      occupationType,
      monthlyIncome: incomeVal,
      additionalIncome,
      salaryFrequency,
      occupationDetails,
      detailsJson,
      monthlySavingsTarget,
      savingsTargetType,
      aiConsentGiven,
      savingsGoals,
      commitments,
      budgetPreference,
      customAllocations,
      manualAllocations,
    } = parsed.data;

    // Enforce 30-day (1-month) unlock rule for AI-recommended budgets
    const aiEligibility = getAiBudgetEligibility(activeUser.createdAt);
    if (budgetPreference === "AI_RECOMMENDED" && !aiEligibility.unlocked) {
      return NextResponse.json(
        {
          error: `AI-recommended budget allocation unlocks after ${AI_BUDGET_UNLOCK_DAYS} days of using Fin-Lit so the AI can learn from your spending data. Please configure your initial budget manually.`,
          eligibility: aiEligibility,
        },
        { status: 403 }
      );
    }

    const parsedAge =
      typeof age === "number" ? age : activeUser.age;
    const savingsVal =
      typeof monthlySavingsTarget === "number" && monthlySavingsTarget > 0
        ? monthlySavingsTarget
        : Math.round(incomeVal * 0.2);

    const mergedDetails = detailsJson || occupationDetails || {};
    const mergedAllocations = { ...manualAllocations, ...customAllocations };
    const currentMonth = getCurrentMonthString();
    const discretionaryBudget = Math.max(0, incomeVal - savingsVal);

    // Execute entire onboarding atomically (Check 5.6, 11.2, 12.2)
    const { user, budgetId } = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: activeUser.id },
        data: {
          fullName: fullName || activeUser.fullName,
          age: parsedAge,
          mobileNumber: mobileNumber !== undefined ? mobileNumber : activeUser.mobileNumber,
          currency,
          financialExperience,
          onboardingCompleted: true,
          userProfile: {
            upsert: {
              create: {
                occupationType,
                monthlyIncome: incomeVal,
                additionalIncome,
                salaryFrequency,
                detailsJson: JSON.stringify(mergedDetails),
              },
              update: {
                occupationType,
                monthlyIncome: incomeVal,
                additionalIncome,
                salaryFrequency,
                detailsJson: JSON.stringify(mergedDetails),
              },
            },
          },
          financialProfile: {
            upsert: {
              create: {
                monthlySavingsTarget: savingsVal,
                savingsTargetType,
                savingsPercentage:
                  incomeVal > 0 ? Math.round((savingsVal / incomeVal) * 100) : 20,
                financialHealthScore: 75,
                // Check 12.2: Explicit opt-in only (defaults to false)
                aiConsentGiven: Boolean(aiConsentGiven),
              },
              update: {
                monthlySavingsTarget: savingsVal,
                savingsTargetType,
                savingsPercentage:
                  incomeVal > 0 ? Math.round((savingsVal / incomeVal) * 100) : 20,
                aiConsentGiven: Boolean(aiConsentGiven),
              },
            },
          },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          currency: true,
          onboardingCompleted: true,
        },
      });

      const existingPaymentSource = await tx.paymentSource.findFirst({
        where: { userId: updatedUser.id },
      });
      if (!existingPaymentSource) {
        await tx.paymentSource.create({
          data: {
            userId: updatedUser.id,
            name:
              occupationType === "STUDENT" ? "Paytm Student UPI" : "Google Pay UPI",
            type: "UPI",
            provider: occupationType === "STUDENT" ? "PAYTM" : "GPAY",
            isDefault: true,
          },
        });
      }

      if (savingsGoals.length > 0) {
        await tx.savingsGoal.createMany({
          data: savingsGoals.map((g) => ({
            userId: updatedUser.id,
            name: g.name,
            targetAmount: g.targetAmount,
            currentAmount: g.currentAmount ?? 0,
            category: g.category,
            icon: g.icon || "Target",
            color: g.color || "#83B4FF",
            status: "IN_PROGRESS",
          })),
        });
      }

      if (commitments.length > 0) {
        await tx.recurringTransaction.createMany({
          data: commitments.map((c) => ({
            userId: updatedUser.id,
            name: c.name,
            expectedAmount: c.amount,
            recurrence: c.frequency || c.recurrence || "MONTHLY",
            nextDueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          })),
        });
      }

      let categories = await tx.transactionCategory.findMany({
        where: { isSystemDefault: true },
      });

      if (categories.length === 0) {
        await tx.transactionCategory.createMany({
          data: DEFAULT_CATEGORIES.map((def) => ({
            name: def.name,
            icon: def.icon,
            color: def.color,
            type: "EXPENSE",
            isSystemDefault: true,
            userId: null,
          })),
        });
        categories = await tx.transactionCategory.findMany({
          where: { isSystemDefault: true },
        });
      }

      const budget = await tx.budget.upsert({
        where: { userId_month: { userId: updatedUser.id, month: currentMonth } },
        create: {
          userId: updatedUser.id,
          month: currentMonth,
          totalIncome: incomeVal,
          totalAllocated: discretionaryBudget,
          savingsTarget: savingsVal,
          status: "ACTIVE",
        },
        update: {
          totalIncome: incomeVal,
          totalAllocated: discretionaryBudget,
          savingsTarget: savingsVal,
        },
      });

      let actualTotalAllocated = 0;
      for (const cat of categories) {
        const def = DEFAULT_CATEGORIES.find((d) => d.name === cat.name);
        let allocated = 0;

        const manualVal =
          mergedAllocations[cat.id] !== undefined
            ? mergedAllocations[cat.id]
            : mergedAllocations[cat.name];

        if (budgetPreference === "MANUAL") {
          allocated =
            manualVal !== undefined ? Math.max(0, Math.round(manualVal)) : 0;
        } else if (def) {
          const pct =
            occupationType === "STUDENT"
              ? def.suggestedPercentage.student
              : def.suggestedPercentage.professional;
          allocated = Math.round((discretionaryBudget * pct) / 100);
        }

        actualTotalAllocated += allocated;

        await tx.budgetAllocation.upsert({
          where: {
            budgetId_categoryId: { budgetId: budget.id, categoryId: cat.id },
          },
          create: {
            budgetId: budget.id,
            categoryId: cat.id,
            allocatedAmount: allocated,
            spentAmount: 0,
          },
          update: {
            allocatedAmount: allocated,
          },
        });
      }

      await tx.budget.update({
        where: { id: budget.id },
        data: { totalAllocated: actualTotalAllocated },
      });

      await tx.notification.create({
        data: {
          userId: updatedUser.id,
          title: `Welcome to Fin-Lit, ${updatedUser.fullName}!`,
          message: `Your ${currentMonth} budget of ₹${discretionaryBudget.toLocaleString("en-IN")} is live with a ₹${savingsVal.toLocaleString("en-IN")} savings target.`,
          type: "DAILY_SUMMARY",
          priority: "MEDIUM",
        },
      });

      return { user: updatedUser, budgetId: budget.id };
    });

    await writeAuditLog({
      userId: user.id,
      action: "ONBOARDING_COMPLETED",
      entityType: "User",
      entityId: user.id,
      details: { aiConsentGiven: Boolean(aiConsentGiven) },
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      user,
      budgetId,
    });
  } catch (error) {
    return safeServerError("POST /api/onboarding", error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { DEFAULT_CATEGORIES, getCurrentMonthString } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const activeUser = await getActiveUser(request);
    if (!activeUser) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const {
      // Step 1: Personal
      fullName,
      age,
      mobileNumber,
      currency = "INR",
      financialExperience = "BEGINNER",

      // Step 2: Occupation
      occupationType = "WORKING_PROFESSIONAL",
      monthlyIncome,
      additionalIncome = 0,
      salaryFrequency = "MONTHLY",
      occupationDetails = {},

      // Step 3: Savings Target & Goals
      monthlySavingsTarget,
      savingsTargetType = "PERCENTAGE",
      savingsGoals = [],

      // Step 4: Fixed commitments
      commitments = [],

      // Step 5: Budget
      budgetPreference = "AI_RECOMMENDED",
      customAllocations = {},
    } = body;

    if (!monthlyIncome) {
      return NextResponse.json(
        { error: "Monthly income or allowance is required." },
        { status: 400 }
      );
    }

    const incomeVal = parseFloat(monthlyIncome);
    const savingsVal =
      parseFloat(monthlySavingsTarget) || Math.round(incomeVal * 0.2);

    // 1. Update Authenticated User & upsert UserProfile / FinancialProfile
    const user = await prisma.user.update({
      where: { id: activeUser.id },
      data: {
        fullName: fullName ? fullName.trim() : activeUser.fullName,
        age: age ? parseInt(age) : activeUser.age,
        mobileNumber: mobileNumber || activeUser.mobileNumber,
        currency,
        financialExperience,
        onboardingCompleted: true,
        userProfile: {
          upsert: {
            create: {
              occupationType,
              monthlyIncome: incomeVal,
              additionalIncome: parseFloat(additionalIncome) || 0,
              salaryFrequency,
              detailsJson: JSON.stringify(occupationDetails),
            },
            update: {
              occupationType,
              monthlyIncome: incomeVal,
              additionalIncome: parseFloat(additionalIncome) || 0,
              salaryFrequency,
              detailsJson: JSON.stringify(occupationDetails),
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
              aiConsentGiven: true,
            },
            update: {
              monthlySavingsTarget: savingsVal,
              savingsTargetType,
              savingsPercentage:
                incomeVal > 0 ? Math.round((savingsVal / incomeVal) * 100) : 20,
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

    // 2. Ensure Default Payment Source exists
    const existingPaymentSource = await prisma.paymentSource.findFirst({
      where: { userId: user.id },
    });
    if (!existingPaymentSource) {
      await prisma.paymentSource.create({
        data: {
          userId: user.id,
          name:
            occupationType === "STUDENT" ? "Paytm Student UPI" : "Google Pay UPI",
          type: "UPI",
          provider: occupationType === "STUDENT" ? "PAYTM" : "GPAY",
          isDefault: true,
        },
      });
    }

    // 3. Create Savings Goals
    if (Array.isArray(savingsGoals) && savingsGoals.length > 0) {
      for (const goal of savingsGoals) {
        if (goal.name && goal.targetAmount) {
          await prisma.savingsGoal.create({
            data: {
              userId: user.id,
              name: goal.name,
              targetAmount: parseFloat(goal.targetAmount),
              currentAmount: parseFloat(goal.currentAmount || 0),
              category: goal.category || "OTHER",
              icon: goal.icon || "Target",
              color: goal.color || "#83B4FF",
              status: "IN_PROGRESS",
            },
          });
        }
      }
    }

    // 4. Create Commitments / Recurring
    if (Array.isArray(commitments)) {
      for (const com of commitments) {
        if (com.name && com.amount) {
          await prisma.recurringTransaction.create({
            data: {
              userId: user.id,
              name: com.name,
              expectedAmount: parseFloat(com.amount),
              recurrence: com.frequency || "MONTHLY",
              nextDueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
            },
          });
        }
      }
    }

    // 5. Ensure system default categories exist (self-healing for fresh databases)
    let categories = await prisma.transactionCategory.findMany({
      where: { isSystemDefault: true },
    });

    if (categories.length === 0) {
      for (const def of DEFAULT_CATEGORIES) {
        await prisma.transactionCategory.create({
          data: {
            name: def.name,
            icon: def.icon,
            color: def.color,
            type: "EXPENSE",
            isSystemDefault: true,
            userId: null,
          },
        });
      }
      categories = await prisma.transactionCategory.findMany({
        where: { isSystemDefault: true },
      });
    }

    // 6. Upsert Active Budget & Initial Allocations
    const currentMonth = getCurrentMonthString();
    const discretionaryBudget = Math.max(0, incomeVal - savingsVal);

    const budget = await prisma.budget.upsert({
      where: { userId_month: { userId: user.id, month: currentMonth } },
      create: {
        userId: user.id,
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

    for (const cat of categories) {
      const def = DEFAULT_CATEGORIES.find((d) => d.name === cat.name);
      let allocated = 0;

      if (budgetPreference === "MANUAL" && customAllocations[cat.id]) {
        allocated = parseFloat(customAllocations[cat.id]) || 0;
      } else if (def) {
        const pct =
          occupationType === "STUDENT"
            ? def.suggestedPercentage.student
            : def.suggestedPercentage.professional;
        allocated = Math.round((discretionaryBudget * pct) / 100);
      }

      await prisma.budgetAllocation.upsert({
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

    // 7. Create Welcome Notification
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: `Welcome to Fin-Lit, ${user.fullName}!`,
        message: `Your ${currentMonth} budget of ₹${discretionaryBudget.toLocaleString("en-IN")} is live with a ₹${savingsVal.toLocaleString("en-IN")} savings target.`,
        type: "DAILY_SUMMARY",
        priority: "MEDIUM",
      },
    });

    return NextResponse.json({
      success: true,
      user,
      budgetId: budget.id,
    });
  } catch (error: any) {
    console.error("Onboarding error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to complete onboarding." },
      { status: 500 }
    );
  }
}

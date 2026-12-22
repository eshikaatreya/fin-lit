import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { getCurrentMonthString } from "@/lib/constants";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import {
  categoryCreateSchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const categories = await prisma.transactionCategory.findMany({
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
      orderBy: { name: "asc" },
      take: 100,
    });

    return NextResponse.json({ categories });
  } catch (error) {
    return safeServerError("GET /api/categories", error);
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
      key: `categories:post:${user.id}`,
      limit: 30,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = categoryCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { name, icon, color, type, allocatedAmount, initialAllocation } =
      parsed.data;
    const allocAmount = initialAllocation ?? allocatedAmount ?? 0;
    const currentMonth = getCurrentMonthString();

    const category = await prisma.$transaction(async (tx) => {
      const created = await tx.transactionCategory.create({
        data: {
          userId: user.id,
          name,
          icon,
          color,
          type,
          isSystemDefault: false,
        },
        select: {
          id: true,
          name: true,
          icon: true,
          color: true,
          type: true,
          isSystemDefault: true,
        },
      });

      // Always ensure a BudgetAllocation exists for the current month so the custom category appears on /budgets
      const budget = await tx.budget.upsert({
        where: { userId_month: { userId: user.id, month: currentMonth } },
        create: {
          userId: user.id,
          month: currentMonth,
          totalIncome: user.userProfile?.monthlyIncome || 50000,
          totalAllocated: allocAmount,
          savingsTarget: user.financialProfile?.monthlySavingsTarget || 10000,
          status: "ACTIVE",
        },
        update: allocAmount > 0 ? { totalAllocated: { increment: allocAmount } } : {},
      });

      await tx.budgetAllocation.create({
        data: {
          budgetId: budget.id,
          categoryId: created.id,
          allocatedAmount: allocAmount,
          spentAmount: 0,
        },
      });

      return created;
    });

    await writeAuditLog({
      userId: user.id,
      action: "CREATE_CATEGORY",
      entityType: "TransactionCategory",
      entityId: category.id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, category });
  } catch (error) {
    return safeServerError("POST /api/categories", error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      return NextResponse.json(
        { error: "Valid category ID is required." },
        { status: 400 }
      );
    }

    const currentMonth = getCurrentMonthString();

    const deleted = await prisma.$transaction(async (tx) => {
      const category = await tx.transactionCategory.findFirst({
        where: { id, userId: user.id, isSystemDefault: false },
      });

      if (!category) return null;

      const fallback =
        (await tx.transactionCategory.findFirst({
          where: { isSystemDefault: true, name: "Miscellaneous" },
        })) ||
        (await tx.transactionCategory.findFirst({
          where: { isSystemDefault: true },
        }));

      if (fallback) {
        await tx.transaction.updateMany({
          where: { userId: user.id, categoryId: category.id },
          data: { categoryId: fallback.id },
        });
      }

      const budget = await tx.budget.findUnique({
        where: { userId_month: { userId: user.id, month: currentMonth } },
        include: { allocations: { where: { categoryId: category.id } } },
      });

      if (budget && budget.allocations[0]) {
        await tx.budget.update({
          where: { id: budget.id },
          data: {
            totalAllocated: Math.max(
              0,
              budget.totalAllocated - budget.allocations[0].allocatedAmount
            ),
          },
        });
      }

      await tx.transactionCategory.delete({ where: { id: category.id } });
      return category;
    });

    if (!deleted) {
      return NextResponse.json(
        {
          error:
            "Custom category not found (system default categories cannot be deleted).",
        },
        { status: 404 }
      );
    }

    await writeAuditLog({
      userId: user.id,
      action: "DELETE_CATEGORY",
      entityType: "TransactionCategory",
      entityId: deleted.id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return safeServerError("DELETE /api/categories", error);
  }
}

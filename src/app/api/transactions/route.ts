import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { predictTransactionCategory } from "@/lib/ai/categorizer";
import { getCurrentMonthString } from "@/lib/constants";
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
  transactionCreateSchema,
  transactionUpdateSchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category")?.slice(0, 80);
    const paymentMethod = searchParams.get("paymentMethod")?.slice(0, 30);
    const type = searchParams.get("type")?.slice(0, 20);
    const search = searchParams.get("search")?.trim().slice(0, 120);
    const dateFromRaw = searchParams.get("dateFrom");
    const dateToRaw = searchParams.get("dateTo");

    // Strict bounded pagination (Check 6.4 & 5.1)
    const rawLimit = Number(searchParams.get("limit") || "50");
    const rawOffset = Number(searchParams.get("offset") || "0");
    const limit = Number.isFinite(rawLimit)
      ? Math.min(100, Math.max(1, Math.trunc(rawLimit)))
      : 50;
    const offset = Number.isFinite(rawOffset)
      ? Math.max(0, Math.trunc(rawOffset))
      : 0;

    const where: any = { userId: user.id };

    if (category && category !== "ALL") {
      where.category = { name: category };
    }

    if (paymentMethod && paymentMethod !== "ALL") {
      where.paymentMethod = paymentMethod;
    }

    if (type && type !== "ALL") {
      where.type = type;
    }

    if (search) {
      where.OR = [
        { merchant: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { referenceId: { contains: search, mode: "insensitive" } },
      ];
    }

    if (dateFromRaw || dateToRaw) {
      where.date = {};
      if (dateFromRaw) {
        const dFrom = new Date(dateFromRaw);
        if (Number.isNaN(dFrom.getTime())) {
          return NextResponse.json({ error: "Invalid dateFrom parameter." }, { status: 400 });
        }
        where.date.gte = dFrom;
      }
      if (dateToRaw) {
        const dTo = new Date(dateToRaw);
        if (Number.isNaN(dTo.getTime())) {
          return NextResponse.json({ error: "Invalid dateTo parameter." }, { status: 400 });
        }
        where.date.lte = dTo;
      }
    }

    const [transactions, totalCount] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          category: {
            select: { id: true, name: true, icon: true, color: true, type: true },
          },
          paymentSource: {
            select: { id: true, name: true, type: true, provider: true },
          },
        },
        orderBy: { date: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.transaction.count({ where }),
    ]);

    return NextResponse.json({
      transactions,
      totalCount,
      limit,
      offset,
    });
  } catch (error) {
    return safeServerError("GET /api/transactions", error);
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
      key: `tx:post:${user.id}`,
      limit: 120,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = transactionCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const {
      amount: parsedAmount,
      type,
      merchant,
      description,
      categoryId: providedCategoryId,
      categoryName,
      paymentMethod,
      date,
      notes,
      isRecurring,
      userConfirmedCategory,
    } = parsed.data;

    const txDate = date ? new Date(date) : new Date();

    // Verify category ownership strictly (IDOR Fix — Check 3.1)
    let targetCategoryId: string | undefined;
    let aiSuggestedCat = "";

    if (providedCategoryId) {
      const ownedCat = await resolveOwnedCategory(providedCategoryId, user.id);
      if (!ownedCat) {
        return NextResponse.json(
          { error: "Selected category not found." },
          { status: 400 }
        );
      }
      targetCategoryId = ownedCat.id;
    } else if (categoryName) {
      const namedCat = await prisma.transactionCategory.findFirst({
        where: {
          name: { equals: categoryName, mode: "insensitive" },
          OR: [{ isSystemDefault: true }, { userId: user.id }],
        },
      });
      if (namedCat) targetCategoryId = namedCat.id;
    }

    if (!targetCategoryId) {
      const prediction = predictTransactionCategory(
        merchant,
        description || "",
        parsedAmount
      );
      aiSuggestedCat = prediction.suggestedCategory;

      const matchedCat = await prisma.transactionCategory.findFirst({
        where: {
          name: prediction.suggestedCategory,
          OR: [{ isSystemDefault: true }, { userId: user.id }],
        },
      });
      if (matchedCat) {
        targetCategoryId = matchedCat.id;
      }
    }

    if (!targetCategoryId) {
      const miscCat = await prisma.transactionCategory.findFirst({
        where: {
          name: "Miscellaneous",
          OR: [{ isSystemDefault: true }, { userId: user.id }],
        },
      });
      targetCategoryId = miscCat?.id;
    }

    if (!targetCategoryId) {
      return NextResponse.json(
        { error: "No valid category available. Please create a category first." },
        { status: 400 }
      );
    }

    const referenceId = `UPI/${crypto.randomInt(100_000_000_000, 999_999_999_999)}/CR`;
    const currentMonth = getCurrentMonthString(txDate);

    // Atomic transaction creation + budget spent increment (Check 5.6)
    const transaction = await prisma.$transaction(async (tx) => {
      const created = await tx.transaction.create({
        data: {
          userId: user.id,
          amount: parsedAmount,
          type,
          date: txDate,
          merchant,
          description: description || "",
          categoryId: targetCategoryId!,
          paymentMethod,
          referenceId,
          status: "COMPLETED",
          isRecurring: Boolean(isRecurring),
          aiSuggestedCategory: aiSuggestedCat,
          userConfirmedCategory: Boolean(userConfirmedCategory),
          notes: notes || "",
        },
        include: {
          category: {
            select: { id: true, name: true, icon: true, color: true, type: true },
          },
        },
      });

      if (type === "EXPENSE") {
        const budget = await tx.budget.findUnique({
          where: {
            userId_month: {
              userId: user.id,
              month: currentMonth,
            },
          },
          include: {
            allocations: {
              where: { categoryId: targetCategoryId! },
            },
          },
        });

        if (budget) {
          const allocation = budget.allocations[0];
          if (allocation) {
            const updatedAlloc = await tx.budgetAllocation.update({
              where: { id: allocation.id },
              data: { spentAmount: { increment: parsedAmount } },
            });

            const thresholdLimit =
              (updatedAlloc.allocatedAmount * updatedAlloc.alertThreshold) / 100;
            if (updatedAlloc.spentAmount >= thresholdLimit) {
              await tx.notification.create({
                data: {
                  userId: user.id,
                  title: `Budget Alert: ${created.category.name}`,
                  message: `You have spent ₹${Math.round(updatedAlloc.spentAmount).toLocaleString("en-IN")} of your ₹${Math.round(updatedAlloc.allocatedAmount).toLocaleString("en-IN")} allocation.`,
                  type: "BUDGET_ALERT",
                  priority:
                    updatedAlloc.spentAmount > updatedAlloc.allocatedAmount
                      ? "HIGH"
                      : "MEDIUM",
                },
              });
            }
          }

          await tx.budget.update({
            where: { id: budget.id },
            data: { totalSpent: { increment: parsedAmount } },
          });
        }
      }

      return created;
    });

    await writeAuditLog({
      userId: user.id,
      action: "CREATE_TRANSACTION",
      entityType: "Transaction",
      entityId: transaction.id,
      details: { type, amount: parsedAmount },
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, transaction });
  } catch (error) {
    return safeServerError("POST /api/transactions", error);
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
        { error: "Valid transaction ID required." },
        { status: 400 }
      );
    }

    const deleted = await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { id, userId: user.id },
      });
      if (!existing) return null;

      await tx.transaction.delete({ where: { id: existing.id } });

      if (existing.type === "EXPENSE") {
        const currentMonth = getCurrentMonthString(new Date(existing.date));
        const budget = await tx.budget.findUnique({
          where: {
            userId_month: {
              userId: user.id,
              month: currentMonth,
            },
          },
          include: {
            allocations: {
              where: { categoryId: existing.categoryId },
            },
          },
        });

        if (budget) {
          const alloc = budget.allocations[0];
          if (alloc) {
            await tx.budgetAllocation.update({
              where: { id: alloc.id },
              data: { spentAmount: Math.max(0, alloc.spentAmount - existing.amount) },
            });
          }
          await tx.budget.update({
            where: { id: budget.id },
            data: { totalSpent: Math.max(0, budget.totalSpent - existing.amount) },
          });
        }
      }

      return existing;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "Transaction not found." },
        { status: 404 }
      );
    }

    await writeAuditLog({
      userId: user.id,
      action: "DELETE_TRANSACTION",
      entityType: "Transaction",
      entityId: deleted.id,
      details: { amount: deleted.amount, type: deleted.type },
      ipAddress: ip,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return safeServerError("DELETE /api/transactions", error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const rawBody = await request.json().catch(() => null);
    const parsed = transactionUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const {
      id,
      amount,
      type,
      merchant,
      description,
      categoryId,
      categoryName,
      paymentMethod,
      date,
      notes,
    } = parsed.data;

    const existing = await prisma.transaction.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Transaction not found." },
        { status: 404 }
      );
    }

    let nextCategoryId = existing.categoryId;
    if (categoryId) {
      const ownedCat = await resolveOwnedCategory(categoryId, user.id);
      if (!ownedCat) {
        return NextResponse.json(
          { error: "Selected category not found." },
          { status: 400 }
        );
      }
      nextCategoryId = ownedCat.id;
    } else if (categoryName) {
      const cat = await prisma.transactionCategory.findFirst({
        where: {
          name: { equals: categoryName, mode: "insensitive" },
          OR: [{ isSystemDefault: true }, { userId: user.id }],
        },
      });
      if (cat) nextCategoryId = cat.id;
    }

    const parsedAmount = amount ?? existing.amount;
    const nextType = type || existing.type;
    const nextDate = date ? new Date(date) : existing.date;

    const updated = await prisma.$transaction(async (tx) => {
      if (existing.type === "EXPENSE") {
        const oldMonth = getCurrentMonthString(new Date(existing.date));
        const oldBudget = await tx.budget.findUnique({
          where: { userId_month: { userId: user.id, month: oldMonth } },
          include: { allocations: { where: { categoryId: existing.categoryId } } },
        });
        if (oldBudget) {
          if (oldBudget.allocations[0]) {
            await tx.budgetAllocation.update({
              where: { id: oldBudget.allocations[0].id },
              data: {
                spentAmount: Math.max(
                  0,
                  oldBudget.allocations[0].spentAmount - existing.amount
                ),
              },
            });
          }
          await tx.budget.update({
            where: { id: oldBudget.id },
            data: { totalSpent: Math.max(0, oldBudget.totalSpent - existing.amount) },
          });
        }
      }

      const nextTx = await tx.transaction.update({
        where: { id: existing.id },
        data: {
          amount: parsedAmount,
          type: nextType,
          merchant: merchant !== undefined ? merchant : existing.merchant,
          description: description !== undefined ? description : existing.description,
          categoryId: nextCategoryId,
          paymentMethod: paymentMethod || existing.paymentMethod,
          date: nextDate,
          notes: notes !== undefined ? notes : existing.notes,
        },
        include: {
          category: {
            select: { id: true, name: true, icon: true, color: true, type: true },
          },
          paymentSource: {
            select: { id: true, name: true, type: true, provider: true },
          },
        },
      });

      if (nextType === "EXPENSE") {
        const newMonth = getCurrentMonthString(nextDate);
        const newBudget = await tx.budget.findUnique({
          where: { userId_month: { userId: user.id, month: newMonth } },
          include: { allocations: { where: { categoryId: nextCategoryId } } },
        });
        if (newBudget) {
          if (newBudget.allocations[0]) {
            await tx.budgetAllocation.update({
              where: { id: newBudget.allocations[0].id },
              data: { spentAmount: { increment: parsedAmount } },
            });
          }
          await tx.budget.update({
            where: { id: newBudget.id },
            data: { totalSpent: { increment: parsedAmount } },
          });
        }
      }

      return nextTx;
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_TRANSACTION",
      entityType: "Transaction",
      entityId: updated.id,
      details: { amount: parsedAmount, type: nextType },
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, transaction: updated });
  } catch (error) {
    return safeServerError("PUT /api/transactions", error);
  }
}

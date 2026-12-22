import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { parseBankStatementCSV } from "@/lib/passbook/statement-importer";
import { getCurrentMonthString } from "@/lib/constants";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import { importCsvSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `tx:import:${user.id}`,
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsedBody = importCsvSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return validationErrorResponse(parsedBody.error);
    }

    const { csvContent, filename } = parsedBody.data;

    // 1. Fetch existing idempotency keys for this user only
    const existingTx = await prisma.transaction.findMany({
      where: { userId: user.id, idempotencyKey: { not: null } },
      select: { idempotencyKey: true },
      take: 25_000,
    });
    const existingKeys = new Set(
      existingTx.map((t) => t.idempotencyKey).filter(Boolean) as string[]
    );

    // 2. Parse CSV with strict size/row bounds, SHA-256 keys, and formula neutralization
    const parsed = parseBankStatementCSV(csvContent, user.id, existingKeys);

    if (parsed.validRows.length === 0) {
      return NextResponse.json({
        success: false,
        importedCount: 0,
        duplicatesCount: parsed.duplicatesCount,
        errors: parsed.errors.length
          ? parsed.errors.slice(0, 20)
          : ["No new valid transactions found."],
      });
    }

    // 3. Scope categories strictly to system defaults + this user's own categories (IDOR Fix — Check 3.1)
    const categories = await prisma.transactionCategory.findMany({
      where: {
        OR: [{ isSystemDefault: true }, { userId: user.id }],
      },
      select: { id: true, name: true },
    });
    const catMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
    const defaultCatId = catMap.get("miscellaneous") || categories[0]?.id;

    if (!defaultCatId) {
      return NextResponse.json(
        { error: "Categories are not initialized yet." },
        { status: 400 }
      );
    }

    // 4. Batched atomic insert + monthly budget recalculation (Check 5.6 & 11.2)
    const rowsToInsert = parsed.validRows.map((row) => ({
      userId: user.id,
      amount: row.amount,
      type: row.type,
      date: row.date,
      merchant: row.merchant,
      description: row.description,
      categoryId: catMap.get(row.suggestedCategory.toLowerCase()) || defaultCatId,
      paymentMethod: row.paymentMethod,
      referenceId: row.referenceId,
      idempotencyKey: row.idempotencyKey,
      status: "COMPLETED",
      aiSuggestedCategory: row.suggestedCategory,
      userConfirmedCategory: true,
    }));

    const importedCount = await prisma.$transaction(async (tx) => {
      const batch = await tx.transaction.createMany({
        data: rowsToInsert,
        skipDuplicates: true,
      });

      // Update affected monthly budgets for inserted expenses
      const expenseByMonthCat = new Map<string, Map<string, number>>();
      for (const r of rowsToInsert) {
        if (r.type !== "EXPENSE") continue;
        const m = getCurrentMonthString(r.date);
        if (!expenseByMonthCat.has(m)) expenseByMonthCat.set(m, new Map());
        const catTotals = expenseByMonthCat.get(m)!;
        catTotals.set(r.categoryId, (catTotals.get(r.categoryId) || 0) + r.amount);
      }

      for (const [month, catTotals] of Array.from(expenseByMonthCat.entries())) {
        const budget = await tx.budget.findUnique({
          where: { userId_month: { userId: user.id, month } },
          include: { allocations: true },
        });
        if (!budget) continue;

        let monthTotalDelta = 0;
        for (const [catId, delta] of Array.from(catTotals.entries())) {
          monthTotalDelta += delta;
          const alloc = budget.allocations.find((a) => a.categoryId === catId);
          if (alloc) {
            await tx.budgetAllocation.update({
              where: { id: alloc.id },
              data: { spentAmount: { increment: delta } },
            });
          }
        }
        if (monthTotalDelta > 0) {
          await tx.budget.update({
            where: { id: budget.id },
            data: { totalSpent: { increment: monthTotalDelta } },
          });
        }
      }

      await tx.importedStatement.create({
        data: {
          userId: user.id,
          filename,
          sourceFormat: "CSV",
          importedCount: batch.count,
          duplicateCount: parsed.duplicatesCount,
        },
      });

      return batch.count;
    });

    await writeAuditLog({
      userId: user.id,
      action: "IMPORT_STATEMENT",
      entityType: "ImportedStatement",
      details: { importedCount, duplicatesCount: parsed.duplicatesCount },
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      importedCount,
      duplicatesCount: parsed.duplicatesCount,
      errors: parsed.errors.slice(0, 20),
    });
  } catch (error) {
    return safeServerError("POST /api/transactions/import", error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { generateRandomUPITransaction } from "@/lib/passbook/simulator";
import {
  assertSameOrigin,
  checkRateLimit,
  isProductionEnvironment,
  rateLimitExceededResponse,
  safeServerError,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    // Check 3.6: Disable synthetic transaction simulation in production unless explicitly enabled
    if (isProductionEnvironment()) {
      return NextResponse.json(
        { error: "Transaction simulator is disabled in production." },
        { status: 403 }
      );
    }

    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const limit = await checkRateLimit({
      key: `tx:simulate:${user.id}`,
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const sim = generateRandomUPITransaction(user.id);

    // Scope category lookup strictly to system defaults + current user (Check 3.1)
    const category = await prisma.transactionCategory.findFirst({
      where: {
        name: sim.aiSuggestedCategory,
        OR: [{ isSystemDefault: true }, { userId: user.id }],
      },
    });
    const fallbackCategory = await prisma.transactionCategory.findFirst({
      where: { OR: [{ isSystemDefault: true }, { userId: user.id }] },
    });

    if (!category && !fallbackCategory) {
      return NextResponse.json(
        { error: "No transaction categories available." },
        { status: 400 }
      );
    }

    const created = await prisma.transaction.create({
      data: {
        userId: user.id,
        amount: sim.amount,
        type: sim.type,
        date: sim.date,
        merchant: sim.merchant,
        description: sim.description,
        categoryId: (category || fallbackCategory)!.id,
        paymentMethod: sim.paymentMethod,
        referenceId: sim.referenceId,
        idempotencyKey: sim.idempotencyKey,
        status: sim.status,
        aiSuggestedCategory: sim.aiSuggestedCategory,
        userConfirmedCategory: true,
      },
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true, type: true },
        },
      },
    });

    return NextResponse.json({ success: true, transaction: created });
  } catch (error) {
    return safeServerError("POST /api/transactions/simulate", error);
  }
}

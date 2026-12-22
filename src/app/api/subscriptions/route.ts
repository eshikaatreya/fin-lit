import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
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
  subscriptionCreateSchema,
  subscriptionUpdateSchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const subscriptions = await prisma.subscription.findMany({
      where: { userId: user.id },
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true },
        },
      },
      orderBy: { nextBillingDate: "asc" },
      take: 200,
    });

    const totalMonthly = subscriptions
      .filter((s) => s.status === "ACTIVE")
      .reduce((sum, s) => {
        if (s.billingCycle === "ANNUAL") return sum + s.amount / 12;
        if (s.billingCycle === "QUARTERLY") return sum + s.amount / 3;
        return sum + s.amount;
      }, 0);

    return NextResponse.json({
      subscriptions,
      totalMonthly: Math.round(totalMonthly),
      activeCount: subscriptions.filter((s) => s.status === "ACTIVE").length,
    });
  } catch (error) {
    return safeServerError("GET /api/subscriptions", error);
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
      key: `subs:post:${user.id}`,
      limit: 60,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = subscriptionCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const {
      name,
      amount,
      billingCycle,
      nextBillingDate,
      paymentMethod,
      categoryId,
      notes,
    } = parsed.data;

    // IDOR Fix (Check 3.1): Validate category ownership before linking
    let validCategoryId: string | null = null;
    if (categoryId) {
      const owned = await resolveOwnedCategory(categoryId, user.id);
      if (!owned) {
        return NextResponse.json(
          { error: "Selected category not found." },
          { status: 400 }
        );
      }
      validCategoryId = owned.id;
    }

    const created = await prisma.subscription.create({
      data: {
        userId: user.id,
        name,
        amount,
        billingCycle,
        nextBillingDate: nextBillingDate ? new Date(nextBillingDate) : new Date(),
        paymentMethod,
        categoryId: validCategoryId,
        status: "ACTIVE",
        notes: notes || "",
      },
      include: {
        category: { select: { id: true, name: true, icon: true, color: true } },
      },
    });

    await writeAuditLog({
      userId: user.id,
      action: "CREATE_SUBSCRIPTION",
      entityType: "Subscription",
      entityId: created.id,
      details: { amount },
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, subscription: created });
  } catch (error) {
    return safeServerError("POST /api/subscriptions", error);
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
    const parsed = subscriptionUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { id, name, amount, billingCycle, nextBillingDate, paymentMethod, status, notes } =
      parsed.data;

    const existing = await prisma.subscription.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Subscription not found." },
        { status: 404 }
      );
    }

    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name;
    if (amount !== undefined) {
      if (amount !== existing.amount) {
        data.lastPriceChange = existing.amount;
      }
      data.amount = amount;
    }
    if (billingCycle !== undefined) data.billingCycle = billingCycle;
    if (nextBillingDate !== undefined) data.nextBillingDate = new Date(nextBillingDate);
    if (paymentMethod !== undefined) data.paymentMethod = paymentMethod;
    if (status !== undefined) data.status = status;
    if (notes !== undefined) data.notes = notes;

    const updated = await prisma.subscription.update({
      where: { id: existing.id },
      data,
      include: {
        category: { select: { id: true, name: true, icon: true, color: true } },
      },
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_SUBSCRIPTION",
      entityType: "Subscription",
      entityId: updated.id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, subscription: updated });
  } catch (error) {
    return safeServerError("PUT /api/subscriptions", error);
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
        { error: "Valid subscription ID required." },
        { status: 400 }
      );
    }

    const result = await prisma.subscription.deleteMany({
      where: { id, userId: user.id },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Subscription not found." },
        { status: 404 }
      );
    }

    await writeAuditLog({
      userId: user.id,
      action: "DELETE_SUBSCRIPTION",
      entityType: "Subscription",
      entityId: id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return safeServerError("DELETE /api/subscriptions", error);
  }
}

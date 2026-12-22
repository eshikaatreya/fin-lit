import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import {
  savingsGoalCreateSchema,
  savingsGoalUpdateSchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const goals = await prisma.savingsGoal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
    const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);

    return NextResponse.json({
      goals,
      totalTarget,
      totalSaved,
      overallProgress:
        totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0,
    });
  } catch (error) {
    return safeServerError("GET /api/savings-goals", error);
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
      key: `goals:post:${user.id}`,
      limit: 60,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = savingsGoalCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { name, targetAmount, currentAmount, deadline, category, icon, color } =
      parsed.data;

    const goal = await prisma.savingsGoal.create({
      data: {
        userId: user.id,
        name,
        targetAmount,
        currentAmount,
        deadline: deadline ? new Date(deadline) : null,
        category,
        icon,
        color,
        status: currentAmount >= targetAmount ? "COMPLETED" : "IN_PROGRESS",
      },
    });

    await writeAuditLog({
      userId: user.id,
      action: "CREATE_SAVINGS_GOAL",
      entityType: "SavingsGoal",
      entityId: goal.id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, goal });
  } catch (error) {
    return safeServerError("POST /api/savings-goals", error);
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
    const parsed = savingsGoalUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { id, addAmount, name, targetAmount, currentAmount, category, deadline } =
      parsed.data;

    const updatedGoal = await prisma.$transaction(async (tx) => {
      const goal = await tx.savingsGoal.findFirst({
        where: { id, userId: user.id },
      });
      if (!goal) return null;

      // Mode A: Atomic fund deposit (prevents lost-update races — Check 5.6)
      if (addAmount !== undefined) {
        const incremented = await tx.savingsGoal.update({
          where: { id: goal.id },
          data: { currentAmount: { increment: addAmount } },
        });
        const isCompleted = incremented.currentAmount >= incremented.targetAmount;
        const finalGoal =
          isCompleted && incremented.status !== "COMPLETED"
            ? await tx.savingsGoal.update({
                where: { id: goal.id },
                data: { status: "COMPLETED" },
              })
            : incremented;

        if (isCompleted && goal.status !== "COMPLETED") {
          await tx.notification.create({
            data: {
              userId: user.id,
              title: `Goal Achieved: ${goal.name}!`,
              message: `Congratulations! You've hit your target of ₹${goal.targetAmount.toLocaleString("en-IN")}.`,
              type: "SAVINGS_ACHIEVEMENT",
              priority: "HIGH",
            },
          });
        }
        return finalGoal;
      }

      // Mode B: Edit metadata
      const nextTarget = targetAmount ?? goal.targetAmount;
      const nextCurrent = currentAmount ?? goal.currentAmount;

      return tx.savingsGoal.update({
        where: { id: goal.id },
        data: {
          name: name ?? goal.name,
          targetAmount: nextTarget,
          currentAmount: nextCurrent,
          category: category ?? goal.category,
          deadline:
            deadline !== undefined
              ? deadline
                ? new Date(deadline)
                : null
              : goal.deadline,
          status: nextCurrent >= nextTarget ? "COMPLETED" : "IN_PROGRESS",
        },
      });
    });

    if (!updatedGoal) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_SAVINGS_GOAL",
      entityType: "SavingsGoal",
      entityId: updatedGoal.id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, goal: updatedGoal });
  } catch (error) {
    return safeServerError("PUT /api/savings-goals", error);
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
      return NextResponse.json({ error: "Valid goal ID required." }, { status: 400 });
    }

    const result = await prisma.savingsGoal.deleteMany({
      where: { id, userId: user.id },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    await writeAuditLog({
      userId: user.id,
      action: "DELETE_SAVINGS_GOAL",
      entityType: "SavingsGoal",
      entityId: id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return safeServerError("DELETE /api/savings-goals", error);
  }
}

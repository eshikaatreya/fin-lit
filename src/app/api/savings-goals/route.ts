import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const goals = await prisma.savingsGoal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
    const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);

    return NextResponse.json({
      goals,
      totalTarget,
      totalSaved,
      overallProgress: totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      name,
      targetAmount,
      currentAmount = 0,
      deadline,
      category = "OTHER",
      icon = "Target",
      color = "#83B4FF",
    } = body;

    const parsedTarget = parseFloat(targetAmount);
    if (!name || isNaN(parsedTarget) || parsedTarget <= 0) {
      return NextResponse.json({ error: "Valid name and target amount are required." }, { status: 400 });
    }

    const goal = await prisma.savingsGoal.create({
      data: {
        userId: user.id,
        name: name.trim(),
        targetAmount: parsedTarget,
        currentAmount: parseFloat(currentAmount) || 0,
        deadline: deadline ? new Date(deadline) : null,
        category,
        icon,
        color,
        status: "IN_PROGRESS",
      },
    });

    return NextResponse.json({ success: true, goal });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, addAmount, name, targetAmount, currentAmount, category, deadline } = body;

    if (!id) {
      return NextResponse.json({ error: "Goal ID required." }, { status: 400 });
    }

    const goal = await prisma.savingsGoal.findFirst({
      where: { id, userId: user.id },
    });
    if (!goal) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    // Mode A: Quick deposit funds
    if (addAmount !== undefined) {
      const parsedAdd = parseFloat(addAmount);
      if (isNaN(parsedAdd) || parsedAdd <= 0) {
        return NextResponse.json({ error: "Invalid amount to add." }, { status: 400 });
      }

      const newAmount = goal.currentAmount + parsedAdd;
      const isCompleted = newAmount >= goal.targetAmount;

      const updated = await prisma.savingsGoal.update({
        where: { id: goal.id },
        data: {
          currentAmount: newAmount,
          status: isCompleted ? "COMPLETED" : "IN_PROGRESS",
        },
      });

      if (isCompleted && goal.status !== "COMPLETED") {
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: `Goal Achieved: ${goal.name}! 🎉`,
            message: `Congratulations! You've hit your target of ₹${goal.targetAmount.toLocaleString("en-IN")}.`,
            type: "SAVINGS_ACHIEVEMENT",
            priority: "HIGH",
          },
        });
      }

      return NextResponse.json({ success: true, goal: updated });
    }

    // Mode B: Edit goal metadata
    const nextTarget =
      targetAmount !== undefined ? parseFloat(targetAmount) : goal.targetAmount;
    const nextCurrent =
      currentAmount !== undefined ? parseFloat(currentAmount) : goal.currentAmount;

    if (isNaN(nextTarget) || nextTarget <= 0 || isNaN(nextCurrent) || nextCurrent < 0) {
      return NextResponse.json({ error: "Invalid goal amounts." }, { status: 400 });
    }

    const updated = await prisma.savingsGoal.update({
      where: { id: goal.id },
      data: {
        name: name !== undefined && name.trim() ? name.trim() : goal.name,
        targetAmount: nextTarget,
        currentAmount: nextCurrent,
        category: category || goal.category,
        deadline:
          deadline !== undefined ? (deadline ? new Date(deadline) : null) : goal.deadline,
        status: nextCurrent >= nextTarget ? "COMPLETED" : "IN_PROGRESS",
      },
    });

    return NextResponse.json({ success: true, goal: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Goal ID required." }, { status: 400 });
    }

    const existing = await prisma.savingsGoal.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    await prisma.savingsGoal.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

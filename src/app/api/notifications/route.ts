import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { assertSameOrigin, safeServerError } from "@/lib/security";
import {
  notificationUpdateSchema,
  validationErrorResponse,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const notifications = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    return safeServerError("GET /api/notifications", error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const rawBody = await request.json().catch(() => null);
    const parsed = notificationUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { id, markAllRead } = parsed.data;

    if (markAllRead) {
      await prisma.notification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true });
    }

    if (id) {
      // IDOR FIX (Check 3.1): Scope update strictly by both id AND userId
      const result = await prisma.notification.updateMany({
        where: { id, userId: user.id },
        data: { isRead: true },
      });
      if (result.count === 0) {
        return NextResponse.json(
          { error: "Notification not found." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Missing parameters." }, { status: 400 });
  } catch (error) {
    return safeServerError("PUT /api/notifications", error);
  }
}

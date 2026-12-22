import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth-helper";
import { clearMfaPendingCookie, clearSessionCookie } from "@/lib/session";
import {
  assertSameOrigin,
  getTrustedClientIp,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getTrustedClientIp(request);
    const body = await request.json().catch(() => ({}));
    const allDevices = Boolean(body?.allDevices);

    const activeUser = await getActiveUser(request);
    if (activeUser) {
      // Increment sessionVersion when signing out across all devices (Check 2.5)
      if (allDevices) {
        await prisma.user.update({
          where: { id: activeUser.id },
          data: { sessionVersion: { increment: 1 } },
        });
      }

      await writeAuditLog({
        userId: activeUser.id,
        action: allDevices ? "USER_LOGOUT_ALL_DEVICES" : "USER_LOGOUT",
        entityType: "User",
        entityId: activeUser.id,
        ipAddress: ip,
      });
    }

    const response = NextResponse.json({ success: true, allDevices });
    clearSessionCookie(response);
    clearMfaPendingCookie(response);
    return response;
  } catch (error) {
    return safeServerError("POST /api/auth/logout", error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { safeServerError } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) {
      return unauthorizedResponse();
    }

    return NextResponse.json({ user });
  } catch (error) {
    return safeServerError("GET /api/auth/me", error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { clearSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function DELETE(request: NextRequest) {
  try {
    const activeUser = await getActiveUser(request);
    if (!activeUser) return unauthorizedResponse();

    const body = await request.json();
    const password = typeof body.password === "string" ? body.password : "";

    if (!password) {
      return NextResponse.json(
        { error: "Please enter your password to confirm account deletion." },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: activeUser.id },
      select: { id: true, passwordHash: true },
    });

    if (!dbUser || !dbUser.passwordHash) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const valid = await bcrypt.compare(password, dbUser.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Incorrect password. Account was not deleted." },
        { status: 401 }
      );
    }

    // Delete transactions first (due to Transaction -> Category Restrict), then cascade delete User
    await prisma.$transaction([
      prisma.transaction.deleteMany({ where: { userId: activeUser.id } }),
      prisma.transactionCategory.deleteMany({ where: { userId: activeUser.id } }),
      prisma.user.delete({ where: { id: activeUser.id } }),
    ]);

    const response = NextResponse.json({ success: true });
    clearSessionCookie(response);
    return response;
  } catch (error: any) {
    console.error("Account deletion error:", error);
    return NextResponse.json(
      { error: "Failed to delete account. Please try again." },
      { status: 500 }
    );
  }
}

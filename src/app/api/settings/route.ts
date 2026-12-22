import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  getActiveUser,
  SAFE_USER_SELECT,
  unauthorizedResponse,
} from "@/lib/auth-helper";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import { settingsUpdateSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const [paymentSources, recurringCount] = await Promise.all([
      prisma.paymentSource.findMany({
        where: { userId: user.id },
        take: 50,
      }),
      prisma.recurringTransaction.count({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({
      user,
      paymentSources,
      recurringCount,
    });
  } catch (error) {
    return safeServerError("GET /api/settings", error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `settings:put:${user.id}`,
      limit: 30,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = settingsUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const {
      fullName,
      mobileNumber,
      age,
      currency,
      financialExperience,
      occupationType,
      monthlyIncome,
      monthlySavingsTarget,
      riskTolerance,
      aiConsentGiven,
    } = parsed.data;

    // CRITICAL FIX (Check 6.4): Explicit SAFE_USER_SELECT guarantees passwordHash & 2FA secrets are NEVER returned
    const updatedUser = await prisma.$transaction(async (tx) => {
      if (monthlyIncome !== undefined || occupationType !== undefined) {
        await tx.userProfile.upsert({
          where: { userId: user.id },
          update: {
            ...(monthlyIncome !== undefined ? { monthlyIncome } : {}),
            ...(occupationType !== undefined ? { occupationType } : {}),
          },
          create: {
            userId: user.id,
            occupationType: occupationType || "WORKING_PROFESSIONAL",
            monthlyIncome: monthlyIncome ?? 0,
            additionalIncome: 0,
          },
        });
      }

      if (
        monthlySavingsTarget !== undefined ||
        riskTolerance !== undefined ||
        aiConsentGiven !== undefined
      ) {
        await tx.financialProfile.upsert({
          where: { userId: user.id },
          update: {
            ...(monthlySavingsTarget !== undefined ? { monthlySavingsTarget } : {}),
            ...(riskTolerance !== undefined ? { riskTolerance } : {}),
            ...(aiConsentGiven !== undefined ? { aiConsentGiven } : {}),
          },
          create: {
            userId: user.id,
            monthlySavingsTarget: monthlySavingsTarget ?? 0,
            riskTolerance: riskTolerance || "MODERATE",
            aiConsentGiven: aiConsentGiven ?? false,
          },
        });
      }

      return tx.user.update({
        where: { id: user.id },
        data: {
          ...(fullName !== undefined ? { fullName } : {}),
          ...(mobileNumber !== undefined ? { mobileNumber } : {}),
          ...(age !== undefined ? { age } : {}),
          ...(currency !== undefined ? { currency } : {}),
          ...(financialExperience !== undefined ? { financialExperience } : {}),
        },
        select: SAFE_USER_SELECT,
      });
    });

    await writeAuditLog({
      userId: user.id,
      action:
        aiConsentGiven !== undefined ? "SETTINGS_AND_CONSENT_UPDATED" : "SETTINGS_UPDATED",
      entityType: "User",
      entityId: user.id,
      details: {
        ...(aiConsentGiven !== undefined ? { aiConsentGiven } : {}),
      },
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error) {
    return safeServerError("PUT /api/settings", error);
  }
}

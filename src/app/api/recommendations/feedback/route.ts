import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  assertSameOrigin,
  checkRateLimit,
  rateLimitExceededResponse,
  safeServerError,
} from "@/lib/security";
import { feedbackSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const limit = await checkRateLimit({
      key: `feedback:post:${user.id}`,
      limit: 60,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = feedbackSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { recommendationId, rating, comment, action } = parsed.data;
    const isReject = action === "REJECT" || action === "REJECTED";
    const isAccept = action === "ACCEPT" || action === "ACCEPTED";
    const normalizedStatus = isReject ? "REJECTED" : isAccept ? "ACCEPTED" : "PENDING";
    const normalizedRating = rating || (isReject ? "THUMBS_DOWN" : "THUMBS_UP");

    // Atomic + IDOR-safe update (Check 3.1 & 5.6)
    const outcome = await prisma.$transaction(async (tx) => {
      if (recommendationId) {
        const updated = await tx.aIRecommendation.updateMany({
          where: { id: recommendationId, userId: user.id },
          data: {
            status: normalizedStatus,
            userFeedback: normalizedRating,
          },
        });

        if (updated.count === 0) {
          return null;
        }
      }

      const feedback = await tx.userFeedback.create({
        data: {
          userId: user.id,
          recommendationId: recommendationId || null,
          rating: normalizedRating,
          comment:
            comment ||
            (action ? `User ${action.toLowerCase()} the proposal` : null),
        },
      });

      return feedback;
    });

    if (!outcome) {
      return NextResponse.json(
        { error: "Recommendation not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, feedback: outcome });
  } catch (error) {
    return safeServerError("POST /api/recommendations/feedback", error);
  }
}

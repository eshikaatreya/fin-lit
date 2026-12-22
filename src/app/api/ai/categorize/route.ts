import { NextRequest, NextResponse } from "next/server";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { predictTransactionCategory } from "@/lib/ai/categorizer";
import {
  assertSameOrigin,
  checkRateLimit,
  rateLimitExceededResponse,
  safeServerError,
} from "@/lib/security";
import { aiCategorizeSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

// Check 2.1, 5.1, 6.1, 6.5, 8.1: Strict session auth + CSRF + rate limit + Zod validation
export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const limit = await checkRateLimit({
      key: `ai:categorize:${user.id}`,
      limit: 60,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = aiCategorizeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { merchant, description, amount } = parsed.data;
    const result = predictTransactionCategory(merchant, description, amount);

    return NextResponse.json({ result });
  } catch (error) {
    return safeServerError("POST /api/ai/categorize", error);
  }
}

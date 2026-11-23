import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { cookies } from "next/headers";
import {
  AUTH_CHALLENGE_COOKIE,
  createChallenge,
  createChallengeToken,
} from "@/lib/challenges";
import {
  applySignedRateLimit,
  extractClientIp,
} from "@/lib/rateLimit";
import { isSecureRequest } from "@/lib/cookie-security";

export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 30;

export async function GET(request: Request) {
  try {
    const headerStore = await headers();
    const ip = extractClientIp(headerStore);

    const rateLimit = await applySignedRateLimit({
      ip,
      windowMs: RATE_LIMIT_WINDOW,
      max: RATE_LIMIT_MAX,
    });

    if (!rateLimit.allowed) {
      return new NextResponse("Too many requests. Please try again later.", {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      });
    }

    const challenge = createChallenge();
    const challengeToken = await createChallengeToken(challenge);

    const cookieStore = await cookies();
    cookieStore.set(AUTH_CHALLENGE_COOKIE, challengeToken, {
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: "lax",
      maxAge: 120,
      path: "/",
    });

    return NextResponse.json({ challenge });
  } catch (error) {
    console.error("Challenge error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

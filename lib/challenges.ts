import { randomBytes } from "crypto";
import { SignJWT, jwtVerify } from "jose";

const CHALLENGE_TTL_MS = Number.parseInt(process.env.AUTH_CHALLENGE_TTL_MS || "120000", 10);
const CHALLENGE_SECRET_RAW = process.env.AUTH_CHALLENGE_SECRET || process.env.JWT_SECRET;

if (!CHALLENGE_SECRET_RAW) {
  throw new Error("AUTH_CHALLENGE_SECRET or JWT_SECRET is required");
}

const CHALLENGE_SECRET = new TextEncoder().encode(CHALLENGE_SECRET_RAW);

export const AUTH_CHALLENGE_COOKIE = "auth_challenge_token";

export function createChallenge(): string {
  return randomBytes(32).toString("hex");
}

export async function createChallengeToken(challenge: string): Promise<string> {
  const expiresInSeconds = Math.max(1, Math.ceil(CHALLENGE_TTL_MS / 1000));

  return new SignJWT({ challenge })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${expiresInSeconds}s`)
    .sign(CHALLENGE_SECRET);
}

export async function validateChallengeToken(token: string, challenge: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, CHALLENGE_SECRET);
    return payload.challenge === challenge;
  } catch {
    return false;
  }
}

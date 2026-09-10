import { prisma } from "@/lib/prisma";

export const AUTH_RATE_LIMIT_COOKIE = "auth_challenge_rl";

export function extractClientIp(headerStore: { get(name: string): string | null }): string {
  const cfIp = headerStore.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) return cfIp.trim();

  const xff = headerStore.get("x-forwarded-for");
  if (xff && xff.trim()) {
    const firstIp = xff.split(",")[0].trim();
    if (firstIp) return firstIp;
  }

  const realIp = headerStore.get("x-real-ip");
  if (realIp && realIp.trim()) return realIp.trim();

  return "127.0.0.1";
}

export async function applySignedRateLimit({
  ip,
  windowMs,
  max,
}: {
  token?: string;
  ip: string;
  windowMs: number;
  max: number;
}): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
  nextToken: string;
}> {
  const cleanIp = ip ? ip.trim() : "127.0.0.1";
  const now = new Date();
  const key = `rl:${cleanIp}`;

  // Asynchronously clean up expired rate limit records to prevent DB bloating
  prisma.rateLimit.deleteMany({
    where: { resetAt: { lt: now } },
  }).catch((err) => console.error("Rate limit cleanup failed:", err));

  const record = await prisma.rateLimit.findUnique({
    where: { key },
  });

  let count = 1;
  let resetAt = new Date(Date.now() + windowMs);

  if (record && record.resetAt > now) {
    count = record.count + 1;
    resetAt = record.resetAt;

    await prisma.rateLimit.update({
      where: { key },
      data: { count },
    });
  } else {
    await prisma.rateLimit.upsert({
      where: { key },
      create: {
        key,
        count,
        resetAt,
      },
      update: {
        count,
        resetAt,
      },
    });
  }

  const allowed = count <= max;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));

  return {
    allowed,
    retryAfterSeconds,
    nextToken: "", // Legacy token parameter no longer needed/used
  };
}

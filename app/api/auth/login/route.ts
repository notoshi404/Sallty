import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { verifyEvent } from "nostr-tools/pure";
import { cookies } from "next/headers";
import sanitizeHtml from "sanitize-html";
import {
  AUTH_CHALLENGE_COOKIE,
  validateChallengeToken,
} from "@/lib/challenges";
import { getRequestOrigin } from "@/lib/cookie-security";

const EVENT_MAX_AGE_SECONDS = Number.parseInt(
  process.env.AUTH_EVENT_MAX_AGE_SECONDS || "90",
  10
);
const ADMIN_PUBKEY = process.env.ADMIN_PUBKEY?.trim().toLowerCase();

if (ADMIN_PUBKEY && !/^[0-9a-f]{64}$/.test(ADMIN_PUBKEY)) {
  throw new Error("ADMIN_PUBKEY must be a 64-character hexadecimal Nostr public key");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { signedEvent, profile } = body;

    if (!signedEvent) {
      return new NextResponse("Missing event", { status: 400 });
    }

    if (!verifyEvent(signedEvent)) {
      return new NextResponse("Invalid signature", { status: 401 });
    }

    if (signedEvent.kind !== 27235) {
      return new NextResponse("Invalid event kind", { status: 401 });
    }

    const pubkey =
      typeof signedEvent.pubkey === "string"
        ? signedEvent.pubkey
        : typeof body.pubkey === "string"
          ? body.pubkey
          : null;

    if (!pubkey) {
      return new NextResponse("Missing pubkey", { status: 400 });
    }

    const challengeTag = signedEvent.tags?.find((t: string[]) => t[0] === "challenge");
    if (!challengeTag || !challengeTag[1]) {
      return new NextResponse("Missing challenge", { status: 401 });
    }

    const challenge = challengeTag[1];

    const cookieStore = await cookies();
    const challengeToken = cookieStore.get(AUTH_CHALLENGE_COOKIE)?.value;
    if (!challengeToken) {
      return new NextResponse("Challenge mismatch", { status: 401 });
    }

    const challengeValid = await validateChallengeToken(challengeToken, challenge);
    if (!challengeValid) {
      return new NextResponse("Expired or invalid challenge", { status: 401 });
    }

    cookieStore.delete(AUTH_CHALLENGE_COOKIE);

    const urlTag = signedEvent.tags?.find((t: string[]) => t[0] === "u");
    const methodTag = signedEvent.tags?.find((t: string[]) => t[0] === "method");
    if (!urlTag?.[1]) {
      return new NextResponse("Invalid origin", { status: 401 });
    }

    const requestUrl = new URL(request.url);
    const expectedMethod = request.method.toUpperCase();
    let signedUrl: URL;

    try {
      signedUrl = new URL(urlTag[1]);
    } catch {
      return new NextResponse("Invalid origin", { status: 401 });
    }

    const requestOrigin = getRequestOrigin(request);
    const isSameOrigin = requestOrigin !== null && signedUrl.origin === requestOrigin;
    const isExactPath = signedUrl.pathname === requestUrl.pathname;

    if (!isSameOrigin || !isExactPath) {
      return new NextResponse("Invalid origin", { status: 401 });
    }

    if (!methodTag?.[1] || methodTag[1].toUpperCase() !== expectedMethod) {
      return new NextResponse("Invalid method", { status: 401 });
    }

    const now = Math.floor(Date.now() / 1000);
    const maxAge = Number.isFinite(EVENT_MAX_AGE_SECONDS) && EVENT_MAX_AGE_SECONDS > 0
      ? EVENT_MAX_AGE_SECONDS
      : 90;
    if (Math.abs(now - signedEvent.created_at) > maxAge) {
      return new NextResponse("Event expired", { status: 401 });
    }

    const updateData: Record<string, any> = {
      lastLoginAt: new Date(),
    };

    if (ADMIN_PUBKEY === pubkey.toLowerCase()) {
      updateData.role = "ADMIN";
    }

    if (profile?.displayName) {
      updateData.displayName = sanitizeHtml(profile.displayName, { allowedTags: [] });
    }

    if (profile?.avatarUrl) {
      updateData.avatarUrl = sanitizeHtml(profile.avatarUrl, { allowedTags: [] });
    }

    if (profile?.nip05) {
      updateData.nip05 = sanitizeHtml(profile.nip05, { allowedTags: [] });
    }

    const user = await prisma.user.upsert({
      where: { publicKey: pubkey },
      create: {
        publicKey: pubkey,
        ...updateData,
      },
      update: updateData,
    });

    await createSession(user.id, pubkey, request);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return new NextResponse("Login failed", { status: 500 });
  }
}

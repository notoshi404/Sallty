import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isSecureRequest } from "@/lib/cookie-security";
import type { User } from "@prisma/client";

// JWT_SECRET ต้องตั้งค่าใน environment variables
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required. Generate one with: openssl rand -base64 32');
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long');
}

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

const COOKIE_NAME = "zp_session";

export interface SessionPayload {
     userId: string;
     pubkey: string;
}

export async function createSession(
     userId: string,
     pubkey: string,
     request: Request
): Promise<string> {
     const token = await new SignJWT({ userId, pubkey })
          .setProtectedHeader({ alg: "HS256" })
          .setIssuedAt()
          .setExpirationTime("30d")
          .sign(JWT_SECRET);

     const cookieStore = await cookies();
     cookieStore.set(COOKIE_NAME, token, {
          httpOnly: true,
          secure: isSecureRequest(request),
          sameSite: "lax",
          maxAge: 30 * 24 * 60 * 60, // 30 days
          path: "/",
     });

     return token;
}

export async function getSession(): Promise<SessionPayload | null> {
     const cookieStore = await cookies();
     const token = cookieStore.get(COOKIE_NAME)?.value;
     if (!token) return null;

     try {
          const { payload } = await jwtVerify(token, JWT_SECRET);
          return payload as unknown as SessionPayload;
     } catch {
          return null;
     }
}

export async function getAuthenticatedUser(): Promise<User | null> {
     const session = await getSession();
     if (!session) return null;

     const user = await prisma.user.findUnique({
          where: { id: session.userId },
     });

     return user;
}

export async function requireAuth(): Promise<User> {
     const user = await getAuthenticatedUser();
     if (!user) {
          throw new Error("Unauthorized");
     }
     return user;
}

export async function getAdminUser(): Promise<User | null> {
     const user = await getAuthenticatedUser();
     return user?.role === "ADMIN" ? user : null;
}

export async function destroySession(): Promise<void> {
     const cookieStore = await cookies();
     cookieStore.delete(COOKIE_NAME);
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { encrypt } from "@/lib/encryption";
import { isValidNostrWalletConnectUrl } from "@/lib/validation";

// Force dynamic to ensure we always get fresh data
export const dynamic = "force-dynamic";

export async function GET() {
     try {
          const session = await getSession();
          if (!session) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          const user = await prisma.user.findUnique({
               where: { id: session.userId },
               select: {
                    publicKey: true,
                    email: true,
                    nwcUrl: true,
                    sendPaymentNotifications: true,
                    telegramChatId: true,
                    telegramUsername: true,
                    sendTelegramNotifications: true,
                    createdAt: true,
               },
          });

          if (!user) {
               return new NextResponse("User not found", { status: 404 });
          }

          // Check NWC status without exposing the URL
          let hasNwc = false;
          if (user.nwcUrl) {
               try {
                    hasNwc = true;
               } catch (e) {
                    console.error("Failed to decrypt NWC", e);
               }
          }

          return NextResponse.json({
               pubkey: user.publicKey,
               email: user.email,
               hasWallet: hasNwc,
               sendPaymentNotifications: user.sendPaymentNotifications,
               telegramChatId: user.telegramChatId,
               telegramUsername: user.telegramUsername,
               sendTelegramNotifications: user.sendTelegramNotifications,
               createdAt: user.createdAt,
          });
     } catch (error) {
          console.error("Get profile error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

export async function PUT(request: Request) {
     try {
          const session = await getSession();
          if (!session) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          const body = await request.json();
          const {
               email,
               nwcUrl,
               sendPaymentNotifications,
               sendTelegramNotifications,
               telegramChatId,
               disconnectTelegram,
          } = body;

          const data: Record<string, any> = {};

          // Update Email
          if (email !== undefined) {
               data.email = email;
          }

          // Update NWC
          if (nwcUrl !== undefined) {
               if (nwcUrl === "") {
                    data.nwcUrl = null;
               } else {
                    if (!isValidNostrWalletConnectUrl(nwcUrl)) {
                         return new NextResponse("Invalid Nostr Wallet Connect URL", { status: 400 });
                    }
                    data.nwcUrl = encrypt(nwcUrl);
               }
          }

          // Update notification preferences
          if (sendPaymentNotifications !== undefined) {
               data.sendPaymentNotifications = !!sendPaymentNotifications;
          }

          if (sendTelegramNotifications !== undefined) {
               data.sendTelegramNotifications = !!sendTelegramNotifications;
          }

          if (telegramChatId !== undefined) {
               data.telegramChatId = telegramChatId ? String(telegramChatId).trim() : null;
          }

          if (disconnectTelegram) {
               data.telegramChatId = null;
               data.telegramUsername = null;
          }

          await prisma.user.update({
               where: { id: session.userId },
               data,
          });

          return NextResponse.json({ success: true });
     } catch (error) {
          console.error("Update profile error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

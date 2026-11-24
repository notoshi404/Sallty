import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendPaymentTelegramNotificationDetailed } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function POST() {
     try {
          const session = await getSession();
          if (!session || !session.userId) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          const user = await prisma.user.findUnique({
               where: { id: session.userId },
               select: { telegramChatId: true },
          });

          // Only send test messages to the Telegram chat linked to this account.
          const chatId = user?.telegramChatId;

          if (!chatId) {
               return new NextResponse("No Telegram Chat ID configured. Please connect Telegram first.", { status: 400 });
          }

          const testData = {
               subscriptionName: "Test Execution Plan",
               results: [
                    {
                         recipient: "alice@stacker.news",
                         amount: 100,
                         currency: "SATS",
                         status: "success" as const,
                    },
                    {
                         recipient: "bob@getalby.com",
                         amount: 250,
                         currency: "SATS",
                         status: "success" as const,
                    },
               ],
               timestamp: new Date(),
          };

          const result = await sendPaymentTelegramNotificationDetailed(chatId, testData);

          if (!result.ok) {
               if (result.retryAfter) {
                    return new NextResponse(
                         `Telegram is rate-limiting messages. Try again in ${result.retryAfter} seconds.`,
                         { status: 429, headers: { "Retry-After": String(result.retryAfter) } }
                    );
               }
               const status = result.status >= 400 && result.status < 600 ? result.status : 502;
               return new NextResponse(`Failed to send test alert via Telegram: ${result.description}`, { status });
          }

          return NextResponse.json({ success: true, message: "Test alert sent to Telegram successfully!" });
     } catch (error) {
          console.error("Test Telegram alert error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendPaymentTelegramNotification } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
     try {
          const session = await getSession();
          if (!session || !session.userId) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          let bodyChatId: string | undefined;
          try {
               const body = await request.json();
               if (body?.chatId) bodyChatId = body.chatId;
          } catch {
               // Body optional
          }

          const user = await prisma.user.findUnique({
               where: { id: session.userId },
               select: { telegramChatId: true },
          });

          const chatId = bodyChatId || user?.telegramChatId;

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

          const success = await sendPaymentTelegramNotification(chatId, testData);

          if (!success) {
               return new NextResponse("Failed to send test alert via Telegram. Make sure TELEGRAM_BOT_TOKEN is set in .env", { status: 500 });
          }

          return NextResponse.json({ success: true, message: "Test alert sent to Telegram successfully!" });
     } catch (error) {
          console.error("Test Telegram alert error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyTelegramConnectToken, sendTelegramMessage } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
     try {
          const body = await request.json();

          const message = body?.message;
          if (!message || !message.text || !message.chat) {
               return NextResponse.json({ ok: true }); // Always return 200 to Telegram
          }

          const chatId = String(message.chat.id);
          const username = message.from?.username || null;
          const text = message.text.trim();

          // Check if message is /start with a connect token: /start <token>
          if (text.startsWith("/start")) {
               const parts = text.split(" ");
               const token = parts[1];

               if (token) {
                    const userId = verifyTelegramConnectToken(token);

                    if (userId) {
                         // Find user and update Telegram details
                         const user = await prisma.user.findUnique({ where: { id: userId } });

                         if (user) {
                              await prisma.user.update({
                                   where: { id: userId },
                                   data: {
                                        telegramChatId: chatId,
                                        telegramUsername: username,
                                        sendTelegramNotifications: true,
                                   },
                              });

                              await sendTelegramMessage(
                                   chatId,
                                   `<b>Telegram Connected</b>\n\nYour Telegram account (@${username || "user"}) has been linked to Sallty.\nYou will now receive payment execution alerts directly in this chat.`
                              );

                              return NextResponse.json({ ok: true });
                         }
                    }

                    // Token expired or invalid
                    await sendTelegramMessage(
                         chatId,
                         `<b>Invalid or Expired Link</b>\n\nPlease go to <b>Sallty → Settings → Notifications</b> and click <b>Connect Telegram</b> to generate a new connection link.`
                    );
                    return NextResponse.json({ ok: true });
               }

               // General /start greeting
               await sendTelegramMessage(
                    chatId,
                    `<b>Sallty Alerts Bot</b>\n\nThis bot sends automated payment notifications for your Sallty account.\n\n<b>To connect:</b>\n1. Go to <b>Sallty → Settings → Notifications</b>\n2. Click <b>Connect Telegram</b>\n3. Tap <b>Start</b> in Telegram\n\nYour Chat ID: <code>${chatId}</code>`
               );
          }

          return NextResponse.json({ ok: true });
     } catch (error) {
          console.error("[telegram-webhook] Error processing update:", error);
          return NextResponse.json({ ok: true }); // Return 200 so Telegram won't retry failing webhook indefinitely
     }
}

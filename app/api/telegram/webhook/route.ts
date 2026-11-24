import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
     isValidTelegramWebhookSecret,
     verifyTelegramConnectToken,
     sendTelegramMessage,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
     if (!isValidTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))) {
          return new NextResponse("Unauthorized", { status: 401 });
     }

     try {
          const body = await request.json();

          const message = body?.message;
          if (!message || typeof message.text !== "string" || !message.chat) {
               return NextResponse.json({ ok: true }); // Always return 200 to Telegram
          }

          // Connection links should only be usable in a private chat with the bot.
          if (message.chat.type !== "private") {
               return NextResponse.json({ ok: true });
          }

          const chatId = String(message.chat.id);
          const username = message.from?.username || null;
          const text = message.text.trim();

          // Match the /start command exactly, optionally addressed to this bot.
          const startMatch = text.match(/^\/start(?:@([A-Za-z0-9_]+))?(?:\s+(\S+))?$/i);
          if (startMatch) {
               const mentionedBot = startMatch[1];
               if (mentionedBot && mentionedBot.toLowerCase() !== (process.env.TELEGRAM_BOT_USERNAME || "SalltyAlertsBot").toLowerCase()) {
                    return NextResponse.json({ ok: true });
               }
               const token = startMatch[2];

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
                                   `<b>Telegram Connected</b>\n\nYour Telegram account (@${escapeHtml(username || "user")}) has been linked to Sallty.\nYou will now receive payment execution alerts directly in this chat.`
                              );

                              return NextResponse.json({ ok: true });
                         }
                    }

                    // Token expired or invalid
                    await sendTelegramMessage(
                         chatId,
                         `<b>Invalid or Expired Link</b>\n\nPlease go to <b>Sallty &gt; Settings &gt; Notifications</b> and click <b>Connect Telegram</b> to generate a new connection link.`
                    );
                    return NextResponse.json({ ok: true });
               }

               // General /start greeting
               await sendTelegramMessage(
                    chatId,
                    `<b>Sallty &gt; Settings &gt; Notifications</b>\n2. Click <b>Connect Telegram</b>\n3. Tap <b>Start</b> in Telegram\n\nYour Chat ID: <code>${chatId}</code>`
               );
          }

          return NextResponse.json({ ok: true });
     } catch (error) {
          console.error("[telegram-webhook] Error processing update:", error);
          return NextResponse.json({ ok: true }); // Return 200 so Telegram won't retry failing webhook indefinitely
     }
}

function escapeHtml(value: string): string {
     return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

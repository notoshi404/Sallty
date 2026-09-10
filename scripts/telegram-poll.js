/**
 * Telegram Bot Long-Polling Script for Local Development
 * Handles /start <token> for auto-connect and general /start greeting
 * 
 * Run: npm run telegram:poll
 */

// Load .env manually without dotenv dependency
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  const envLines = fs.readFileSync(envPath, "utf8").split("\n");
  for (const line of envLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^"(.*)"$/, "$1");
    if (!process.env[key]) process.env[key] = val;
  }
}

const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret";

if (!BOT_TOKEN) {
  console.error("[telegram-poll] TELEGRAM_BOT_TOKEN not set in .env");
  process.exit(1);
}

const BASE_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;

let lastUpdateId = 0;

/** Send a message to Telegram */
async function sendMessage(chatId, text) {
  try {
    const res = await fetch(`${BASE_URL}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
    const data = await res.json();
    if (!data.ok) console.error("[telegram-poll] sendMessage failed:", data);
    return data.ok;
  } catch (e) {
    console.error("[telegram-poll] sendMessage error:", e.message);
  }
}

/** Verify connect token (same logic as lib/telegram.ts) */
function verifyConnectToken(token) {
  try {
    const rawToken = Buffer.from(token, "base64url").toString("utf8");
    const parts = rawToken.split("_");
    if (parts.length !== 3) return null;

    const [userId, timestampStr, hmac] = parts;
    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) return null;

    // 24-hour TTL
    if (Date.now() - timestamp > 24 * 60 * 60 * 1000) return null;

    const payload = `${userId}:${timestampStr}`;
    const expectedHmac = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(payload)
      .digest("hex")
      .slice(0, 16);

    if (crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expectedHmac))) {
      return userId;
    }
    return null;
  } catch {
    return null;
  }
}

/** Handle incoming Telegram message */
async function handleMessage(message) {
  const chatId = String(message.chat.id);
  const username = message.from?.username || null;
  const firstName = message.from?.first_name || "there";
  const text = (message.text || "").trim();

  console.log(`[telegram-poll] Message from @${username || chatId}: ${text}`);

  if (text.startsWith("/start")) {
    const parts = text.split(" ");
    const token = parts[1];

    if (token) {
      // Auto-connect with deep link token
      const userId = verifyConnectToken(token);

      if (userId) {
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

          await sendMessage(
            chatId,
            `<b>Telegram Connected</b>\n\nYour Telegram account (@${username || "user"}) has been linked to Sallty.\nYou will now receive payment execution alerts directly in this chat.`
          );

          console.log(`[telegram-poll] Linked @${username} (chatId: ${chatId}) to userId: ${userId}`);
          return;
        }
      }

      // Token expired or invalid
      await sendMessage(
        chatId,
        `<b>Invalid or Expired Link</b>\n\nPlease go to <b>Sallty → Settings → Notifications</b> and click <b>Connect Telegram</b> to generate a new connection link.`
      );
      return;
    }

    // General /start greeting
    await sendMessage(
      chatId,
      `<b>Sallty Alerts Bot</b>\n\nHello ${firstName}!\n\nThis bot sends automated payment notifications for your Sallty account.\n\n<b>To connect:</b>\n1. Go to <b>Sallty → Settings → Notifications</b>\n2. Click <b>Connect Telegram</b>\n3. Tap <b>Start</b> in Telegram\n\nYour Chat ID: <code>${chatId}</code>`
    );
    return;
  }
}

/** Long-poll loop */
async function poll() {
  console.log(`[telegram-poll] Starting Telegram polling for @sallty21bot...`);
  console.log(`[telegram-poll] Press Ctrl+C to stop.\n`);

  while (true) {
    try {
      const res = await fetch(
        `${BASE_URL}/getUpdates?offset=${lastUpdateId + 1}&timeout=25&allowed_updates=["message"]`
      );
      const data = await res.json();

      if (!data.ok) {
        console.error("[telegram-poll] getUpdates error:", data);
        await sleep(5000);
        continue;
      }

      for (const update of data.result) {
        lastUpdateId = update.update_id;
        if (update.message) {
          await handleMessage(update.message).catch((e) =>
            console.error("[telegram-poll] handleMessage error:", e)
          );
        }
      }
    } catch (e) {
      if (e.name !== "AbortError") {
        console.error("[telegram-poll] Poll error:", e.message);
      }
      await sleep(3000);
    }
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n[telegram-poll] Shutting down...");
  await prisma.$disconnect();
  process.exit(0);
});

poll();

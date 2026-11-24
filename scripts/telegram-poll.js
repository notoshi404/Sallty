/**
 * Telegram Bot Long-Polling Script for Local Development
 * Forwards Telegram updates to the app webhook so both transports share the same handler.
 * 
 * Run: npm run telegram:poll
 */

// Load .env manually without dotenv dependency
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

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

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WEBHOOK_URL = process.env.TELEGRAM_POLL_WEBHOOK_URL || "http://127.0.0.1:8081/api/telegram/webhook";
const JWT_SECRET = process.env.JWT_SECRET;

if (!BOT_TOKEN) {
  console.error("[telegram-poll] TELEGRAM_BOT_TOKEN not set in .env");
  process.exit(1);
}

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("[telegram-poll] JWT_SECRET must be configured with at least 32 characters");
  process.exit(1);
}

const WEBHOOK_SECRET = crypto
  .createHmac("sha256", JWT_SECRET)
  .update("sallty:telegram-webhook:v1")
  .digest("hex");
const BASE_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;

let lastUpdateId = 0;
async function forwardUpdate(update) {
  const res = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Bot-Api-Secret-Token": WEBHOOK_SECRET,
    },
    body: JSON.stringify(update),
  });

  if (!res.ok) {
    throw new Error(`Local Telegram webhook returned HTTP ${res.status}`);
  }
}

/** Long-poll loop */
async function poll() {
  console.log("[telegram-poll] Starting Telegram polling and forwarding updates to the local webhook...");
  console.log(`[telegram-poll] Press Ctrl+C to stop.\n`);

  while (true) {
    try {
      const updatesUrl = new URL(`${BASE_URL}/getUpdates`);
      updatesUrl.searchParams.set("offset", String(lastUpdateId + 1));
      updatesUrl.searchParams.set("timeout", "25");
      updatesUrl.searchParams.set("allowed_updates", JSON.stringify(["message"]));

      const res = await fetch(updatesUrl);
      const data = await res.json();

      if (!data.ok) {
        const retryAfter = data.parameters?.retry_after;
        const retryDelay =
          Number.isSafeInteger(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000;
        console.error(
          `[telegram-poll] getUpdates failed (HTTP ${res.status}): ${data.description || "Telegram API error"}`
        );
        if (retryAfter) {
          console.error(`[telegram-poll] Telegram requested a retry after ${retryAfter} seconds.`);
        }
        await sleep(retryDelay);
        continue;
      }

      for (const update of data.result) {
        if (update.message) {
          await forwardUpdate(update);
        }
        lastUpdateId = update.update_id;
      }
    } catch (e) {
      console.error("[telegram-poll] Poll error:", e.message);
      await sleep(3000);
    }
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\n[telegram-poll] Shutting down...");
  process.exit(0);
});

process.on("SIGTERM", () => process.exit(0));

poll();

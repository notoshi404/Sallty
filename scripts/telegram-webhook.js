/** Register the Telegram webhook once during deployment or configuration changes. */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 0) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^"(.*)"$/, "$1");
    if (!process.env[key]) process.env[key] = value;
  }
}

async function main() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const jwtSecret = process.env.JWT_SECRET;
  const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL;

  if (!botToken) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters");
  }
  if (!webhookUrl || new URL(webhookUrl).protocol !== "https:") {
    throw new Error("TELEGRAM_WEBHOOK_URL must be configured with a public HTTPS URL");
  }

  const secret = crypto
    .createHmac("sha256", jwtSecret)
    .update("sallty:telegram-webhook:v1")
    .digest("hex");
  const targetUrl = new URL(webhookUrl);
  targetUrl.searchParams.set("v", secret.slice(0, 16));

  const response = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: targetUrl.toString(),
      secret_token: secret,
      allowed_updates: ["message"],
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) {
    const retryAfter = result?.parameters?.retry_after;
    const retryMessage = retryAfter ? ` Retry after ${retryAfter} seconds.` : "";
    throw new Error(`${result?.description || `HTTP ${response.status}`}.${retryMessage}`);
  }

  console.log("Telegram webhook registered successfully.");
}

main().catch((error) => {
  console.error(`[telegram-webhook] ${error.message}`);
  process.exitCode = 1;
});

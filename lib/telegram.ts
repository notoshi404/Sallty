import crypto from "crypto";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || "SalltyAlertsBot";
let registeredTelegramWebhookUrl: string | null = null;
let telegramWebhookSetup: Promise<void> | null = null;
let telegramWebhookRetryAt = 0;
let telegramSendRetryAt = 0;

export type TelegramSendResult =
     | { ok: true }
     | { ok: false; status: number; description: string; retryAfter?: number };

function getJwtSecret(): string {
     const secret = process.env.JWT_SECRET;
     if (!secret || secret.length < 32) {
          throw new Error("JWT_SECRET must be configured with at least 32 characters");
     }
     return secret;
}

function getTelegramWebhookSecret(): string {
     return crypto
          .createHmac("sha256", getJwtSecret())
          .update("sallty:telegram-webhook:v1")
          .digest("hex");
}

export function isValidTelegramWebhookSecret(secret: string | null): boolean {
     if (!secret) return false;

     const expected = Buffer.from(getTelegramWebhookSecret());
     const received = Buffer.from(secret);
     return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

export async function registerTelegramWebhook(): Promise<void> {
     if (!TELEGRAM_BOT_TOKEN) {
          throw new Error("TELEGRAM_BOT_TOKEN must be configured to register the webhook");
     }

     const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL;
     if (!webhookUrl || new URL(webhookUrl).protocol !== "https:") {
          throw new Error("TELEGRAM_WEBHOOK_URL must be configured with a public HTTPS URL");
     }

     const botApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;
     const webhookSecret = getTelegramWebhookSecret();
     const targetUrl = new URL(webhookUrl);
     targetUrl.searchParams.set("v", webhookSecret.slice(0, 16));
     const targetUrlString = targetUrl.toString();

     if (registeredTelegramWebhookUrl === targetUrlString) {
          return;
     }
     if (telegramWebhookSetup) {
          return telegramWebhookSetup;
     }

     const retryInSeconds = Math.ceil((telegramWebhookRetryAt - Date.now()) / 1000);
     if (retryInSeconds > 0) {
          throw new Error(`Telegram webhook setup is rate-limited; retry after ${retryInSeconds} seconds`);
     }

     telegramWebhookSetup = (async () => {
          const infoResponse = await fetch(`${botApiUrl}/getWebhookInfo`);
          const info = await infoResponse.json();
          if (!infoResponse.ok || !info.ok) {
               throw new Error(`Telegram webhook status check failed: ${info.description || `HTTP ${infoResponse.status}`}`);
          }
          if (info.result?.url === targetUrlString) {
               registeredTelegramWebhookUrl = targetUrlString;
               return;
          }

          const response = await fetch(`${botApiUrl}/setWebhook`, {
               method: "POST",
               headers: { "Content-Type": "application/json" },
               body: JSON.stringify({
                    url: targetUrlString,
                    secret_token: webhookSecret,
                    allowed_updates: ["message"],
               }),
          });
          const result = await response.json();

          if (!response.ok || !result.ok) {
               throw new Error(`Telegram webhook registration failed: ${result.description || `HTTP ${response.status}`}`);
          }
          registeredTelegramWebhookUrl = targetUrlString;
     })()
          .catch((error) => {
               const retryAfter = error instanceof Error ? error.message.match(/retry after (\d+)/i) : null;
               if (retryAfter) {
                    telegramWebhookRetryAt = Date.now() + Number(retryAfter[1]) * 1000;
               }
               throw error;
          })
          .finally(() => {
               telegramWebhookSetup = null;
          });

     return telegramWebhookSetup;
}

export interface PaymentResultForTelegram {
     recipient: string;
     amount: number;
     currency: string;
     status: "success" | "failed";
     errorMessage?: string | null;
}

export interface PaymentNotificationDataForTelegram {
     subscriptionName: string;
     results: PaymentResultForTelegram[];
     timestamp: Date;
}

/**
 * Generates a signed connection token for Telegram Deep Linking.
 * Format: userId_timestampBase36_hmacBase64url (kept within Telegram's 64-character limit).
 */
export function generateTelegramConnectToken(userId: string): string {
     const timestamp = Date.now();
     const timestampPart = timestamp.toString(36);
     const payload = `${userId}:${timestampPart}`;
     const hmac = crypto.createHmac("sha256", getJwtSecret()).update(payload).digest().subarray(0, 12).toString("base64url");
     // Telegram limits deep-link start parameters to 64 URL-safe characters.
     return `${userId}_${timestampPart}_${hmac}`;
}

/**
 * Verifies a Telegram connection token.
 * Returns userId if valid and not expired (24 hours TTL), otherwise null.
 */
export function verifyTelegramConnectToken(token: string): string | null {
     try {
          if (token.length > 64) return null;
          const parts = token.split("_");
          if (parts.length !== 3) return null;

          const [userId, timestampPart, hmac] = parts;
          if (!/^[A-Za-z0-9-]+$/.test(userId)) return null;
          const timestamp = Number.parseInt(timestampPart, 36);
          if (!Number.isSafeInteger(timestamp) || timestamp.toString(36) !== timestampPart) return null;

          // Check token expiry (24 hours)
          const tokenAge = Date.now() - timestamp;
          if (tokenAge < 0 || tokenAge > 24 * 60 * 60 * 1000) {
               return null;
          }

          const payload = `${userId}:${timestampPart}`;
          const expectedHmac = crypto.createHmac("sha256", getJwtSecret()).update(payload).digest().subarray(0, 12).toString("base64url");

          const receivedHmac = Buffer.from(hmac);
          const expectedHmacBuffer = Buffer.from(expectedHmac);
          if (receivedHmac.length === expectedHmacBuffer.length && crypto.timingSafeEqual(receivedHmac, expectedHmacBuffer)) {
               return userId;
          }
          return null;
     } catch (e) {
          return null;
     }
}

/**
 * Returns the Telegram Deep Link URL for a user to connect their account.
 */
export function getTelegramConnectUrl(userId: string): string {
     const token = generateTelegramConnectToken(userId);
     return `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${token}`;
}

/**
 * Sends a raw HTML text message to a specific Telegram Chat ID using Bot API.
 */
export async function sendTelegramMessage(chatId: string, textHtml: string): Promise<TelegramSendResult> {
     if (!TELEGRAM_BOT_TOKEN) {
          return { ok: false, status: 503, description: "TELEGRAM_BOT_TOKEN is not configured" };
     }

     const retryAfter = Math.ceil((telegramSendRetryAt - Date.now()) / 1000);
     if (retryAfter > 0) {
          return {
               ok: false,
               status: 429,
               description: `Too Many Requests: retry after ${retryAfter}`,
               retryAfter,
          };
     }

     try {
          const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
               method: "POST",
               headers: { "Content-Type": "application/json" },
               body: JSON.stringify({
                    chat_id: chatId,
                    text: textHtml,
                    parse_mode: "HTML",
                    disable_web_page_preview: true,
               }),
          });

          const result = await res.json().catch(() => null);
          if (!res.ok || !result?.ok) {
               const retryAfter = result?.parameters?.retry_after;
               if (res.status === 429 && Number.isSafeInteger(retryAfter) && retryAfter > 0) {
                    telegramSendRetryAt = Date.now() + retryAfter * 1000;
               }
               const description = result?.description || `HTTP ${res.status}`;
               console.error("[telegram] Send message failed:", description);
               return {
                    ok: false,
                    status: res.status,
                    description,
                    ...(res.status === 429 && Number.isSafeInteger(retryAfter) && retryAfter > 0
                         ? { retryAfter }
                         : {}),
               };
          }

          return { ok: true };
     } catch (error) {
          console.error("[telegram] Exception while sending message:", error);
          return {
               ok: false,
               status: 502,
               description: "Network error while contacting Telegram",
          };
     }
}

/**
 * Formats and sends a Payment Execution Notification to Telegram.
 */
export async function sendPaymentTelegramNotification(
     chatId: string,
     data: PaymentNotificationDataForTelegram
): Promise<boolean> {
     return (await sendPaymentTelegramNotificationDetailed(chatId, data)).ok;
}

export async function sendPaymentTelegramNotificationDetailed(
     chatId: string,
     data: PaymentNotificationDataForTelegram
): Promise<TelegramSendResult> {
     const successCount = data.results.filter((r) => r.status === "success").length;
     const failedCount = data.results.filter((r) => r.status === "failed").length;
     const totalSats = data.results
          .filter((r) => r.status === "success")
          .reduce((sum, r) => sum + r.amount, 0);

     const statusLabel =
          failedCount === 0
               ? "Success"
               : failedCount === data.results.length
               ? "Failed"
               : "Partial Success";
     const dateFormatted = data.timestamp.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

     let rowsHtml = data.results
          .map((r) => {
               const statusStr = r.status === "success" ? "Sent" : "Failed";
               const errorMsg = r.errorMessage ? `\n   ┗ <i>${escapeHtml(r.errorMessage)}</i>` : "";
               return `• <code>${escapeHtml(r.recipient)}</code>\n   <b>${r.amount.toLocaleString()} ${r.currency}</b> — ${statusStr}${errorMsg}`;
          })
          .join("\n\n");

     const textHtml = `
<b>Sallty Payment Report</b>

<b>Plan:</b> ${escapeHtml(data.subscriptionName)}
<b>Time:</b> ${dateFormatted}

<b>Total Sent:</b> <code>${totalSats.toLocaleString()} sats</code>
<b>Status:</b> ${statusLabel} (${successCount}/${data.results.length})

<b>Recipients:</b>
${rowsHtml}

<i>Sent via Sallty Automated Payments</i>
`.trim();

     return sendTelegramMessage(chatId, textHtml);
}

/** Helper to escape HTML special characters for Telegram HTML mode */
function escapeHtml(text: string): string {
     return text
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
}

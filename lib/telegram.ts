import crypto from "crypto";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || "SalltyAlertsBot";
const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret-key-at-least-32-chars";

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
 * Format: user_id.timestamp.hmac
 */
export function generateTelegramConnectToken(userId: string): string {
     const timestamp = Date.now();
     const payload = `${userId}:${timestamp}`;
     const hmac = crypto.createHmac("sha256", JWT_SECRET).update(payload).digest("hex").slice(0, 16);
     const rawToken = `${userId}_${timestamp}_${hmac}`;
     return Buffer.from(rawToken).toString("base64url");
}

/**
 * Verifies a Telegram connection token.
 * Returns userId if valid and not expired (24 hours TTL), otherwise null.
 */
export function verifyTelegramConnectToken(token: string): string | null {
     try {
          const rawToken = Buffer.from(token, "base64url").toString("utf8");
          const parts = rawToken.split("_");
          if (parts.length !== 3) return null;

          const [userId, timestampStr, hmac] = parts;
          const timestamp = parseInt(timestampStr, 10);
          if (isNaN(timestamp)) return null;

          // Check token expiry (24 hours)
          if (Date.now() - timestamp > 24 * 60 * 60 * 1000) {
               return null;
          }

          const payload = `${userId}:${timestampStr}`;
          const expectedHmac = crypto.createHmac("sha256", JWT_SECRET).update(payload).digest("hex").slice(0, 16);

          if (crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expectedHmac))) {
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
export async function sendTelegramMessage(chatId: string, textHtml: string): Promise<boolean> {
     if (!TELEGRAM_BOT_TOKEN) {
          console.log("[telegram] TELEGRAM_BOT_TOKEN not configured in env, skipping notification");
          return false;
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

          if (!res.ok) {
               const errText = await res.text();
               console.error("[telegram] Send message failed:", errText);
               return false;
          }

          return true;
     } catch (error) {
          console.error("[telegram] Exception while sending message:", error);
          return false;
     }
}

/**
 * Formats and sends a Payment Execution Notification to Telegram.
 */
export async function sendPaymentTelegramNotification(
     chatId: string,
     data: PaymentNotificationDataForTelegram
): Promise<boolean> {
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

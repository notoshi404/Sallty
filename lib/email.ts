import nodemailer from "nodemailer";

interface PaymentResultForEmail {
     recipient: string;
     amount: number;
     currency: string;
     status: "success" | "failed";
     errorMessage?: string | null;
}

interface PaymentNotificationData {
     subscriptionName: string;
     results: PaymentResultForEmail[];
     timestamp: Date;
}

/**
 * Creates a nodemailer transporter from environment variables.
 * Returns null if email is not configured.
 */
function createTransporter() {
     const host = process.env.EMAIL_SERVER_HOST;
     const port = process.env.EMAIL_SERVER_PORT;

     if (!host || !port) {
          return null;
     }

     return nodemailer.createTransport({
          host,
          port: parseInt(port, 10),
          secure: parseInt(port, 10) === 465,
          auth:
               process.env.EMAIL_SERVER_USER && process.env.EMAIL_SERVER_PASSWORD
                    ? {
                         user: process.env.EMAIL_SERVER_USER,
                         pass: process.env.EMAIL_SERVER_PASSWORD,
                    }
                    : undefined,
     });
}

/**
 * Sends a payment notification email to the user.
 * Gracefully skips if email is not configured or recipient has no email.
 */
export async function sendPaymentNotification(
     toEmail: string,
     data: PaymentNotificationData
): Promise<boolean> {
     const transporter = createTransporter();
     if (!transporter) {
          console.log("[email] Email not configured, skipping notification");
          return false;
     }

     const from = process.env.EMAIL_FROM || "noreply@sall.local";
     const successCount = data.results.filter((r) => r.status === "success").length;
     const failedCount = data.results.filter((r) => r.status === "failed").length;
     const totalSats = data.results
          .filter((r) => r.status === "success")
          .reduce((sum, r) => sum + r.amount, 0);

     const statusEmoji = failedCount === 0 ? "✅" : failedCount === data.results.length ? "❌" : "⚠️";
     const subject = `${statusEmoji} Sallty Payment: ${data.subscriptionName} — ${successCount}/${data.results.length} successful`;

     const resultsRows = data.results
          .map(
               (r) => `
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid rgba(100,100,120,0.2); font-family: monospace; font-size: 13px; color: #555;">
          ${r.recipient}
        </td>
        <td style="padding: 10px 14px; border-bottom: 1px solid rgba(100,100,120,0.2); font-weight: 600; color: #f7931a;">
          ${r.amount.toLocaleString()} ${r.currency}
        </td>
        <td style="padding: 10px 14px; border-bottom: 1px solid rgba(100,100,120,0.2);">
          <span style="
            display: inline-block;
            padding: 3px 10px;
            border-radius: 99px;
            font-size: 12px;
            font-weight: 600;
            background: ${r.status === "success" ? "rgba(74,222,128,0.15)" : "rgba(248,113,113,0.15)"};
            color: ${r.status === "success" ? "#16a34a" : "#dc2626"};
          ">
            ${r.status === "success" ? "✓ Sent" : "✗ Failed"}
          </span>
        </td>
      </tr>
      ${r.status === "failed" && r.errorMessage
                    ? `<tr><td colspan="3" style="padding: 4px 14px 10px; font-size: 12px; color: #dc2626; border-bottom: 1px solid rgba(100,100,120,0.2);">↳ ${r.errorMessage}</td></tr>`
                    : ""
               }
    `
          )
          .join("");

     const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin: 0; padding: 0; background-color: #f9fafb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <div style="max-width: 560px; margin: 0 auto; padding: 32px 16px;">

    <!-- Header -->
    <div style="text-align: center; margin-bottom: 28px;">
      <div style="font-size: 28px; font-weight: 800; color: #f7931a; letter-spacing: -0.5px;">⚡ Sallty</div>
      <div style="font-size: 13px; color: #888; margin-top: 4px;">Payment Notification</div>
    </div>

    <!-- Card -->
    <div style="background: #ffffff; border: 1px solid #e5e7eb; border-radius: 16px; overflow: hidden;">

      <!-- Summary -->
      <div style="padding: 24px; border-bottom: 1px solid rgba(100,100,120,0.15);">
        <div style="font-size: 16px; font-weight: 700; color: #222; margin-bottom: 4px;">
          ${data.subscriptionName}
        </div>
        <div style="font-size: 13px; color: #888;">
          ${data.timestamp.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
        </div>
      </div>

      <!-- Stats -->
      <div style="display: flex; padding: 0; border-bottom: 1px solid rgba(100,100,120,0.15);">
        <div style="flex: 1; padding: 16px 24px; text-align: center; ${failedCount === 0 ? "" : "border-right: 1px solid rgba(100,100,120,0.15);"}">
          <div style="font-size: 22px; font-weight: 700; color: #f7931a;">${totalSats.toLocaleString()}</div>
          <div style="font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 1px;">sats sent</div>
        </div>
        ${failedCount > 0
               ? `<div style="flex: 1; padding: 16px 24px; text-align: center;">
                <div style="font-size: 22px; font-weight: 700; color: #dc2626;">${failedCount}</div>
                <div style="font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 1px;">failed</div>
              </div>`
               : ""
          }
      </div>

      <!-- Results Table -->
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background: rgba(100,100,120,0.06);">
            <th style="padding: 10px 14px; text-align: left; font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 1px;">Recipient</th>
            <th style="padding: 10px 14px; text-align: left; font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 1px;">Amount</th>
            <th style="padding: 10px 14px; text-align: left; font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 1px;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${resultsRows}
        </tbody>
      </table>
    </div>

    <!-- Footer -->
    <div style="text-align: center; margin-top: 24px; font-size: 12px; color: #999;">
      You're receiving this because you enabled payment notifications in
      <a href="#" style="color: #f7931a; text-decoration: none;">Sallty Settings</a>.
    </div>

  </div>
</body>
</html>`;

     try {
          await transporter.sendMail({
               from,
               to: toEmail,
               subject,
               html,
          });
          console.log(`[email] Payment notification sent to ${toEmail}`);
          return true;
     } catch (error) {
          console.error("[email] Failed to send payment notification:", error);
          return false;
     }
}

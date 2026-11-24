import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

async function main() {
     process.env.JWT_SECRET = "telegram-webhook-test-secret-0123456789";
     process.env.TELEGRAM_BOT_TOKEN = "test-token";
     process.env.TELEGRAM_WEBHOOK_URL = "https://sallty.example/api/telegram/webhook";
     const { isValidTelegramWebhookSecret, registerTelegramWebhook, sendTelegramMessage } = await import("./telegram");
     const secret = createHmac("sha256", process.env.JWT_SECRET)
          .update("sallty:telegram-webhook:v1")
          .digest("hex");

     assert.equal(isValidTelegramWebhookSecret(secret), true);
     assert.equal(isValidTelegramWebhookSecret("incorrect"), false);
     assert.equal(isValidTelegramWebhookSecret(null), false);

     const registeredUrl = new URL(process.env.TELEGRAM_WEBHOOK_URL);
     registeredUrl.searchParams.set("v", secret.slice(0, 16));
     let getWebhookInfoCalls = 0;
     let setWebhookCalls = 0;
     let shouldRateLimit = true;
     const originalFetch = globalThis.fetch;
     globalThis.fetch = async (input) => {
          const url = String(input);
          if (url.endsWith("/getWebhookInfo")) {
               getWebhookInfoCalls += 1;
               if (shouldRateLimit) {
                    return new Response(JSON.stringify({
                         ok: false,
                         description: "Too Many Requests: retry after 1",
                    }), { status: 429 });
               }
               return new Response(JSON.stringify({
                    ok: true,
                    result: { url: setWebhookCalls ? registeredUrl.toString() : "" },
               }));
          }
          if (url.endsWith("/setWebhook")) {
               setWebhookCalls += 1;
               return new Response(JSON.stringify({ ok: true, result: true }));
          }
          throw new Error(`Unexpected Telegram API request: ${url}`);
     };

     try {
          await assert.rejects(registerTelegramWebhook(), /retry after 1/);
          await assert.rejects(registerTelegramWebhook(), /rate-limited; retry after 1 seconds/);
          assert.equal(getWebhookInfoCalls, 1);

          await new Promise((resolve) => setTimeout(resolve, 1100));
          shouldRateLimit = false;
          await registerTelegramWebhook();
          await registerTelegramWebhook();
          assert.equal(getWebhookInfoCalls, 2);
          assert.equal(setWebhookCalls, 1);
     } finally {
          globalThis.fetch = originalFetch;
     }

     let sendMessageCalls = 0;
     globalThis.fetch = async () => {
          sendMessageCalls += 1;
          return new Response(JSON.stringify({
               ok: false,
               description: "Too Many Requests: retry after 1",
               parameters: { retry_after: 1 },
          }), { status: 429 });
     };

     try {
          const firstSend = await sendTelegramMessage("123", "test");
          assert.equal(firstSend.ok, false);
          if (!firstSend.ok) assert.equal(firstSend.retryAfter, 1);

          const secondSend = await sendTelegramMessage("123", "test");
          assert.equal(secondSend.ok, false);
          assert.equal(sendMessageCalls, 1);

          await new Promise((resolve) => setTimeout(resolve, 1100));
          globalThis.fetch = async () => {
               sendMessageCalls += 1;
               return new Response(JSON.stringify({ ok: true, result: {} }));
          };
          const recoveredSend = await sendTelegramMessage("123", "test");
          assert.equal(recoveredSend.ok, true);
          assert.equal(sendMessageCalls, 2);
     } finally {
          globalThis.fetch = originalFetch;
     }

     console.log("Telegram webhook secret tests passed.");
}

main().catch((error) => {
     console.error(error);
     process.exitCode = 1;
});

import { inngest } from "./client";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import {
     getNextCronExecution,
     parseSleepDuration,
     fetchBtcPriceInUsd,
     convertUsdToSats,
} from "@/lib/utils";
import { sendPaymentNotification } from "@/lib/email";
import { sendPaymentTelegramNotification } from "@/lib/telegram";
import { payLightningInvoice } from "@/lib/wallet/adapter";
import { WalletCredentials } from "@/lib/wallet/types";
import "websocket-polyfill";

/** Safely decrypt a value — returns null and logs a warning if decryption fails */
function safeDecrypt(ciphertext: string | null | undefined, label: string): string | null {
     if (!ciphertext) return null;
     try {
          return decrypt(ciphertext);
     } catch (e) {
          console.error(`[safeDecrypt] Failed to decrypt ${label} — wallet credential may be stale. Re-save the wallet in Settings.`);
          return null;
     }
}

// Event Types
type ZapCreatedEvent = {
     data: {
          subscriptionId: string;
     };
};

type ProcessPaymentEvent = {
     data: {
          subscriptionId: string;
          recipientId?: string;
          recipientAddress?: string;
          forcePayNow?: boolean;
     };
};

export const createPaymentPlan = inngest.createFunction(
     { id: "create-payment-plan" },
     { event: "zap.created" },
     async ({ event, step }) => {
          const { subscriptionId } = event.data;

          console.log("[create-payment-plan] event.data:", JSON.stringify(event.data));

          if (!subscriptionId) {
               console.error("[create-payment-plan] subscriptionId is undefined!");
               return { status: "error", reason: "missing_subscriptionId" };
          }

          const subscription = await step.run("fetch-subscription", async () => {
               return prisma.subscription.findUnique({
                    where: { id: subscriptionId },
                    select: {
                         id: true,
                         isActive: true,
                         cronExpression: true,
                         sleepDuration: true,
                    },
               });
          });

          if (!subscription || !subscription.isActive) return;

          if (subscription.cronExpression) {
               const runDate = getNextCronExecution(subscription.cronExpression);
               await step.sleepUntil("wait-for-cron", runDate);
          }

          await step.sendEvent("schedule-payment", {
               name: "zap.process",
               data: { subscriptionId },
          });
     }
);

interface PaymentResult {
     recipient: string;
     amount: number;
     currency: string;
     status: "success" | "failed";
     errorMessage?: string | null;
}

export const processPayment = inngest.createFunction(
     {
          id: "process-payment",
          cancelOn: [{ event: "zap.cancel", match: "data.subscriptionId" }],
          concurrency: {
               limit: 1,
               key: "event.data.subscriptionId",
          },
     },
     { event: "zap.process" },
     async ({ event, step }) => {
          const { subscriptionId, recipientId, recipientAddress, forcePayNow } = event.data;

          console.log("[process-payment] event.data:", JSON.stringify(event.data));

          if (!subscriptionId) {
               console.error("[process-payment] subscriptionId is undefined!");
               return { status: "error", reason: "missing_subscriptionId" };
          }

          const subscription = await step.run("fetch-subscription", async () => {
               return prisma.subscription.findUnique({
                    where: { id: subscriptionId },
                    select: {
                         id: true,
                         userId: true,
                         isActive: true,
                         nostrWalletConnectUrl: true,
                         walletId: true,
                         wallet: {
                              select: {
                                   provider: true,
                                   nwcUrl: true,
                                   lnbitsUrl: true,
                                   lnbitsApiKey: true,
                                   blinkApiKey: true,
                                   blinkWalletId: true,
                              },
                         },
                         message: true,
                         name: true,
                         cronExpression: true,
                         sleepDuration: true,
                         sendPaymentNotifications: true,
                         recipients: true,
                         user: {
                              select: {
                                   email: true,
                                   sendPaymentNotifications: true,
                                   telegramChatId: true,
                                   sendTelegramNotifications: true,
                              },
                         },
                    },
               });
          });

          if (!subscription) {
               return { status: "skipped", reason: "deleted" };
          }

          // Allow Pay Now to work even on paused subscriptions
          if (!subscription.isActive && !forcePayNow) {
               return { status: "skipped", reason: "inactive" };
          }

          // Build Wallet Credentials based on Wallet relation or Legacy NWC
          let walletCredentials: WalletCredentials | null = null;

          if (subscription.wallet) {
               const w = subscription.wallet;
               const nwcUrl = safeDecrypt(w.nwcUrl, "wallet.nwcUrl");
               const lnbitsApiKey = safeDecrypt(w.lnbitsApiKey, "wallet.lnbitsApiKey");
               const blinkApiKey = safeDecrypt(w.blinkApiKey, "wallet.blinkApiKey");

               // Verify credential decryption according to provider type
               if (w.provider === "NWC" && !nwcUrl) {
                    console.error("[process-payment] NWC URL decrypt failed — please re-save the wallet in Settings.");
                    return { status: "error", reason: "wallet_decrypt_failed", hint: "Re-save wallet in Settings → Wallets" };
               }
               if (w.provider === "LNBITS" && (!lnbitsApiKey || !w.lnbitsUrl)) {
                    console.error("[process-payment] LNbits credentials decrypt failed — please re-save the wallet in Settings.");
                    return { status: "error", reason: "wallet_decrypt_failed", hint: "Re-save wallet in Settings → Wallets" };
               }
               if (w.provider === "BLINK" && !blinkApiKey) {
                    console.error("[process-payment] Blink API key decrypt failed — please re-save the wallet in Settings.");
                    return { status: "error", reason: "wallet_decrypt_failed", hint: "Re-save wallet in Settings → Wallets" };
               }

               walletCredentials = {
                    type: w.provider as "NWC" | "LNBITS" | "BLINK",
                    nwcUrl,
                    lnbitsUrl: w.lnbitsUrl,
                    lnbitsApiKey,
                    blinkApiKey,
                    blinkWalletId: w.blinkWalletId,
               };
          } else if (subscription.nostrWalletConnectUrl) {
               const nwcUrl = safeDecrypt(subscription.nostrWalletConnectUrl, "subscription.nostrWalletConnectUrl");
               if (!nwcUrl) {
                    console.error("[process-payment] Legacy NWC URL decrypt failed.");
                    return { status: "error", reason: "wallet_decrypt_failed", hint: "Re-save wallet in Settings → Wallets" };
               }
               walletCredentials = {
                    type: "NWC",
                    nwcUrl,
               };
          }

          // Fallback: if no wallet on subscription, try the user's default wallet
          if (!walletCredentials) {
               const fallbackWallet = await step.run("fallback-default-wallet", async () => {
                    return prisma.wallet.findFirst({
                         where: { userId: subscription.userId, isDefault: true },
                         select: {
                              provider: true,
                              nwcUrl: true,
                              lnbitsUrl: true,
                              lnbitsApiKey: true,
                              blinkApiKey: true,
                              blinkWalletId: true,
                         },
                    });
               });

               if (fallbackWallet) {
                    console.log("[process-payment] Using fallback default wallet");
                    const fNwcUrl = safeDecrypt(fallbackWallet.nwcUrl, "fallback.nwcUrl");
                    const fLnbitsApiKey = safeDecrypt(fallbackWallet.lnbitsApiKey, "fallback.lnbitsApiKey");
                    const fBlinkApiKey = safeDecrypt(fallbackWallet.blinkApiKey, "fallback.blinkApiKey");

                    if (fallbackWallet.provider === "NWC" && !fNwcUrl) {
                         console.error("[process-payment] Fallback NWC URL decrypt failed.");
                         return { status: "error", reason: "wallet_decrypt_failed", hint: "Re-save wallet in Settings → Wallets" };
                    }
                    if (fallbackWallet.provider === "LNBITS" && (!fLnbitsApiKey || !fallbackWallet.lnbitsUrl)) {
                         console.error("[process-payment] Fallback LNbits credentials decrypt failed.");
                         return { status: "error", reason: "wallet_decrypt_failed", hint: "Re-save wallet in Settings → Wallets" };
                    }
                    if (fallbackWallet.provider === "BLINK" && !fBlinkApiKey) {
                         console.error("[process-payment] Fallback Blink API key decrypt failed.");
                         return { status: "error", reason: "wallet_decrypt_failed", hint: "Re-save wallet in Settings → Wallets" };
                    }

                    walletCredentials = {
                         type: fallbackWallet.provider as "NWC" | "LNBITS" | "BLINK",
                         nwcUrl: fNwcUrl,
                         lnbitsUrl: fallbackWallet.lnbitsUrl,
                         lnbitsApiKey: fLnbitsApiKey,
                         blinkApiKey: fBlinkApiKey,
                         blinkWalletId: fallbackWallet.blinkWalletId,
                    };
               }
          }

          if (!walletCredentials) {
               return { status: "error", reason: "no_wallet_configured" };
          }

          // Determine target recipients
          let targetRecipients = subscription.recipients;
          if (recipientId) {
               const filtered = subscription.recipients.filter((r) => r.id === recipientId);
               if (filtered.length > 0) targetRecipients = filtered;
          } else if (recipientAddress) {
               const filtered = subscription.recipients.filter((r) => r.lightningAddress === recipientAddress);
               if (filtered.length > 0) targetRecipients = filtered;
          }

          // Process Payments using Unified Wallet Adapter
          const results: PaymentResult[] = [];

          for (const recipient of targetRecipients) {
               const paymentResult = await step.run(`pay-recipient-${recipient.id}`, async () => {
                    let satoshiAmount = recipient.amount ?? 0;
                    if (recipient.currency === "USD") {
                         try {
                              const btcPrice = await fetchBtcPriceInUsd();
                              satoshiAmount = convertUsdToSats(recipient.amount, btcPrice);
                         } catch (err) {
                              console.warn("Failed to fetch USD price, fallback to raw amount as sats", err);
                         }
                    }

                    const execResult = await payLightningInvoice(
                         walletCredentials!,
                         recipient.lightningAddress,
                         satoshiAmount,
                         subscription.message ?? undefined
                    );

                    // Log payment
                    await prisma.paymentLog.create({
                         data: {
                              subscriptionId: subscription.id,
                              recipientAddress: recipient.lightningAddress,
                              amount: recipient.amount ?? 0,
                              currency: recipient.currency ?? "SATS",
                              satoshiAmount: satoshiAmount,
                              status: execResult.status,
                              errorMessage: execResult.errorMessage || null,
                              preimage: execResult.preimage || null,
                         },
                    });

                    return {
                         recipient: recipient.lightningAddress,
                         amount: satoshiAmount,
                         currency: recipient.currency ?? "SATS",
                         status: execResult.status,
                         errorMessage: execResult.errorMessage || null,
                    };
               });

               results.push(paymentResult);
          }

          // Update Subscription Stats
          await step.run("update-stats", async () => {
               const successCount = results.filter((r) => r.status === "success").length;
               const failCount = results.filter((r) => r.status === "failed").length;
               const allFailed = successCount === 0 && failCount > 0;

               await prisma.$transaction(async (tx) => {
                    const currentSub = await tx.subscription.findUnique({
                         where: { id: subscriptionId },
                         select: { retryCount: true },
                    });

                    if (!currentSub) return;

                    const newRetryCount = allFailed ? currentSub.retryCount + 1 : 0;
                    const shouldDeactivate = allFailed && newRetryCount >= 3;

                    await tx.subscription.update({
                         where: { id: subscriptionId },
                         data: {
                              lastEventDateTime: new Date(),
                              numSuccessfulPayments: { increment: successCount },
                              numFailedPayments: { increment: failCount },
                              retryCount: newRetryCount,
                              ...(allFailed
                                   ? { lastFailedPaymentDateTime: new Date() }
                                   : { lastSuccessfulPaymentDateTime: new Date() }),
                              ...(shouldDeactivate ? { isActive: false } : {}),
                         },
                    });
               });
          });

          // Send Execution Notifications (Email & Telegram independently)
          await step.run("send-notification", async () => {
               const subWantsNotifications = subscription.sendPaymentNotifications !== false;
               const userEmail = subscription.user?.email;
               const emailEnabled = subscription.user?.sendPaymentNotifications !== false;

               const telegramChatId = subscription.user?.telegramChatId;
               const telegramEnabled = subscription.user?.sendTelegramNotifications !== false;

               let emailSent = false;
               let telegramSent = false;

               // Send Email Notification
               if (subWantsNotifications && emailEnabled && userEmail) {
                    try {
                         emailSent = await sendPaymentNotification(userEmail, {
                              subscriptionName: subscription.name || "Payment Plan",
                              results,
                              timestamp: new Date(),
                         });
                    } catch (e) {
                         console.error("[inngest] Email dispatch error:", e);
                    }
               }

               // Send Telegram Notification
               if (subWantsNotifications && telegramEnabled && telegramChatId) {
                    try {
                         telegramSent = await sendPaymentTelegramNotification(telegramChatId, {
                              subscriptionName: subscription.name || "Payment Plan",
                              results,
                              timestamp: new Date(),
                         });
                    } catch (e) {
                         console.error("[inngest] Telegram dispatch error:", e);
                    }
               }

               return { emailSent, telegramSent };
          });

          // Schedule Next Run if not a single recipient retry
          if (!recipientId && !recipientAddress) {
               const nextRun = await step.run("schedule-next", async () => {
                    const sub = await prisma.subscription.findUnique({
                         where: { id: subscriptionId },
                         select: {
                              isActive: true,
                              cronExpression: true,
                              sleepDuration: true,
                         },
                    });

                    if (!sub || !sub.isActive) return null;

                    let nextDate: Date | undefined;

                    if (sub.cronExpression) {
                         nextDate = getNextCronExecution(sub.cronExpression);
                    } else if (sub.sleepDuration) {
                         const duration = parseSleepDuration(sub.sleepDuration);
                         if (duration) {
                              nextDate = new Date(Date.now() + duration);
                         }
                    }

                    return nextDate;
               });

               if (nextRun) {
                    await step.sleepUntil("wait-for-next-run", new Date(nextRun));
                    await step.sendEvent("schedule-next-payment", {
                         name: "zap.process",
                         data: { subscriptionId },
                    });
               }
          }

          return { results };
     }
);

import { sendPaymentNotification } from "./email";

export interface NotificationPayload {
     subscriptionName: string;
     results: Array<{
          recipient: string;
          amount: number;
          currency: string;
          status: "success" | "failed";
          errorMessage?: string | null;
     }>;
     timestamp: Date;
}

/**
 * Dispatches payment execution notifications via Email
 */
export async function dispatchPaymentNotifications(
     email: string | null | undefined,
     payload: NotificationPayload
) {
     if (!email) return;

     try {
          await sendPaymentNotification(email, payload);
     } catch (e) {
          console.warn("Email notification error:", e);
     }
}

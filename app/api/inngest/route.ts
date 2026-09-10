import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { createPaymentPlan, processPayment } from "@/inngest/functions";

export const { GET, POST, PUT } = serve({
     client: inngest,
     functions: [createPaymentPlan, processPayment],
});

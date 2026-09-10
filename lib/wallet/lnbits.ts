import { LightningAddress } from "@getalby/lightning-tools";
import { PaymentExecutionResult } from "./types";

export async function payViaLNbits(
     lnbitsUrl: string,
     lnbitsApiKey: string,
     lightningAddress: string,
     satoshiAmount: number,
     comment?: string
): Promise<PaymentExecutionResult> {
     try {
          // 1. Request Bolt11 Invoice from Lightning Address
          const ln = new LightningAddress(lightningAddress);
          await ln.fetch();

          const invoice = await ln.requestInvoice({
               satoshi: satoshiAmount,
               comment: comment ?? undefined,
          });

          // Normalize host URL
          const baseUrl = lnbitsUrl.replace(/\/$/, "");
          const endpoint = `${baseUrl}/api/v1/payments`;

          // 2. Pay Invoice via LNbits REST API
          const response = await fetch(endpoint, {
               method: "POST",
               headers: {
                    "Content-Type": "application/json",
                    "X-Api-Key": lnbitsApiKey,
               },
               body: JSON.stringify({
                    out: true,
                    bolt11: invoice.paymentRequest,
               }),
          });

          if (!response.ok) {
               const errorData = await response.json().catch(() => ({}));
               throw new Error(errorData?.message || `LNbits API returned HTTP ${response.status}`);
          }

          const data = await response.json();
          return {
               status: "success",
               preimage: data?.preimage || data?.payment_hash || null,
          };
     } catch (error: any) {
          console.error(`[LNbits] Payment failed for ${lightningAddress}`, error);
          return {
               status: "failed",
               preimage: null,
               errorMessage: error?.message || "LNbits Payment Failed",
          };
     }
}

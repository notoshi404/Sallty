import { webln } from "@getalby/sdk";
import { LightningAddress } from "@getalby/lightning-tools";
import "websocket-polyfill";
import { PaymentExecutionResult } from "./types";

export async function payViaNwc(
     nwcUrl: string,
     lightningAddress: string,
     satoshiAmount: number,
     comment?: string
): Promise<PaymentExecutionResult> {
     const noswebln = new webln.NostrWebLNProvider({
          nostrWalletConnectUrl: nwcUrl,
     });

     try {
          await noswebln.enable();

          const ln = new LightningAddress(lightningAddress);
          await ln.fetch();

          const invoice = await ln.requestInvoice({
               satoshi: satoshiAmount,
               comment: comment ?? undefined,
          });

          const response = await noswebln.sendPayment(invoice.paymentRequest);
          return {
               status: "success",
               preimage: response.preimage ?? null,
          };
     } catch (error: any) {
          console.error(`[NWC] Payment failed for ${lightningAddress}`, error);
          return {
               status: "failed",
               preimage: null,
               errorMessage: error?.message || "NWC Payment Failed",
          };
     } finally {
          try {
               noswebln.close();
          } catch (e) {
               // Non-critical cleanup
          }
     }
}

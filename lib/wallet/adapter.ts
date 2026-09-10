import { WalletCredentials, PaymentExecutionResult } from "./types";
import { payViaNwc } from "./nwc";
import { payViaLNbits } from "./lnbits";
import { payViaBlink } from "./blink";

export async function payLightningInvoice(
     credentials: WalletCredentials,
     lightningAddress: string,
     satoshiAmount: number,
     comment?: string
): Promise<PaymentExecutionResult> {
     switch (credentials.type) {
          case "NWC": {
               if (!credentials.nwcUrl) {
                    return {
                         status: "failed",
                         preimage: null,
                         errorMessage: "Missing NWC URL for Nostr Wallet Connect",
                    };
               }
               return payViaNwc(credentials.nwcUrl, lightningAddress, satoshiAmount, comment);
          }

          case "LNBITS": {
               if (!credentials.lnbitsUrl || !credentials.lnbitsApiKey) {
                    return {
                         status: "failed",
                         preimage: null,
                         errorMessage: "Missing LNbits Host URL or API Key",
                    };
               }
               return payViaLNbits(
                    credentials.lnbitsUrl,
                    credentials.lnbitsApiKey,
                    lightningAddress,
                    satoshiAmount,
                    comment
               );
          }

          case "BLINK": {
               if (!credentials.blinkApiKey) {
                    return {
                         status: "failed",
                         preimage: null,
                         errorMessage: "Missing Blink API Key",
                    };
               }
               // blinkWalletId is resolved automatically inside payViaBlink if not cached
               return payViaBlink(
                    credentials.blinkApiKey,
                    lightningAddress,
                    satoshiAmount,
                    comment,
                    credentials.blinkWalletId ?? null
               );
          }

          default:
               return {
                    status: "failed",
                    preimage: null,
                    errorMessage: `Unsupported wallet provider type: ${credentials.type}`,
               };
     }
}

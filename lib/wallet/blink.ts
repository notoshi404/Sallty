import { LightningAddress } from "@getalby/lightning-tools";
import { PaymentExecutionResult } from "./types";

const DEFAULT_BLINK_ENDPOINT = "https://api.blink.sv/graphql";

// Query to fetch BTC wallet ID from the account (same as LNbits _init_wallet_id)
const BALANCE_QUERY = `
query Me {
  me {
    defaultAccount {
      wallets {
        id
        walletCurrency
        balance
      }
    }
  }
}
`;

const PAY_INVOICE_MUTATION = `
mutation LnInvoicePaymentSend($input: LnInvoicePaymentInput!) {
  lnInvoicePaymentSend(input: $input) {
    status
    errors {
      message
      code
    }
  }
}
`;

function getEndpoint(): string {
     return process.env.BLINK_API_ENDPOINT || DEFAULT_BLINK_ENDPOINT;
}

function getAuthHeaders(blinkApiKey: string): Record<string, string> {
     return {
          "Content-Type": "application/json",
          "X-API-KEY": blinkApiKey,
     };
}

/**
 * Automatically resolves the BTC Wallet ID from the Blink API token.
 * Mirrors LNbits _init_wallet_id() — no need for user to enter it manually.
 */
export async function resolveBlinkWalletId(blinkApiKey: string): Promise<string> {
     const response = await fetch(getEndpoint(), {
          method: "POST",
          headers: getAuthHeaders(blinkApiKey),
          body: JSON.stringify({ query: BALANCE_QUERY, variables: {} }),
     });

     if (!response.ok) {
          throw new Error(`Blink API returned HTTP ${response.status}`);
     }

     const result = await response.json();
     const wallets: { id: string; walletCurrency: string }[] =
          result?.data?.me?.defaultAccount?.wallets ?? [];

     const btcWallet = wallets.find((w) => w.walletCurrency === "BTC");
     if (!btcWallet) {
          throw new Error("No BTC wallet found in Blink account");
     }

     return btcWallet.id;
}

export async function payViaBlink(
     blinkApiKey: string,
     lightningAddress: string,
     satoshiAmount: number,
     comment?: string,
     /** Optional: pre-resolved wallet ID to skip an extra API call */
     cachedWalletId?: string | null
): Promise<PaymentExecutionResult> {
     try {
          // 1. Resolve BTC wallet ID (auto-fetch if not cached in DB)
          const walletId = cachedWalletId || (await resolveBlinkWalletId(blinkApiKey));

          // 2. Fetch Bolt11 Invoice from Lightning Address
          const ln = new LightningAddress(lightningAddress);
          await ln.fetch();

          const invoice = await ln.requestInvoice({
               satoshi: satoshiAmount,
               comment: comment ?? undefined,
          });

          // 3. Execute Payment via Blink GraphQL API
          const response = await fetch(getEndpoint(), {
               method: "POST",
               headers: getAuthHeaders(blinkApiKey),
               body: JSON.stringify({
                    query: PAY_INVOICE_MUTATION,
                    variables: {
                         input: {
                              paymentRequest: invoice.paymentRequest,
                              walletId,
                              memo: comment || undefined,
                         },
                    },
               }),
          });

          if (!response.ok) {
               throw new Error(`Blink API returned HTTP ${response.status}`);
          }

          const result = await response.json();
          const paymentSend = result?.data?.lnInvoicePaymentSend;

          if (paymentSend?.errors && paymentSend.errors.length > 0) {
               throw new Error(paymentSend.errors[0].message);
          }

          if (paymentSend?.status === "SUCCESS") {
               return {
                    status: "success",
                    preimage: "blink_success_proof",
               };
          }

          throw new Error(`Blink Payment status: ${paymentSend?.status || "UNKNOWN"}`);
     } catch (error: any) {
          console.error(`[Blink] Payment failed for ${lightningAddress}`, error);
          return {
               status: "failed",
               preimage: null,
               errorMessage: error?.message || "Blink API Payment Failed",
          };
     }
}

export type WalletProviderType = "NWC" | "LNBITS" | "BLINK";

export interface WalletCredentials {
     type: WalletProviderType;
     nwcUrl?: string | null;
     lnbitsUrl?: string | null;
     lnbitsApiKey?: string | null;
     blinkApiKey?: string | null;
     blinkWalletId?: string | null;
}

export interface PaymentExecutionResult {
     status: "success" | "failed";
     preimage: string | null;
     errorMessage?: string | null;
}

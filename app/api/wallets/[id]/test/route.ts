import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { decrypt } from "@/lib/encryption";
import { resolveBlinkWalletId } from "@/lib/wallet/blink";

export const dynamic = "force-dynamic";

export async function GET(
     _request: Request,
     { params }: { params: { id: string } }
) {
     try {
          const session = await getSession();
          if (!session) return new NextResponse("Unauthorized", { status: 401 });

          const wallet = await prisma.wallet.findUnique({
               where: { id: params.id, userId: session.userId },
          });

          if (!wallet) return new NextResponse("Wallet not found", { status: 404 });

          // ── NWC ──────────────────────────────────────────────────────────────
          if (wallet.provider === "NWC") {
               if (!wallet.nwcUrl) {
                    return NextResponse.json({ ok: false, error: "NWC URL not configured" }, { status: 400 });
               }
               // Return decrypted NWC URL — balance is fetched client-side via WebSocket/WebLN
               const nwcUrl = decrypt(wallet.nwcUrl);
               return NextResponse.json({
                    ok: true,
                    provider: "NWC",
                    nwcUrl,
               });
          }

          // ── LNBITS ───────────────────────────────────────────────────────────
          if (wallet.provider === "LNBITS") {
               if (!wallet.lnbitsUrl || !wallet.lnbitsApiKey) {
                    return NextResponse.json({ ok: false, error: "LNbits credentials not configured" }, { status: 400 });
               }
               const apiKey = decrypt(wallet.lnbitsApiKey);
               const baseUrl = wallet.lnbitsUrl.replace(/\/$/, "");

               const res = await fetch(`${baseUrl}/api/v1/wallet`, {
                    headers: { "X-Api-Key": apiKey },
               });

               if (!res.ok) {
                    return NextResponse.json({ ok: false, error: `LNbits returned HTTP ${res.status}` }, { status: 400 });
               }

               const data = await res.json();
               const balanceSats = Math.floor((data.balance ?? 0) / 1000);

               return NextResponse.json({
                    ok: true,
                    provider: "LNBITS",
                    name: data.name,
                    balanceSats,
               });
          }

          // ── BLINK ─────────────────────────────────────────────────────────────
          if (wallet.provider === "BLINK") {
               if (!wallet.blinkApiKey) {
                    return NextResponse.json({ ok: false, error: "Blink API Key not configured" }, { status: 400 });
               }
               const apiKey = decrypt(wallet.blinkApiKey);

               const endpoint = process.env.BLINK_API_ENDPOINT || "https://api.blink.sv/graphql";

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

               const res = await fetch(endpoint, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
                    body: JSON.stringify({ query: BALANCE_QUERY, variables: {} }),
               });

               if (!res.ok) {
                    return NextResponse.json({ ok: false, error: `Blink API returned HTTP ${res.status}` }, { status: 400 });
               }

               const result = await res.json();

               if (result?.errors?.length > 0) {
                    return NextResponse.json({ ok: false, error: result.errors[0].message }, { status: 400 });
               }

               const wallets: { id: string; walletCurrency: string; balance: number }[] =
                    result?.data?.me?.defaultAccount?.wallets ?? [];

               const btcWallet = wallets.find((w) => w.walletCurrency === "BTC");
               if (!btcWallet) {
                    return NextResponse.json({ ok: false, error: "No BTC wallet found in Blink account" }, { status: 400 });
               }

               return NextResponse.json({
                    ok: true,
                    provider: "BLINK",
                    walletId: btcWallet.id,
                    balanceSats: btcWallet.balance,
               });
          }

          return NextResponse.json({ ok: false, error: "Unknown provider" }, { status: 400 });
     } catch (error: any) {
          console.error("Wallet test error:", error);
          return NextResponse.json({ ok: false, error: error?.message || "Connection test failed" }, { status: 500 });
     }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { encrypt } from "@/lib/encryption";
import { isValidNostrWalletConnectUrl } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
     try {
          const session = await getSession();
          if (!session) return new NextResponse("Unauthorized", { status: 401 });

          const wallets = await prisma.wallet.findMany({
               where: { userId: session.userId },
               orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
               select: {
                    id: true,
                    name: true,
                    provider: true,
                    lnbitsUrl: true,
                    blinkWalletId: true,
                    isDefault: true,
                    createdAt: true,
               },
          });

          return NextResponse.json(wallets);
     } catch (error) {
          console.error("Fetch wallets error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

export async function POST(request: Request) {
     try {
          const session = await getSession();
          if (!session) return new NextResponse("Unauthorized", { status: 401 });

          const body = await request.json();
          const { name, provider, nwcUrl, lnbitsUrl, lnbitsApiKey, blinkApiKey, blinkWalletId, isDefault } = body;

          if (!name || !provider) {
               return new NextResponse("Missing required fields: name, provider", { status: 400 });
          }

          let encryptedNwcUrl: string | null = null;
          let encryptedLnbitsApiKey: string | null = null;
          let encryptedBlinkApiKey: string | null = null;

          if (provider === "NWC") {
               if (!nwcUrl || !isValidNostrWalletConnectUrl(nwcUrl)) {
                    return new NextResponse("Invalid Nostr Wallet Connect URL", { status: 400 });
               }
               encryptedNwcUrl = encrypt(nwcUrl);
          } else if (provider === "LNBITS") {
               if (!lnbitsUrl || !lnbitsApiKey) {
                    return new NextResponse("Missing LNbits URL or API Key", { status: 400 });
               }
               encryptedLnbitsApiKey = encrypt(lnbitsApiKey);
          } else if (provider === "BLINK") {
               if (!blinkApiKey) {
                    return new NextResponse("Missing Blink API Key", { status: 400 });
               }
               encryptedBlinkApiKey = encrypt(blinkApiKey);
          } else {
               return new NextResponse("Invalid wallet provider type", { status: 400 });
          }

          // If this is set as default, unset existing default wallets
          if (isDefault) {
               await prisma.wallet.updateMany({
                    where: { userId: session.userId, isDefault: true },
                    data: { isDefault: false },
               });
          }

          const existingCount = await prisma.wallet.count({
               where: { userId: session.userId },
          });

          const newWallet = await prisma.wallet.create({
               data: {
                    userId: session.userId,
                    name,
                    provider,
                    nwcUrl: encryptedNwcUrl,
                    lnbitsUrl: lnbitsUrl || null,
                    lnbitsApiKey: encryptedLnbitsApiKey,
                    blinkApiKey: encryptedBlinkApiKey,
                    blinkWalletId: blinkWalletId || null,
                    isDefault: isDefault || existingCount === 0, // Auto-set first wallet as default
               },
               select: {
                    id: true,
                    name: true,
                    provider: true,
                    isDefault: true,
               },
          });

          return NextResponse.json(newWallet, { status: 201 });
     } catch (error) {
          console.error("Create wallet error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

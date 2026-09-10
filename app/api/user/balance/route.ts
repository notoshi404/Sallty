import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { decrypt } from "@/lib/encryption";
import { webln } from "@getalby/sdk";

export const dynamic = "force-dynamic";

export async function GET() {
     try {
          const session = await getSession();
          if (!session) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          const user = await prisma.user.findUnique({
               where: { id: session.userId },
               select: { nwcUrl: true },
          });

          if (!user?.nwcUrl) {
               return NextResponse.json({ balance: null, error: "No wallet connected" });
          }

          let nwcUrl: string;
          try {
               nwcUrl = decrypt(user.nwcUrl);
          } catch {
               return NextResponse.json({ balance: null, error: "Failed to decrypt wallet" });
          }

          const provider = new webln.NostrWebLNProvider({ nostrWalletConnectUrl: nwcUrl });
          try {
               await provider.enable();
               const { balance } = await provider.getBalance();
               return NextResponse.json({ balance }); // balance is in sats
          } catch (error) {
               console.error("Failed to get balance:", error);
               return NextResponse.json({ balance: null, error: "Could not fetch balance" });
          } finally {
               provider.close();
          }
     } catch (error) {
          console.error("Balance API error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

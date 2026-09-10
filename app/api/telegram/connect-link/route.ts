import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getTelegramConnectUrl } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET() {
     try {
          const session = await getSession();
          if (!session || !session.userId) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          const url = getTelegramConnectUrl(session.userId);
          return NextResponse.json({ url });
     } catch (error) {
          console.error("Get Telegram connect link error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

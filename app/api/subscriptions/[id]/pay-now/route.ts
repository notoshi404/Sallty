import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { inngest } from "@/inngest/client";

export async function POST(
     request: Request,
     { params }: { params: { id: string } }
) {
     try {
          const session = await getSession();
          if (!session || !session.userId) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          const subscription = await prisma.subscription.findUnique({
               where: { id: params.id, userId: session.userId },
               include: { recipients: true },
          });

          if (!subscription) {
               return new NextResponse("Subscription not found", { status: 404 });
          }

          if (!subscription.recipients || subscription.recipients.length === 0) {
               return new NextResponse("No recipients found for this subscription", { status: 400 });
          }

          let recipientId: string | undefined = undefined;
          let recipientAddress: string | undefined = undefined;

          try {
               const body = await request.json();
               if (body?.recipientId) recipientId = body.recipientId;
               if (body?.recipientAddress) recipientAddress = body.recipientAddress;
          } catch {
               // Body is optional
          }

          try {
               await inngest.send({
                    name: "zap.process",
                    data: {
                         subscriptionId: subscription.id,
                         forcePayNow: true,
                         ...(recipientId ? { recipientId } : {}),
                         ...(recipientAddress ? { recipientAddress } : {}),
                    },
               });
          } catch (inngestError) {
               console.error("Inngest pay-now trigger failed:", inngestError);
               return new NextResponse("Failed to trigger payment job", { status: 500 });
          }

          return NextResponse.json({
               success: true,
               message: recipientAddress
                    ? `Retrying payment for ${recipientAddress}`
                    : "Payment triggered successfully",
          });
     } catch (error) {
          console.error("Pay now error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

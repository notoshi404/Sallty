import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { convertToCSV } from "@/lib/export";

export const dynamic = "force-dynamic";

export async function GET() {
     try {
          const session = await getSession();
          if (!session) {
               return new NextResponse("Unauthorized", { status: 401 });
          }

          // Get all subscriptions with recipients for user
          const subscriptions = await prisma.subscription.findMany({
               where: { userId: session.userId },
               include: { recipients: true },
          });

          const paymentLogs = await prisma.paymentLog.findMany({
               where: {
                    subscriptionId: { in: subscriptions.map((s) => s.id) },
               },
               orderBy: { createdAt: "desc" },
          });

          // Enrich payment logs with subscription name and label
          const enrichedPaymentLogs = paymentLogs.map((log: any) => {
               const subscription = subscriptions.find((s) => s.id === log.subscriptionId);
               const recipient = subscription?.recipients.find(
                    (r) => r.lightningAddress === log.recipientAddress
               );

               return {
                    ...log,
                    subscriptionName: subscription?.name || "N/A",
                    recipientLabel: recipient?.label || "N/A",
               };
          });

          // Convert to CSV
          const csv = convertToCSV(enrichedPaymentLogs, [
               "id",
               "createdAt",
               "subscriptionName",
               "recipientAddress",
               "recipientLabel",
               "amount",
               "currency",
               "satoshiAmount",
               "status",
               "errorMessage",
               "preimage",
          ]);

          const timestamp = new Date().toISOString().split("T")[0];

          return new NextResponse(csv, {
               headers: {
                    "Content-Type": "text/csv;charset=utf-8",
                    "Content-Disposition": `attachment; filename="sall-payments-${timestamp}.csv"`,
               },
          });
     } catch (error) {
          console.error("Export payments error:", error);
          return new NextResponse("Failed to export payments", { status: 500 });
     }
}

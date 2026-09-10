import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { formatSats, formatDate } from "@/lib/utils";
import { PublicReceiptClient } from "./components/PublicReceiptClient";

interface PageProps {
     params: { id: string };
}

export default async function PublicReceiptPage({ params }: PageProps) {
     const payment = await prisma.paymentLog.findUnique({
          where: { id: params.id },
     });

     if (!payment) notFound();

     let subscriptionName = "Payment Plan";
     if (payment.subscriptionId) {
          const sub = await prisma.subscription.findUnique({
               where: { id: payment.subscriptionId },
               select: { name: true },
          });
          if (sub?.name) subscriptionName = sub.name;
     }

     return (
          <div className="min-h-screen bg-base-200/50 py-12 px-4 flex items-center justify-center">
               <PublicReceiptClient payment={payment} subscriptionName={subscriptionName} />
          </div>
     );
}

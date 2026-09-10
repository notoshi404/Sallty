import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { DashboardStats } from "./components/DashboardStats";
import { SubscriptionList } from "./components/SubscriptionList";
import { RecentPayments } from "./components/RecentPayments";
import { PaymentChart } from "./components/PaymentChart";
import { ExportButtons } from "./components/ExportButtons";
import { DashboardAutoRefresh } from "./components/DashboardAutoRefresh";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
     const session = await getSession();
     if (!session) redirect("/login");

     const subscriptions = await prisma.subscription.findMany({
          where: { userId: session.userId },
          include: { recipients: true },
          orderBy: { createdAt: "desc" },
     });

     const subscriptionIds = subscriptions.map((s) => s.id);

     // Use DB aggregation for accurate total stats
     const [statsAgg, recentPaymentLogs] = await Promise.all([
          prisma.paymentLog.groupBy({
               by: ["status"],
               where: { subscriptionId: { in: subscriptionIds } },
               _count: { id: true },
               _sum: { satoshiAmount: true },
          }),
          prisma.paymentLog.findMany({
               where: { subscriptionId: { in: subscriptionIds } },
               orderBy: { createdAt: "desc" },
               take: 100,
          }),
     ]);

     const successStats = statsAgg.find((s) => s.status === "success");
     const failedStats = statsAgg.find((s) => s.status === "failed");

     const totalSubs = subscriptions.length;
     const activeSubs = subscriptions.filter(
          (s) => s.isActive && s.retryCount < 3
     ).length;
     const totalRecipients = subscriptions.reduce(
          (sum, s) => sum + s.recipients.length,
          0
     );
     const totalPayments = successStats?._count?.id || 0;
     const totalSatsPaid = successStats?._sum?.satoshiAmount || 0;
     const failedPayments = failedStats?._count?.id || 0;
     const successRate =
          totalPayments + failedPayments > 0
               ? Math.round((totalPayments / (totalPayments + failedPayments)) * 100)
               : 0;

     // Chart data from recent 100 logs
     const chartData: { date: string; success: number; failed: number; sats: number }[] = [];
     for (let i = 29; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const dateStr = d.toISOString().split("T")[0];
          const dayLogs = recentPaymentLogs.filter(
               (p: any) => p.createdAt.toISOString().split("T")[0] === dateStr
          );
          chartData.push({
               date: dateStr.slice(5),
               success: dayLogs.filter((p: any) => p.status === "success").length,
               failed: dayLogs.filter((p: any) => p.status === "failed").length,
               sats: dayLogs
                    .filter((p: any) => p.status === "success")
                    .reduce((s: number, p: any) => s + p.satoshiAmount, 0),
          });
     }

     return (
          <>
               <DashboardAutoRefresh interval={30000} />

               <div className="flex justify-between items-center gap-4 flex-wrap">
                    <h1 className="section-title">Dashboard</h1>
                    <div className="flex gap-2">
                         <ExportButtons />
                         <Link href="/create">
                              <button className="btn btn-gradient btn-sm gap-1">
                                   <Plus size={16} /> New Payment
                              </button>
                         </Link>
                    </div>
               </div>

               <DashboardStats
                    totalSubs={totalSubs}
                    activeSubs={activeSubs}
                    totalRecipients={totalRecipients}
                    totalPayments={totalPayments}
                    totalSatsPaid={totalSatsPaid}
                    successRate={successRate}
               />

               <div className="glass-card p-6">
                    <h2 className="font-bold text-lg mb-4">Payment Activity (30 days)</h2>
                    <PaymentChart data={chartData} />
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="glass-card p-6">
                         <h2 className="font-bold text-lg mb-4">
                              Your Subscriptions ({totalSubs})
                         </h2>
                         <SubscriptionList subscriptions={subscriptions} />
                    </div>

                    <div className="glass-card p-6">
                         <h2 className="font-bold text-lg mb-4">Recent Payments</h2>
                         <RecentPayments payments={recentPaymentLogs.slice(0, 20)} />
                    </div>
               </div>
          </>
     );
}

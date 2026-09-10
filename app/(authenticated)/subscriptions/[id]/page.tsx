import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { formatSats, formatDate } from "@/lib/utils";
import { SubscriptionActions } from "./components/SubscriptionActions";
import { SubscriptionAutoRefresh } from "./components/SubscriptionAutoRefresh";
import { SubscriptionMiniChart } from "./components/SubscriptionMiniChart";
import { SubscriptionPaymentHistory } from "./components/SubscriptionPaymentHistory";
import Link from "next/link";
import clsx from "clsx";

interface PageProps {
     params: { id: string };
}

export default async function SubscriptionDetailPage({ params }: PageProps) {
     const session = await getSession();
     if (!session) redirect("/login");

     const subscription = await prisma.subscription.findUnique({
          where: {
               id: params.id,
               userId: session.userId,
          },
          include: {
               recipients: true,
          },
     });

     if (!subscription) notFound();

     const paymentLogs = await prisma.paymentLog.findMany({
          where: { subscriptionId: subscription.id },
          orderBy: { createdAt: "desc" },
          take: 100,
     });

     // Build last 14 days chart data for this subscription
     const now = new Date();
     const chartDataMap: Record<string, { date: string; sats: number; success: number; failed: number }> = {};

     for (let i = 13; i >= 0; i--) {
          const d = new Date(now);
          d.setDate(d.getDate() - i);
          const dateStr = d.toISOString().slice(5, 10); // MM-DD
          chartDataMap[dateStr] = { date: dateStr, sats: 0, success: 0, failed: 0 };
     }

     for (const log of paymentLogs) {
          const dateStr = new Date(log.createdAt).toISOString().slice(5, 10);
          if (chartDataMap[dateStr]) {
               if (log.status === "success") {
                    chartDataMap[dateStr].success += 1;
                    chartDataMap[dateStr].sats += log.satoshiAmount;
               } else {
                    chartDataMap[dateStr].failed += 1;
               }
          }
     }

     const chartData = Object.values(chartDataMap);
     const totalAmount = subscription.recipients.reduce((s, r) => s + r.amount, 0);
     const schedule = subscription.cronExpression
          ? `Cron: ${subscription.cronExpression}`
          : `Every ${subscription.sleepDuration}`;

     return (
          <>
               <SubscriptionAutoRefresh interval={30000} />

               <div className="max-w-4xl mx-auto space-y-6">
                    {/* Breadcrumbs */}
                    <div className="flex items-center gap-2 text-sm text-base-content/60">
                         <Link href="/dashboard" className="hover:text-primary">
                              Dashboard
                         </Link>
                         <span>/</span>
                         <span>Subscription Details</span>
                    </div>

                    {/* Header Banner */}
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-base-200/50 p-6 rounded-3xl border border-base-content/10">
                         <div>
                              <div className="flex items-center gap-3">
                                   <h1 className="text-3xl font-extrabold">{subscription.name || "Payment Plan"}</h1>
                                   <span
                                        className={clsx(
                                             "badge badge-lg font-bold",
                                             subscription.isActive ? "badge-success text-white" : "badge-ghost"
                                        )}
                                   >
                                        {subscription.isActive ? "Active" : "Paused"}
                                   </span>
                              </div>
                              <p className="text-xs text-base-content/50 font-mono mt-1">ID: {subscription.id}</p>
                         </div>

                         <SubscriptionActions
                              subscriptionId={subscription.id}
                              isActive={subscription.isActive}
                         />
                    </div>

                    {/* Stat Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                         <div className="stat-card">
                              <span className="stat-label">Total Amount</span>
                              <div className="stat-value">{formatSats(totalAmount)}</div>
                              <span className="text-xs">sats per run</span>
                         </div>
                         <div className="stat-card">
                              <span className="stat-label">Schedule</span>
                              <div className="text-lg font-bold text-base-content">{schedule}</div>
                              <span className="text-xs">
                                   {subscription.isActive ? "Next run scheduled" : "Currently paused"}
                              </span>
                         </div>
                         <div className="stat-card">
                              <span className="stat-label">Success Rate</span>
                              <div className="stat-value text-accent">
                                   {subscription.numSuccessfulPayments + subscription.numFailedPayments > 0
                                        ? Math.round(
                                             (subscription.numSuccessfulPayments /
                                                  (subscription.numSuccessfulPayments +
                                                       subscription.numFailedPayments)) *
                                                  100
                                        )
                                        : 0}
                                   %
                              </div>
                              <span className="text-xs">
                                   {subscription.numSuccessfulPayments} successful runs
                              </span>
                         </div>
                    </div>

                    {/* Payment Activity Mini Chart */}
                    <div className="glass-card p-6">
                         <h2 className="section-title text-base font-bold mb-4">Payment Volume Activity (Last 14 Days)</h2>
                         <SubscriptionMiniChart data={chartData} />
                    </div>

                    {/* Recipients List */}
                    <div className="glass-card p-6">
                         <h2 className="section-title text-base font-bold mb-4">Recipients ({subscription.recipients.length})</h2>
                         <div className="overflow-x-auto">
                              <table className="table">
                                   <thead>
                                        <tr>
                                             <th>Address</th>
                                             <th>Amount</th>
                                             <th>Label</th>
                                        </tr>
                                   </thead>
                                   <tbody>
                                        {subscription.recipients.map((r) => (
                                             <tr key={r.id} className="hover:bg-base-300/20">
                                                  <td className="font-mono text-xs">{r.lightningAddress}</td>
                                                  <td className="font-bold text-primary">{formatSats(r.amount)} sats</td>
                                                  <td className="text-base-content/60 text-xs">{r.label || "-"}</td>
                                             </tr>
                                        ))}
                                   </tbody>
                              </table>
                         </div>
                    </div>

                    {/* Payment History Section */}
                    <div className="glass-card p-6">
                         <h2 className="section-title text-base font-bold mb-4">Payment History & Verification Receipts</h2>
                         <SubscriptionPaymentHistory payments={paymentLogs} />
                    </div>
               </div>
          </>
     );
}

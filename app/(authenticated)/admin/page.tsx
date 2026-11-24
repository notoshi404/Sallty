import { redirect } from "next/navigation";
import { getAdminUser, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
     const session = await getSession();
     if (!session) redirect("/login");

     const admin = await getAdminUser();
     if (!admin) redirect("/dashboard");

     await prisma.adminAuditLog.create({
          data: {
               adminUserId: admin.id,
               action: "view_operations_dashboard",
          },
     });

     const [
          userCount,
          activeSubscriptionCount,
          paymentCount,
          failedPaymentCount,
          recentUsers,
          recentPayments,
     ] = await Promise.all([
          prisma.user.count(),
          prisma.subscription.count({ where: { isActive: true } }),
          prisma.paymentLog.count(),
          prisma.paymentLog.count({ where: { status: "failed" } }),
          prisma.user.findMany({
               orderBy: { createdAt: "desc" },
               take: 20,
               select: {
                    publicKey: true,
                    displayName: true,
                    role: true,
                    createdAt: true,
                    lastLoginAt: true,
                    _count: { select: { subscriptions: true } },
               },
          }),
          prisma.paymentLog.findMany({
               orderBy: { createdAt: "desc" },
               take: 20,
               select: {
                    id: true,
                    subscriptionId: true,
                    satoshiAmount: true,
                    status: true,
                    createdAt: true,
               },
          }),
     ]);

     const stats = [
          { label: "Users", value: userCount },
          { label: "Active subscriptions", value: activeSubscriptionCount },
          { label: "Payments", value: paymentCount },
          { label: "Failed payments", value: failedPaymentCount },
     ];

     return (
          <>
               <div>
                    <h1 className="section-title">Operations</h1>
                    <p className="text-sm text-base-content/60 mt-1">Read-only service overview</p>
               </div>

               <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Service metrics">
                    {stats.map((stat) => (
                         <div className="glass-card p-5" key={stat.label}>
                              <p className="stat-label">{stat.label}</p>
                              <p className="text-2xl font-bold mt-2">{stat.value.toLocaleString()}</p>
                         </div>
                    ))}
               </section>

               <section className="glass-card p-5 overflow-x-auto">
                    <h2 className="font-bold text-lg mb-4">Recent users</h2>
                    <table className="table table-sm">
                         <thead>
                              <tr>
                                   <th>User</th>
                                   <th>Role</th>
                                   <th>Subscriptions</th>
                                   <th>Joined</th>
                                   <th>Last login</th>
                              </tr>
                         </thead>
                         <tbody>
                              {recentUsers.map((user) => (
                                   <tr key={user.publicKey}>
                                        <td>
                                             <div className="font-medium">{user.displayName || "Nostr user"}</div>
                                             <div className="font-mono text-xs opacity-50">
                                                  {user.publicKey.slice(0, 8)}…{user.publicKey.slice(-6)}
                                             </div>
                                        </td>
                                        <td>{user.role}</td>
                                        <td>{user._count.subscriptions}</td>
                                        <td>{user.createdAt.toLocaleDateString()}</td>
                                        <td>{user.lastLoginAt?.toLocaleString() || "Never"}</td>
                                   </tr>
                              ))}
                         </tbody>
                    </table>
               </section>

               <section className="glass-card p-5 overflow-x-auto">
                    <h2 className="font-bold text-lg mb-4">Recent payments</h2>
                    <table className="table table-sm">
                         <thead>
                              <tr>
                                   <th>Payment</th>
                                   <th>Subscription</th>
                                   <th>Amount</th>
                                   <th>Status</th>
                                   <th>Created</th>
                              </tr>
                         </thead>
                         <tbody>
                              {recentPayments.map((payment) => (
                                   <tr key={payment.id}>
                                        <td className="font-mono text-xs">{payment.id.slice(0, 10)}</td>
                                        <td className="font-mono text-xs">{payment.subscriptionId.slice(0, 10)}</td>
                                        <td>{payment.satoshiAmount.toLocaleString()} sats</td>
                                        <td>
                                             <span className={payment.status === "success" ? "text-success" : "text-error"}>
                                                  {payment.status}
                                             </span>
                                        </td>
                                        <td>{payment.createdAt.toLocaleString()}</td>
                                   </tr>
                              ))}
                         </tbody>
                    </table>
               </section>
          </>
     );
}

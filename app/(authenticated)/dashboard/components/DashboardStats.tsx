import { formatSats } from "@/lib/utils";

interface DashboardStatsProps {
     totalSubs: number;
     activeSubs: number;
     totalRecipients: number;
     totalPayments: number;
     totalSatsPaid: number;
     successRate: number;
}

export function DashboardStats({
     totalSubs,
     activeSubs,
     totalRecipients,
     totalPayments,
     totalSatsPaid,
     successRate,
}: DashboardStatsProps) {
     const stats = [
          {
               label: "Active Plans",
               value: activeSubs.toString(),
               sub: `${ totalSubs } total`,
          },
          {
               label: "Recipients",
               value: totalRecipients.toString(),
               sub: "unique addresses",          },
          {
               label: "Payments Sent",
               value: totalPayments.toString(),
               sub: `${ successRate }% success rate`,
          },
          {
               label: "Total Sats Paid",
               value: formatSats(totalSatsPaid),
               sub: "all time",
          },
     ];

     return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
               {stats.map((stat) => (
                    <div key={stat.label} className="stat-card">
                         <div className="flex items-center gap-2">
                              <span className="stat-label">{stat.label}</span>
                         </div>
                         <div className="stat-value">{stat.value}</div>
                         <span className="text-xs text-base-content/50">{stat.sub}</span>
                    </div>
               ))}
          </div>
     );
}

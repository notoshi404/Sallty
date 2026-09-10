"use client";

import {
     BarChart,
     Bar,
     XAxis,
     YAxis,
     Tooltip,
     ResponsiveContainer,
} from "recharts";
import { formatSats } from "@/lib/utils";

interface ChartDataPoint {
     date: string;
     sats: number;
     success: number;
     failed: number;
}

interface SubscriptionMiniChartProps {
     data: ChartDataPoint[];
}

export function SubscriptionMiniChart({ data }: SubscriptionMiniChartProps) {
     const hasData = data.some((d) => d.success > 0 || d.failed > 0 || d.sats > 0);

     if (!hasData) {
          return (
               <div className="flex flex-col items-center justify-center h-44 text-base-content/40 text-xs">
                    <p>No payment activity recorded yet.</p>
               </div>
          );
     }

     return (
          <div className="w-full h-52">
               <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data}>
                         <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} />
                         <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} />
                         <Tooltip
                              contentStyle={{
                                   backgroundColor: "#1E293B",
                                   border: "1px solid #334155",
                                   borderRadius: "12px",
                                   color: "#E2E8F0",
                                   fontSize: "12px",
                              }}
                              formatter={(value: any, name: any) => [
                                   name === "sats" ? `${formatSats(Number(value) || 0)} sats` : value,
                                   name === "sats" ? "Volume" : name === "success" ? "Success" : "Failed",
                              ]}
                         />
                         <Bar dataKey="sats" fill="#F7931A" radius={[4, 4, 0, 0]} maxBarSize={24} />
                    </BarChart>
               </ResponsiveContainer>
          </div>
     );
}

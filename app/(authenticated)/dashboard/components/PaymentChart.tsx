"use client";

import {
     BarChart,
     Bar,
     XAxis,
     YAxis,
     CartesianGrid,
     Tooltip,
     ResponsiveContainer,
     Legend,
} from "recharts";

interface PaymentChartProps {
     data: {
          date: string;
          success: number;
          failed: number;
          sats: number;
     }[];
}

export function PaymentChart({ data }: PaymentChartProps) {
     if (data.every((d) => d.success === 0 && d.failed === 0)) {
          return (
               <div className="flex items-center justify-center h-48 text-base-content/40">
                    <p>No payment data yet. Create a subscription to get started!</p>
               </div>
          );
     }

     return (
          <div className="w-full h-64">
               <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data}>
                         <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                         <XAxis
                              dataKey="date"
                              stroke="#94A3B8"
                              fontSize={11}
                              tickLine={false}
                         />
                         <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} />
                         <Tooltip
                              contentStyle={{
                                   backgroundColor: "#1E293B",
                                   border: "1px solid #334155",
                                   borderRadius: "8px",
                                   color: "#E2E8F0",
                              }}
                              formatter={(value: number, name: string) => [
                                   value,
                                   name === "success" ? "Success" : "Failed",
                              ]}
                         />
                         <Legend
                              formatter={(value: string) =>
                                   value === "success" ? "Success" : "Failed"
                              }
                         />
                         <Bar
                              dataKey="success"
                              fill="#4ADE80"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={20}
                         />
                         <Bar
                              dataKey="failed"
                              fill="#F87171"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={20}
                         />
                    </BarChart>
               </ResponsiveContainer>
          </div>
     );
}

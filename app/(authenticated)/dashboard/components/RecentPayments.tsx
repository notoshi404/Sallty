import { formatSats, formatDate } from "@/lib/utils";
import { CheckCircle, XCircle, ClipboardList } from "lucide-react";
import clsx from "clsx";

interface Payment {
     id: string;
     recipientAddress: string;
     satoshiAmount: number;
     status: string;
     errorMessage: string | null;
     createdAt: Date;
}

interface RecentPaymentsProps {
     payments: Payment[];
}

export function RecentPayments({ payments }: RecentPaymentsProps) {
     if (payments.length === 0) {
          return (
               <div className="flex flex-col items-center justify-center py-8 text-base-content/40">
                    <ClipboardList size={40} className="mb-2 opacity-50" />
                    <p>No payments recorded yet</p>
               </div>
          );
     }

     return (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
               {payments.map((payment) => (
                    <div
                         key={payment.id}
                         className="flex items-center gap-3 p-3 rounded-lg bg-base-300/20 border border-base-300/30"
                    >
                         <span
                              className={clsx(
                                   payment.status === "success" ? "text-success" : "text-error"
                              )}
                         >
                              {payment.status === "success" ? <CheckCircle size={20} /> : <XCircle size={20} />}
                         </span>
                         <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium truncate">
                                   {payment.recipientAddress}
                              </div>
                              <div className="text-xs text-base-content/50">
                                   {formatDate(payment.createdAt)}
                              </div>
                         </div>
                         <div className="text-right">
                              <div className="text-sm font-semibold text-primary">
                                   {formatSats(payment.satoshiAmount)} sats
                              </div>
                              {payment.errorMessage && (
                                   <div className="text-xs text-error truncate max-w-32">
                                        {payment.errorMessage}
                                   </div>
                              )}
                         </div>
                    </div>
               ))}
          </div>
     );
}

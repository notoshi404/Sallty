"use client";

import Link from "next/link";
import { formatSats, getRelativeTime } from "@/lib/utils";
import { Zap, RefreshCw, Inbox } from "lucide-react";
import clsx from "clsx";

interface Recipient {
     id: string;
     lightningAddress: string;
     amount: number;
     currency: string;
     label?: string | null;
}

interface Subscription {
     id: string;
     name?: string | null;
     recipients: Recipient[];
     sleepDuration: string | null;
     cronExpression: string | null;
     isActive: boolean;
     retryCount: number;
     numSuccessfulPayments: number;
     numFailedPayments: number;
     lastSuccessfulPaymentDateTime: Date | null;
     createdAt: Date;
}

interface SubscriptionListProps {
     subscriptions: Subscription[];
}

export function SubscriptionList({ subscriptions }: SubscriptionListProps) {
     if (subscriptions.length === 0) {
          return (
               <div className="flex flex-col items-center justify-center py-8 text-base-content/40">
                    <Inbox size={40} className="mb-2 opacity-50" />
                    <p>No subscriptions yet</p>
                    <Link href="/create">
                         <button className="btn btn-sm btn-gradient mt-3">
                              Create your first one
                         </button>
                    </Link>
               </div>
          );
     }

     return (
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
               {subscriptions.map((sub) => {
                    const isHealthy = sub.isActive && sub.retryCount < 3;
                    const totalAmount = sub.recipients.reduce((s, r) => s + r.amount, 0);
                    const schedule = sub.cronExpression
                         ? `Cron: ${ sub.cronExpression }`
                         : sub.sleepDuration || "Unknown";

                    return (
                         <Link key={sub.id} href={`/subscriptions/${ sub.id }`}>
                              <div
                                   className={clsx(
                                        "p-4 rounded-xl border transition-all duration-200 cursor-pointer hover:border-primary/40",
                                        isHealthy
                                             ? "border-base-300/50 bg-base-300/20"
                                             : "border-error/30 bg-error/5"
                                   )}
                              >
                                   <div className="flex justify-between items-start">
                                        <div className="flex-1 min-w-0">
                                             <div className="flex items-center gap-2 mb-1">
                                                  <span
                                                       className={clsx(
                                                            "w-2 h-2 rounded-full",
                                                            isHealthy ? "bg-success" : "bg-error"
                                                       )}
                                                  />
                                                  <span className="font-semibold text-sm truncate">
                                                       {sub.name || (sub.recipients.length === 1
                                                            ? sub.recipients[0].lightningAddress
                                                            : `${sub.recipients.length} recipients`)}
                                                  </span>
                                             </div>
                                             <div className="text-xs text-base-content/50 mb-2 space-y-1">
                                                  {sub.recipients.map((r) => (
                                                       <div key={r.id} className="truncate">
                                                            {r.label ? `${r.label}: ` : ''}{r.lightningAddress} ({r.amount} {r.currency})
                                                       </div>
                                                  ))}
                                             </div>
                                             <div className="flex gap-3 text-xs text-base-content/50">
                                                  <span className="flex items-center gap-1"><Zap size={12} /> {formatSats(totalAmount)} sats</span>
                                                  <span className="flex items-center gap-1"><RefreshCw size={12} /> {schedule}</span>
                                             </div>
                                        </div>
                                        <div className="text-right text-xs text-base-content/40">
                                             <div>{sub.numSuccessfulPayments} paid</div>
                                             {sub.lastSuccessfulPaymentDateTime && (
                                                  <div>
                                                       {getRelativeTime(sub.lastSuccessfulPaymentDateTime)}
                                                  </div>
                                             )}
                                        </div>
                                   </div>
                              </div>
                         </Link>
                    );
               })}
          </div>
     );
}

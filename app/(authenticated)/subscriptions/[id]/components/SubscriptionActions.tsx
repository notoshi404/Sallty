"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import Link from "next/link";
import { Zap, Pause, Play, Edit, Trash2, Send } from "lucide-react";

interface SubscriptionActionsProps {
     subscriptionId: string;
     isActive: boolean;
}

export function SubscriptionActions({
     subscriptionId,
     isActive,
}: SubscriptionActionsProps) {
     const router = useRouter();
     const [isLoading, setIsLoading] = useState(false);
     const [isPayNowLoading, setIsPayNowLoading] = useState(false);
     const [showPayNowModal, setShowPayNowModal] = useState(false);

     const handleAction = async (action: "pause" | "resume" | "delete") => {
          const actionText = action === "delete" ? "delete" : action === "pause" ? "pause" : "resume";
          if (!confirm(`Are you sure you want to ${actionText} this payment plan?`)) return;

          setIsLoading(true);
          try {
               const res = await fetch(`/api/subscriptions/${subscriptionId}`, {
                    method: action === "delete" ? "DELETE" : "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action }),
               });

               if (!res.ok) throw new Error("Action failed");

               toast.success(
                    `Subscription ${action === "delete" ? "deleted" : action === "pause" ? "paused" : "resumed"} successfully`
               );

               if (action === "delete") {
                    router.push("/dashboard");
               } else {
                    router.refresh();
               }
          } catch (error) {
               console.error(error);
               toast.error("Failed to update subscription");
          } finally {
               setIsLoading(false);
          }
     };

     const handlePayNow = async () => {
          setIsPayNowLoading(true);
          try {
               const res = await fetch(`/api/subscriptions/${subscriptionId}/pay-now`, {
                    method: "POST",
               });

               if (!res.ok) {
                    const text = await res.text();
                    throw new Error(text || "Failed to trigger payment");
               }

               toast.success("⚡ Payment triggered! Execution started via Lightning.");
               setShowPayNowModal(false);
               router.refresh();
          } catch (error: any) {
               console.error(error);
               toast.error(error.message || "Failed to execute manual payment");
          } finally {
               setIsPayNowLoading(false);
          }
     };

     return (
          <>
               <div className="flex flex-wrap gap-2 items-center">
                    {/* Manual Pay Now Button */}
                    <button
                         className="btn btn-primary btn-sm gap-1.5 shadow-md shadow-primary/20"
                         onClick={() => setShowPayNowModal(true)}
                         disabled={isLoading || isPayNowLoading}
                    >
                         <Zap size={14} className="fill-current" />
                         <span>Pay Now</span>
                    </button>

                    {/* Edit Plan Button */}
                    <Link href={`/subscriptions/${subscriptionId}/edit`}>
                         <button className="btn btn-outline btn-sm gap-1.5" disabled={isLoading || isPayNowLoading}>
                              <Edit size={14} />
                              <span>Edit</span>
                         </button>
                    </Link>

                    {/* Pause / Resume Button */}
                    {isActive ? (
                         <button
                              className="btn btn-warning btn-sm gap-1.5"
                              onClick={() => handleAction("pause")}
                              disabled={isLoading || isPayNowLoading}
                         >
                              <Pause size={14} />
                              <span>Pause</span>
                         </button>
                    ) : (
                         <button
                              className="btn btn-success btn-sm text-white gap-1.5"
                              onClick={() => handleAction("resume")}
                              disabled={isLoading || isPayNowLoading}
                         >
                              <Play size={14} />
                              <span>Resume</span>
                         </button>
                    )}

                    {/* Delete Plan Button */}
                    <button
                         className="btn btn-ghost btn-sm text-error hover:bg-error/10 gap-1.5"
                         onClick={() => handleAction("delete")}
                         disabled={isLoading || isPayNowLoading}
                    >
                         <Trash2 size={14} />
                         <span>Delete</span>
                    </button>
               </div>

               {/* Pay Now Confirmation Modal */}
               {showPayNowModal && (
                    <div className="modal modal-open z-50">
                         <div className="modal-box rounded-2xl border border-base-content/10 shadow-2xl max-w-md">
                              <div className="flex items-center gap-3 mb-4">
                                   <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                        <Zap size={22} className="fill-current" />
                                   </div>
                                   <div>
                                        <h3 className="font-bold text-lg">Trigger Manual Payment</h3>
                                        <p className="text-xs text-base-content/60">Execute lightning payment immediately</p>
                                   </div>
                              </div>

                              <p className="text-sm text-base-content/80 mb-6 leading-relaxed">
                                   Are you sure you want to execute a payment for this plan right now? This will immediately send Sats to all recipients configured for this subscription.
                              </p>

                              <div className="modal-action flex justify-end gap-2">
                                   <button
                                        className="btn btn-ghost btn-sm rounded-xl"
                                        onClick={() => setShowPayNowModal(false)}
                                        disabled={isPayNowLoading}
                                   >
                                        Cancel
                                   </button>
                                   <button
                                        className="btn btn-primary btn-sm rounded-xl gap-2 shadow-lg shadow-primary/20"
                                        onClick={handlePayNow}
                                        disabled={isPayNowLoading}
                                   >
                                        {isPayNowLoading ? (
                                             <span className="loading loading-spinner loading-xs" />
                                        ) : (
                                             <>
                                                  <Send size={14} />
                                                  <span>Confirm & Pay Now</span>
                                             </>
                                        )}
                                   </button>
                              </div>
                         </div>
                    </div>
               )}
          </>
     );
}

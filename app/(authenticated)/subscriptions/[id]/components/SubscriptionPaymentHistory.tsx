"use client";

import { useState } from "react";
import { formatSats, formatDate } from "@/lib/utils";
import { CheckCircle2, XCircle, Search, FileText, Copy, Check, RotateCw } from "lucide-react";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import { Button, Modal, Badge } from "@/components/ui";

interface PaymentLog {
     id: string;
     recipientAddress: string;
     satoshiAmount: number;
     status: string;
     errorMessage: string | null;
     preimage: string | null;
     createdAt: Date;
}

interface SubscriptionPaymentHistoryProps {
     payments: PaymentLog[];
}

export function SubscriptionPaymentHistory({ payments }: SubscriptionPaymentHistoryProps) {
     const router = useRouter();
     const [searchQuery, setSearchQuery] = useState("");
     const [statusFilter, setStatusFilter] = useState<"all" | "success" | "failed">("all");
     const [selectedReceipt, setSelectedReceipt] = useState<PaymentLog | null>(null);
     const [copiedPreimage, setCopiedPreimage] = useState(false);
     const [retryingAddress, setRetryingAddress] = useState<string | null>(null);

     const filteredPayments = payments.filter((payment) => {
          const matchesStatus =
               statusFilter === "all"
                    ? true
                    : statusFilter === "success"
                    ? payment.status === "success"
                    : payment.status === "failed";

          const matchesQuery =
               payment.recipientAddress.toLowerCase().includes(searchQuery.toLowerCase()) ||
               (payment.errorMessage && payment.errorMessage.toLowerCase().includes(searchQuery.toLowerCase()));

          return matchesStatus && matchesQuery;
     });

     const handleCopy = (text: string) => {
          navigator.clipboard.writeText(text);
          setCopiedPreimage(true);
          toast.success("Preimage copied to clipboard!");
          setTimeout(() => setCopiedPreimage(false), 2000);
     };

     const handleRetrySingle = async (payment: PaymentLog) => {
          if (!confirm(`Retry payment of ${formatSats(payment.satoshiAmount)} sats to ${payment.recipientAddress}?`)) return;

          setRetryingAddress(payment.recipientAddress);
          try {
               const pathParts = window.location.pathname.split("/");
               const subscriptionId = pathParts[pathParts.indexOf("subscriptions") + 1];

               const res = await fetch(`/api/subscriptions/${subscriptionId}/pay-now`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ recipientAddress: payment.recipientAddress }),
               });

               if (!res.ok) {
                    const text = await res.text();
                    throw new Error(text || "Retry failed");
               }

               toast.success(`⚡ Retrying payment to ${payment.recipientAddress}...`);
               router.refresh();
          } catch (error: any) {
               console.error(error);
               toast.error(error.message || "Failed to retry payment");
          } finally {
               setRetryingAddress(null);
          }
     };

     if (payments.length === 0) {
          return (
               <div className="flex flex-col items-center justify-center py-12 text-base-content/40">
                    <FileText size={44} className="mb-2 opacity-40" />
                    <p className="text-sm font-medium">No payment history recorded yet.</p>
                    <p className="text-xs opacity-60 mt-1">Executions will automatically populate here.</p>
               </div>
          );
     }

     return (
          <div className="space-y-4">
               {/* Controls Bar */}
               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    {/* Status Tabs */}
                    <div className="tabs tabs-boxed bg-base-300/40 p-1 text-xs">
                         <a
                              className={`tab tab-xs ${statusFilter === "all" ? "tab-active !bg-primary !text-white" : ""}`}
                              onClick={() => setStatusFilter("all")}
                         >
                              All ({payments.length})
                         </a>
                         <a
                              className={`tab tab-xs ${statusFilter === "success" ? "tab-active !bg-success !text-white" : ""}`}
                              onClick={() => setStatusFilter("success")}
                         >
                              Success ({payments.filter((p) => p.status === "success").length})
                         </a>
                         <a
                              className={`tab tab-xs ${statusFilter === "failed" ? "tab-active !bg-error !text-white" : ""}`}
                              onClick={() => setStatusFilter("failed")}
                         >
                              Failed ({payments.filter((p) => p.status === "failed").length})
                         </a>
                    </div>

                    {/* Search Input */}
                    <div className="relative w-full sm:w-64">
                         <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40" />
                         <input
                              type="text"
                              placeholder="Search recipient..."
                              className="input input-sm input-bordered pl-8 w-full bg-base-200/50 text-xs rounded-xl"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                         />
                    </div>
               </div>

               {/* Payment List Table / Cards */}
               {filteredPayments.length === 0 ? (
                    <div className="text-center py-8 text-xs text-base-content/50">
                         No payments match your filter query.
                    </div>
               ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                         {filteredPayments.map((payment) => (
                              <div
                                   key={payment.id}
                                   className="flex items-center gap-3 p-3.5 rounded-2xl bg-base-200/40 border border-base-content/10 hover:border-primary/30 transition-all"
                              >
                                   <div
                                        className={
                                             payment.status === "success" ? "text-success" : "text-error"
                                        }
                                   >
                                        {payment.status === "success" ? (
                                             <CheckCircle2 size={20} />
                                        ) : (
                                             <XCircle size={20} />
                                        )}
                                   </div>

                                   <div className="flex-1 min-w-0">
                                        <div className="text-sm font-semibold truncate font-mono">
                                             {payment.recipientAddress}
                                        </div>
                                        <div className="text-xs text-base-content/50">
                                             {formatDate(payment.createdAt)}
                                        </div>
                                   </div>

                                   <div className="text-right flex items-center gap-2">
                                        <div>
                                             <div className="text-sm font-bold text-primary font-mono">
                                                  {formatSats(payment.satoshiAmount)} sats
                                             </div>
                                             {payment.errorMessage && (
                                                  <div className="text-xs text-error truncate max-w-36">
                                                       {payment.errorMessage}
                                                  </div>
                                             )}
                                        </div>

                                        {/* Actions */}
                                        {payment.status === "success" ? (
                                             <Button
                                                  variant="outline"
                                                  size="xs"
                                                  leftIcon={<FileText size={12} />}
                                                  onClick={() => setSelectedReceipt(payment)}
                                             >
                                                  Receipt
                                             </Button>
                                        ) : (
                                             <Button
                                                  variant="secondary"
                                                  size="xs"
                                                  isLoading={retryingAddress === payment.recipientAddress}
                                                  leftIcon={<RotateCw size={12} />}
                                                  onClick={() => handleRetrySingle(payment)}
                                             >
                                                  Retry
                                             </Button>
                                        )}
                                   </div>
                              </div>
                         ))}
                    </div>
               )}

               {/* Digital Payment Receipt Modal using UI Design System */}
               <Modal
                    isOpen={!!selectedReceipt}
                    onClose={() => setSelectedReceipt(null)}
                    title="Lightning Payment Receipt"
                    maxWidth="md"
               >
                    {selectedReceipt && (
                         <div className="space-y-4 text-xs">
                              <div className="text-center pb-2">
                                   <Badge variant="success" size="md" icon={<CheckCircle2 size={14} />}>
                                        Verified on Lightning Network
                                   </Badge>
                              </div>

                              <div className="space-y-3 py-2">
                                   <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                                        <span className="text-base-content/60">Amount Paid</span>
                                        <span className="font-mono font-bold text-base text-primary">
                                             {formatSats(selectedReceipt.satoshiAmount)} sats
                                        </span>
                                   </div>

                                   <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                                        <span className="text-base-content/60">Recipient</span>
                                        <span className="font-mono font-semibold">{selectedReceipt.recipientAddress}</span>
                                   </div>

                                   <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                                        <span className="text-base-content/60">Date & Time</span>
                                        <span>{formatDate(selectedReceipt.createdAt)}</span>
                                   </div>

                                   {/* Cryptographic Preimage */}
                                   {selectedReceipt.preimage && (
                                        <div className="pt-2">
                                             <div className="flex justify-between items-center mb-1">
                                                  <span className="text-base-content/60 font-semibold">Payment Preimage (Proof):</span>
                                                  <button
                                                       onClick={() => handleCopy(selectedReceipt.preimage!)}
                                                       className="text-primary hover:underline flex items-center gap-1 text-[11px]"
                                                  >
                                                       {copiedPreimage ? <Check size={12} /> : <Copy size={12} />}
                                                       <span>{copiedPreimage ? "Copied" : "Copy Hex"}</span>
                                                  </button>
                                             </div>
                                             <div className="p-3 bg-base-200/80 rounded-xl font-mono text-[10px] break-all border border-base-content/10 select-all">
                                                  {selectedReceipt.preimage}
                                             </div>
                                        </div>
                                   )}
                              </div>

                              <div className="flex justify-end pt-3">
                                   <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => setSelectedReceipt(null)}
                                   >
                                        Close Receipt
                                   </Button>
                              </div>
                         </div>
                    )}
               </Modal>
          </div>
     );
}

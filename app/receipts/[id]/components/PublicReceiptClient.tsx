"use client";

import { useState } from "react";
import { formatSats, formatDate } from "@/lib/utils";
import { Zap, CheckCircle2, XCircle, Copy, Check, Printer, Share2 } from "lucide-react";
import { toast } from "react-hot-toast";
import Link from "next/link";
import { Button, Card, Badge } from "@/components/ui";

interface PaymentLogData {
     id: string;
     recipientAddress: string;
     satoshiAmount: number;
     amount: number;
     currency: string;
     status: string;
     errorMessage: string | null;
     preimage: string | null;
     createdAt: Date;
}

interface PublicReceiptClientProps {
     payment: PaymentLogData;
     subscriptionName: string;
}

export function PublicReceiptClient({ payment, subscriptionName }: PublicReceiptClientProps) {
     const [copiedPreimage, setCopiedPreimage] = useState(false);
     const [copiedLink, setCopiedLink] = useState(false);

     const handleCopy = (text: string, type: "preimage" | "link") => {
          navigator.clipboard.writeText(text);
          if (type === "preimage") {
               setCopiedPreimage(true);
               toast.success("Preimage copied!");
               setTimeout(() => setCopiedPreimage(false), 2000);
          } else {
               setCopiedLink(true);
               toast.success("Receipt link copied!");
               setTimeout(() => setCopiedLink(false), 2000);
          }
     };

     const handlePrint = () => {
          window.print();
     };

     return (
          <div className="w-full max-w-lg">
               <Card glass className="border-primary/20 bg-base-100 shadow-2xl space-y-6">
                    {/* Header */}
                    <div className="text-center pb-6 border-b border-base-content/10">
                         <Link href="/" className="inline-flex items-center gap-2 mb-3">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-amber-400 flex items-center justify-center text-primary-content font-black shadow-lg shadow-primary/20">
                                   <Zap size={22} className="fill-current" />
                              </div>
                              <span className="text-2xl font-black tracking-tight">Sallty</span>
                         </Link>

                         <h1 className="text-xl font-extrabold text-base-content">Lightning Payment Receipt</h1>
                         <p className="text-xs text-base-content/60 mt-1">Official Cryptographic Proof of Payment</p>
                    </div>

                    {/* Status Badge */}
                    <div className="flex justify-center">
                         {payment.status === "success" ? (
                              <Badge variant="success" size="lg" icon={<CheckCircle2 size={18} />}>
                                   Payment Verified & Complete
                              </Badge>
                         ) : (
                              <Badge variant="error" size="lg" icon={<XCircle size={18} />}>
                                   Payment Failed
                              </Badge>
                         )}
                    </div>

                    {/* Details */}
                    <div className="space-y-3 py-2 text-sm">
                         <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                              <span className="text-base-content/60">Plan Name</span>
                              <span className="font-semibold">{subscriptionName}</span>
                         </div>

                         <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                              <span className="text-base-content/60">Amount Paid</span>
                              <span className="font-mono font-bold text-lg text-primary">
                                   {formatSats(payment.satoshiAmount)} sats
                              </span>
                         </div>

                         <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                              <span className="text-base-content/60">Recipient</span>
                              <span className="font-mono font-semibold text-xs">{payment.recipientAddress}</span>
                         </div>

                         <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                              <span className="text-base-content/60">Date & Time</span>
                              <span className="text-xs">{formatDate(payment.createdAt)}</span>
                         </div>

                         <div className="flex justify-between items-center py-2 border-b border-base-content/5">
                              <span className="text-base-content/60">Receipt ID</span>
                              <span className="font-mono text-xs text-base-content/60">{payment.id}</span>
                         </div>

                         {/* Cryptographic Preimage */}
                         {payment.preimage && (
                              <div className="pt-2">
                                   <div className="flex justify-between items-center mb-1">
                                        <span className="text-xs font-semibold text-base-content/70">
                                             Lightning Preimage (Cryptographic Proof):
                                        </span>
                                        <button
                                             onClick={() => handleCopy(payment.preimage!, "preimage")}
                                             className="text-primary hover:underline flex items-center gap-1 text-xs"
                                        >
                                             {copiedPreimage ? <Check size={12} /> : <Copy size={12} />}
                                             <span>{copiedPreimage ? "Copied" : "Copy Hex"}</span>
                                        </button>
                                   </div>
                                   <div className="p-3 bg-base-200/80 rounded-xl font-mono text-[10px] break-all border border-base-content/10 select-all">
                                        {payment.preimage}
                                   </div>
                              </div>
                         )}

                         {payment.errorMessage && (
                              <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-error text-xs">
                                   <strong>Error:</strong> {payment.errorMessage}
                              </div>
                         )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 pt-4 border-t border-base-content/10">
                         <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              leftIcon={copiedLink ? <Check size={14} /> : <Share2 size={14} />}
                              onClick={() => handleCopy(window.location.href, "link")}
                         >
                              {copiedLink ? "Link Copied" : "Share Link"}
                         </Button>

                         <Button
                              variant="primary"
                              size="sm"
                              className="flex-1"
                              leftIcon={<Printer size={14} />}
                              onClick={handlePrint}
                         >
                              Print Receipt
                         </Button>
                    </div>
               </Card>
          </div>
     );
}

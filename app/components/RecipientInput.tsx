"use client";

import { Tag, X } from "lucide-react";

interface RecipientInputProps {
     index: number;
     recipient: {
          lightningAddress: string;
          amount: string;
          currency: string;
          label: string;
     };
     onChange: (index: number, field: string, value: string) => void;
     onRemove: (index: number) => void;
     isOnly: boolean;
}

export function RecipientInput({
     index,
     recipient,
     onChange,
     onRemove,
     isOnly,
}: RecipientInputProps) {
     return (
          <div className="flex flex-col gap-2 p-4 bg-base-300/30 rounded-xl border border-base-300 hover:border-primary/30 transition-all">
               <div className="flex flex-wrap sm:flex-nowrap gap-2 items-end">
                    <div className="flex-1 min-w-[200px] form-control">
                         <label className="label py-1">
                              <span className="label-text text-xs">Lightning Address</span>
                         </label>
                         <input
                              type="text"
                              placeholder="notoshi@getalby.com"
                              className="input-styled input-sm w-full"
                              value={recipient.lightningAddress}
                              onChange={(e) =>
                                   onChange(index, "lightningAddress", e.target.value)
                              }
                         />
                    </div>
                    <div className="w-28 form-control">
                         <label className="label py-1">
                              <span className="label-text text-xs">Amount</span>
                         </label>
                         <input
                              type="number"
                              placeholder={recipient.currency === "USD" ? "10.00" : "1000"}
                              step={recipient.currency === "USD" ? "0.01" : "1"}
                              className="input-styled input-sm w-full font-mono"
                              value={recipient.amount}
                              onChange={(e) => onChange(index, "amount", e.target.value)}
                         />
                    </div>
                    <div className="w-24 form-control">
                         <label className="label py-1">
                              <span className="label-text text-xs">Currency</span>
                         </label>
                         <select
                              className="select select-bordered select-sm bg-base-200 text-xs font-semibold"
                              value={recipient.currency || "SATS"}
                              onChange={(e) => onChange(index, "currency", e.target.value)}
                         >
                              <option value="SATS">SATS</option>
                              <option value="USD">USD ($)</option>
                         </select>
                    </div>
                    {!isOnly && (
                         <div className="form-control justify-end pb-1">
                              <button
                                   type="button"
                                   className="btn btn-ghost btn-sm text-error hover:bg-error/10"
                                   onClick={() => onRemove(index)}
                                   title="Remove recipient"
                              >
                                   <X size={16} />
                              </button>
                         </div>
                    )}
               </div>
               <div className="form-control">
                    <div className="flex items-center gap-2">
                         <Tag size={12} className="text-base-content/50" aria-hidden="true" />
                         <input
                              type="text"
                              placeholder="label (e.g. Creator Name / Developer)"
                              className="input input-ghost input-xs w-full text-base-content/50 focus:text-base-content"
                              value={recipient.label}
                              onChange={(e) => onChange(index, "label", e.target.value)}
                         />
                    </div>
               </div>
          </div>
     );
}

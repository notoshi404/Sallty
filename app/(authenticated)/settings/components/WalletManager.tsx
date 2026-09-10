"use client";

import { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { Wallet, Plus, Trash2, CheckCircle2, Zap, Server, Flame, Activity, Loader2 } from "lucide-react";
import { Button, Modal, Badge, Card } from "@/components/ui";
import dynamic from "next/dynamic";
import { webln } from "@getalby/sdk";

const BitcoinConnectButton = dynamic(
     () => import("@getalby/bitcoin-connect-react").then((mod) => mod.Button),
     { ssr: false }
);

interface WalletItem {
     id: string;
     name: string;
     provider: "NWC" | "LNBITS" | "BLINK";
     lnbitsUrl?: string | null;
     blinkWalletId?: string | null;
     isDefault: boolean;
     createdAt: string;
}

export function WalletManager() {
     const [wallets, setWallets] = useState<WalletItem[]>([]);
     const [isLoading, setIsLoading] = useState(true);
     const [showAddModal, setShowAddModal] = useState(false);
     const [isSubmitting, setIsSubmitting] = useState(false);
     const [testingId, setTestingId] = useState<string | null>(null);
     const [testResults, setTestResults] = useState<Record<string, { ok: boolean; balanceSats?: number; error?: string; message?: string }>>({});
     const [autoTestingDefaultId, setAutoTestingDefaultId] = useState<string | null>(null);

     // Form State
     const [provider, setProvider] = useState<"NWC" | "LNBITS" | "BLINK">("NWC");
     const [walletName, setWalletName] = useState("");
     const [nwcUrl, setNwcUrl] = useState("");
     const [lnbitsUrl, setLnbitsUrl] = useState("https://legend.lnbits.com");
     const [lnbitsApiKey, setLnbitsApiKey] = useState("");
     const [blinkApiKey, setBlinkApiKey] = useState("");
     const [blinkWalletId, setBlinkWalletId] = useState("");

     useEffect(() => {
          fetchWallets();

          // Initialize Bitcoin Connect
          import("@getalby/bitcoin-connect-react").then((mod) =>
               mod.init({
                    filters: ["nwc"],
                    appName: "Sallty",
               })
          );
     }, []);

     const fetchNwcBalance = async (nwcUrl: string): Promise<{ ok: boolean; balanceSats?: number; error?: string }> => {
          try {
               const nwc = new webln.NostrWebLNProvider({ nostrWalletConnectUrl: nwcUrl });
               await nwc.enable();
               const info = await nwc.getBalance();
               nwc.close();
               return { ok: true, balanceSats: info.balance };
          } catch (e: any) {
               return { ok: false, error: e?.message || "NWC connection failed" };
          }
     };

     const autoTestDefault = async (wallets: WalletItem[]) => {
          const def = wallets.find((w) => w.isDefault);
          if (!def) return;
          setAutoTestingDefaultId(def.id);
          try {
               const res = await fetch(`/api/wallets/${def.id}/test`);
               const data = await res.json();
               // For NWC: fetch real balance client-side via WebSocket
               if (data.ok && data.provider === "NWC" && data.nwcUrl) {
                    const balanceResult = await fetchNwcBalance(data.nwcUrl);
                    setTestResults((prev) => ({ ...prev, [def.id]: balanceResult }));
               } else {
                    setTestResults((prev) => ({ ...prev, [def.id]: data }));
               }
          } catch (e) {
               console.error("Auto-test default wallet failed", e);
          } finally {
               setAutoTestingDefaultId(null);
          }
     };

     const fetchWallets = async () => {
          try {
               const res = await fetch("/api/wallets");
               if (res.ok) {
                    const data = await res.json();
                    setWallets(data);
                    // Auto-load balance for default wallet
                    autoTestDefault(data);
               }
          } catch (e) {
               console.error("Failed to fetch wallets", e);
          } finally {
               setIsLoading(false);
          }
     };

     const handleSetDefault = async (walletId: string) => {
          try {
               const res = await fetch(`/api/wallets/${walletId}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isDefault: true }),
               });
               if (!res.ok) throw new Error("Failed to set default");
               toast.success("Default wallet updated");
               // Clear old test results and re-fetch (which will auto-test new default)
               setTestResults({});
               await fetchWallets();
          } catch (e) {
               toast.error("Failed to update default wallet");
          }
     };

     const handleDeleteWallet = async (walletId: string, name: string) => {
          if (!confirm(`Are you sure you want to remove "${name}"?`)) return;
          try {
               const res = await fetch(`/api/wallets/${walletId}`, { method: "DELETE" });
               if (!res.ok) throw new Error("Failed to delete");
               toast.success("Wallet removed");
               setTestResults((prev) => { const next = { ...prev }; delete next[walletId]; return next; });
               fetchWallets();
          } catch (e) {
               toast.error("Failed to remove wallet");
          }
     };

     const handleTestWallet = async (walletId: string) => {
          setTestingId(walletId);
          try {
               const res = await fetch(`/api/wallets/${walletId}/test`);
               const data = await res.json();
               // For NWC: fetch real balance client-side via WebSocket
               if (data.ok && data.provider === "NWC" && data.nwcUrl) {
                    const balanceResult = await fetchNwcBalance(data.nwcUrl);
                    setTestResults((prev) => ({ ...prev, [walletId]: balanceResult }));
                    if (balanceResult.ok) {
                         toast.success(`Connected! Balance: ${balanceResult.balanceSats?.toLocaleString() ?? "?"} sats`);
                    } else {
                         toast.error(balanceResult.error || "NWC connection failed");
                    }
               } else {
                    setTestResults((prev) => ({ ...prev, [walletId]: data }));
                    if (data.ok) {
                         toast.success(
                              data.balanceSats !== undefined
                                   ? `Connected! Balance: ${data.balanceSats.toLocaleString()} sats`
                                   : "Connection successful"
                         );
                    } else {
                         toast.error(data.error || "Connection test failed");
                    }
               }
          } catch (e) {
               toast.error("Test request failed");
          } finally {
               setTestingId(null);
          }
     };

     const handleAddWallet = async (e: React.FormEvent) => {
          e.preventDefault();
          if (!walletName.trim()) {
               toast.error("Please enter a wallet name");
               return;
          }

          setIsSubmitting(true);
          try {
               const payload: any = {
                    name: walletName.trim(),
                    provider,
               };

               if (provider === "NWC") {
                    if (!nwcUrl) {
                         toast.error("Please connect NWC or enter NWC URL");
                         return;
                    }
                    payload.nwcUrl = nwcUrl;
               } else if (provider === "LNBITS") {
                    if (!lnbitsUrl || !lnbitsApiKey) {
                         toast.error("Please enter LNbits URL and Admin API Key");
                         return;
                    }
                    payload.lnbitsUrl = lnbitsUrl.trim();
                    payload.lnbitsApiKey = lnbitsApiKey.trim();
               } else if (provider === "BLINK") {
                    if (!blinkApiKey) {
                         toast.error("Please enter your Blink API Key");
                         return;
                    }
                    payload.blinkApiKey = blinkApiKey.trim();
                    // blinkWalletId is resolved automatically from Blink API (no manual entry needed)
               }

               const res = await fetch("/api/wallets", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
               });

               if (!res.ok) {
                    const text = await res.text();
                    throw new Error(text || "Failed to add wallet");
               }

               toast.success(`Added ${walletName} wallet!`);
               setShowAddModal(false);
               resetForm();
               fetchWallets();
          } catch (error: any) {
               toast.error(error.message || "Error adding wallet");
          } finally {
               setIsSubmitting(false);
          }
     };

     const resetForm = () => {
          setWalletName("");
          setNwcUrl("");
          setLnbitsApiKey("");
          setBlinkApiKey("");
          setBlinkWalletId("");
          setProvider("NWC");
     };

     const getProviderBadge = (type: string) => {
          switch (type) {
               case "NWC":
                    return <Badge variant="primary" icon={<Zap size={12} />}>NWC Wallet</Badge>;
               case "LNBITS":
                    return <Badge variant="warning" icon={<Server size={12} />}>LNbits API</Badge>;
               case "BLINK":
                    return <Badge variant="error" icon={<Flame size={12} />}>Blink API</Badge>;
               default:
                    return <Badge variant="outline">{type}</Badge>;
          }
     };

     if (isLoading) {
          return <div className="p-6 text-center"><span className="loading loading-spinner" /></div>;
     }

     return (
          <Card glass className="p-8 space-y-6">
               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-center gap-3">
                         <div className="p-3 bg-primary/10 rounded-xl text-primary">
                              <Wallet size={24} />
                         </div>
                         <div>
                              <h2 className="font-bold text-xl">Wallet Management</h2>
                              <p className="text-xs text-base-content/60">Connect & Manage NWC, LNbits, and Blink API wallets</p>
                         </div>
                    </div>

                    <Button
                         variant="primary"
                         size="sm"
                         leftIcon={<Plus size={14} />}
                         onClick={() => setShowAddModal(true)}
                    >
                         Add Wallet
                    </Button>
               </div>

               {/* Wallets List */}
               {wallets.length === 0 ? (
                    <div className="text-center py-8 bg-base-200/30 rounded-2xl border border-dashed border-base-content/20">
                         <p className="text-sm opacity-60 mb-3">No wallets added yet.</p>
                         <Button
                              variant="outline"
                              size="xs"
                              onClick={() => setShowAddModal(true)}
                         >
                              + Add your first wallet
                         </Button>
                    </div>
               ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                         {wallets.map((w) => {
                              const providerStyles = {
                                   NWC: "hover:border-purple-500/40 bg-gradient-to-b from-purple-500/5 to-transparent",
                                   LNBITS: "hover:border-amber-500/40 bg-gradient-to-b from-amber-500/5 to-transparent",
                                   BLINK: "hover:border-red-500/40 bg-gradient-to-b from-red-500/5 to-transparent",
                              }[w.provider] || "hover:border-primary/30";

                              const defaultGlow = w.isDefault
                                   ? "border-primary/60 shadow-[0_0_20px_rgba(247,147,26,0.15)] ring-1 ring-primary/30"
                                   : "border-base-content/10";

                              return (
                                   <div
                                        key={w.id}
                                        className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 transition-all ${providerStyles} ${defaultGlow}`}
                                   >
                                   <div className="flex justify-between items-start">
                                        <div>
                                             <div className="font-bold text-base flex items-center gap-2">
                                                  <span>{w.name}</span>
                                                  {w.isDefault && (
                                                       <Badge variant="success" size="sm" icon={<CheckCircle2 size={10} />}>
                                                            Default
                                                       </Badge>
                                                  )}
                                             </div>
                                             <div className="mt-1">{getProviderBadge(w.provider)}</div>
                                        </div>

                                        <button
                                             onClick={() => handleDeleteWallet(w.id, w.name)}
                                             className="btn btn-ghost btn-xs text-error hover:bg-error/10"
                                             title="Remove wallet"
                                        >
                                             <Trash2 size={14} />
                                        </button>
                                   </div>

                                   {/* Balance / Auto-loading skeleton for Default wallet */}
                                   {w.isDefault && autoTestingDefaultId === w.id && (
                                        <div className="text-[11px] px-3 py-1.5 rounded-xl flex items-center gap-2 bg-base-200/60 border border-base-content/10 animate-pulse">
                                             <Loader2 size={11} className="animate-spin text-primary" />
                                             <span className="text-base-content/50">Loading balance...</span>
                                        </div>
                                   )}

                                   {/* Balance / Test Result */}
                                   {testResults[w.id] && autoTestingDefaultId !== w.id && (
                                        <div className={`text-[11px] px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-mono ${
                                             testResults[w.id].ok
                                                  ? "bg-success/10 text-success border border-success/20"
                                                  : "bg-error/10 text-error border border-error/20"
                                        }`}>
                                             {testResults[w.id].ok ? (
                                                  <>
                                                       <CheckCircle2 size={11} />
                                                       <span className="font-bold">
                                                            {testResults[w.id].balanceSats !== undefined
                                                                 ? `${testResults[w.id].balanceSats!.toLocaleString()} sats`
                                                                 : testResults[w.id].message || "Connected"}
                                                       </span>
                                                  </>
                                             ) : (
                                                  <><span>✗</span> {testResults[w.id].error}</>
                                             )}
                                        </div>
                                   )}

                                   <div className="flex justify-between items-center pt-2 border-t border-base-content/5 text-xs">
                                        <span className="text-base-content/50 font-mono truncate max-w-[140px]">
                                             {w.provider === "LNBITS"
                                                  ? w.lnbitsUrl
                                                  : w.provider === "BLINK"
                                                  ? "Blink API"
                                                  : "Nostr Wallet Connect"}
                                        </span>

                                        <div className="flex items-center gap-3">
                                             <button
                                                  onClick={() => handleTestWallet(w.id)}
                                                  disabled={testingId === w.id}
                                                  className="text-[11px] font-semibold text-base-content/60 hover:text-primary flex items-center gap-1 transition-colors disabled:opacity-40"
                                                  title="Test connection & check balance"
                                             >
                                                  {testingId === w.id
                                                       ? <Loader2 size={11} className="animate-spin" />
                                                       : <Activity size={11} />}
                                                  Test
                                             </button>

                                             {!w.isDefault && (
                                                  <button
                                                       onClick={() => handleSetDefault(w.id)}
                                                       className="text-primary hover:underline text-[11px] font-semibold"
                                                  >
                                                       Set Default
                                                  </button>
                                             )}
                                        </div>
                                   </div>
                              </div>
                         );
                    })}
                    </div>
               )}

               {/* Add Wallet Modal */}
               <Modal
                    isOpen={showAddModal}
                    onClose={() => {
                         setShowAddModal(false);
                         resetForm();
                    }}
                    title="Add New Wallet"
                    maxWidth="md"
               >
                    <form onSubmit={handleAddWallet} className="space-y-5 text-xs">
                         <div className="form-control">
                              <label className="label py-1">
                                   <span className="label-text text-xs font-semibold">Wallet Name</span>
                              </label>
                              <input
                                   type="text"
                                   placeholder="e.g. Alby Personal / Blink Salary"
                                   className="input input-bordered input-sm w-full"
                                   value={walletName}
                                   onChange={(e) => setWalletName(e.target.value)}
                              />
                         </div>

                         {/* Provider Selector Tabs */}
                         <div className="form-control">
                              <label className="label py-1">
                                   <span className="label-text text-xs font-semibold">Wallet Provider Protocol</span>
                              </label>
                              <div className="tabs tabs-boxed bg-base-300/50 p-1">
                                   <a
                                        className={`tab tab-sm flex-1 ${provider === "NWC" ? "tab-active !bg-primary !text-white" : ""}`}
                                        onClick={() => setProvider("NWC")}
                                   >
                                        NWC (Alby/Umbrel)
                                   </a>
                                   <a
                                        className={`tab tab-sm flex-1 ${provider === "LNBITS" ? "tab-active !bg-warning !text-white" : ""}`}
                                        onClick={() => setProvider("LNBITS")}
                                   >
                                        LNbits REST API
                                   </a>
                                   <a
                                        className={`tab tab-sm flex-1 ${provider === "BLINK" ? "tab-active !bg-error !text-white" : ""}`}
                                        onClick={() => setProvider("BLINK")}
                                   >
                                        Blink API
                                   </a>
                              </div>
                         </div>

                         {/* Provider Specific Inputs */}
                         {provider === "NWC" && (
                              <div className="p-4 bg-base-200/50 rounded-xl space-y-3">
                                   <div className="flex flex-col items-center gap-2">
                                        <BitcoinConnectButton
                                             onConnected={(provider: webln.NostrWebLNProvider) => {
                                                  if (provider.client?.nostrWalletConnectUrl) {
                                                       setNwcUrl(provider.client.nostrWalletConnectUrl);
                                                       toast.success("Connected via Bitcoin Connect!");
                                                  }
                                             }}
                                        />
                                   </div>
                                   <div className="divider text-[10px] my-0 opacity-40">OR PASTE NWC URL</div>
                                   <input
                                        type="text"
                                        placeholder="nostrwalletconnect://..."
                                        className="input input-bordered input-sm w-full font-mono text-[11px]"
                                        value={nwcUrl}
                                        onChange={(e) => setNwcUrl(e.target.value)}
                                   />
                              </div>
                         )}

                         {provider === "LNBITS" && (
                              <div className="p-4 bg-base-200/50 rounded-xl space-y-3">
                                   <div>
                                        <label className="label py-0 mb-1">
                                             <span className="label-text text-[11px] font-semibold">LNbits Host URL</span>
                                        </label>
                                        <input
                                             type="url"
                                             placeholder="https://legend.lnbits.com"
                                             className="input input-bordered input-sm w-full font-mono text-xs"
                                             value={lnbitsUrl}
                                             onChange={(e) => setLnbitsUrl(e.target.value)}
                                        />
                                   </div>
                                   <div>
                                        <label className="label py-0 mb-1">
                                             <span className="label-text text-[11px] font-semibold">Admin / Invoice API Key</span>
                                        </label>
                                        <input
                                             type="password"
                                             placeholder="lnbits admin key..."
                                             className="input input-bordered input-sm w-full font-mono text-xs"
                                             value={lnbitsApiKey}
                                             onChange={(e) => setLnbitsApiKey(e.target.value)}
                                        />
                                   </div>
                              </div>
                         )}

                         {provider === "BLINK" && (
                              <div className="p-4 bg-base-200/50 rounded-xl space-y-3">
                                   <div>
                                        <label className="label py-0 mb-1">
                                             <span className="label-text text-[11px] font-semibold">Blink API Key (X-API-KEY)</span>
                                        </label>
                                        <input
                                             type="password"
                                             placeholder="Your Blink API key..."
                                             className="input input-bordered input-sm w-full font-mono text-xs"
                                             value={blinkApiKey}
                                             onChange={(e) => setBlinkApiKey(e.target.value)}
                                        />
                                   </div>
                                   <div className="flex items-center gap-2 text-[11px] text-base-content/50 px-1">
                                        <span>ℹ️</span>
                                        <span>BTC Wallet ID will be resolved automatically from your Blink account.</span>
                                   </div>
                              </div>
                         )}

                         <div className="flex justify-end gap-2 pt-3">
                              <Button
                                   type="button"
                                   variant="ghost"
                                   size="sm"
                                   onClick={() => {
                                        setShowAddModal(false);
                                        resetForm();
                                   }}
                              >
                                   Cancel
                              </Button>
                              <Button
                                   type="submit"
                                   variant="primary"
                                   size="sm"
                                   isLoading={isSubmitting}
                              >
                                   Save Wallet
                              </Button>
                         </div>
                    </form>
               </Modal>
          </Card>
     );
}

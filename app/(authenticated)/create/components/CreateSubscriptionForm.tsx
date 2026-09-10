"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { RecipientInput } from "@/app/components/RecipientInput";
import dynamic from "next/dynamic";
import { webln } from "@getalby/sdk";
import { Upload, Plus, FileSpreadsheet, Wallet, CheckCircle2, Zap, Server, Flame, ArrowRight, Settings } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import Link from "next/link";
import { BulkImportModal } from "./BulkImportModal";

const BitcoinConnectButton = dynamic(
  () => import("@getalby/bitcoin-connect-react").then((mod) => mod.Button),
  { ssr: false }
);

interface WalletItem {
  id: string;
  name: string;
  provider: "NWC" | "LNBITS" | "BLINK";
  isDefault: boolean;
}

export function CreateSubscriptionForm() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nwcUrl, setNwcUrl] = useState("");
  const [subscriptionName, setSubscriptionName] = useState("");
  const [message, setMessage] = useState("");

  const [scheduleType, setScheduleType] = useState<"interval" | "cron">("interval");
  const [intervalValue, setIntervalValue] = useState("1");
  const [intervalUnit, setIntervalUnit] = useState("days");
  const [cronExpression, setCronExpression] = useState("0 9 * * 1");

  const [recipients, setRecipients] = useState([
    { lightningAddress: "", amount: "", currency: "SATS", label: "" },
  ]);

  const [showImportModal, setShowImportModal] = useState(false);

  // Default Wallet State
  const [defaultWallet, setDefaultWallet] = useState<WalletItem | null>(null);
  const [defaultWalletBalance, setDefaultWalletBalance] = useState<number | null>(null);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);

  useEffect(() => {
    fetchWallets();

    import("@getalby/bitcoin-connect-react").then((mod) =>
      mod.init({
        filters: ["nwc"],
        appName: "Sallty",
      })
    );
  }, []);

  const fetchNwcBalance = async (nwcUrl: string): Promise<number | null> => {
    try {
      const nwc = new webln.NostrWebLNProvider({ nostrWalletConnectUrl: nwcUrl });
      await nwc.enable();
      const info = await nwc.getBalance();
      nwc.close();
      return info.balance;
    } catch (e) {
      console.error("NWC balance fetch failed", e);
      return null;
    }
  };

  const fetchWallets = async () => {
    try {
      const res = await fetch("/api/wallets");
      if (res.ok) {
        const wallets: WalletItem[] = await res.json();
        const def = wallets.find((w) => w.isDefault) || wallets[0] || null;
        setDefaultWallet(def);

        if (def) {
          fetch(`/api/wallets/${def.id}/test`)
            .then((r) => r.json())
            .then(async (data) => {
              if (!data.ok) return;
              // NWC: balance must be fetched client-side via WebSocket
              if (data.provider === "NWC" && data.nwcUrl) {
                const balance = await fetchNwcBalance(data.nwcUrl);
                if (balance !== null) setDefaultWalletBalance(balance);
              } else if (data.balanceSats !== undefined) {
                setDefaultWalletBalance(data.balanceSats);
              }
            })
            .catch(() => {});
        }
      }
    } catch (e) {
      console.error("Failed to fetch wallets", e);
    } finally {
      setIsLoadingWallets(false);
    }
  };

  const handleRecipientChange = (index: number, field: string, value: string) => {
    const newRecipients = [...recipients];
    newRecipients[index] = { ...newRecipients[index], [field]: value };
    setRecipients(newRecipients);
  };

  const addRecipient = () => {
    setRecipients([...recipients, { lightningAddress: "", amount: "", currency: "SATS", label: "" }]);
  };

  const removeRecipient = (index: number) => {
    setRecipients(recipients.filter((_, i) => i !== index));
  };

  const handleImportRecipients = (imported: Array<{ lightningAddress: string; amount: string; currency: string; label: string }>) => {
    if (imported.length > 0) {
      setRecipients(imported);
    }
  };

  const totalSats = recipients.reduce((acc, r) => acc + (Number.parseInt(r.amount, 10) || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nwcUrl && !defaultWallet) {
      toast.error("Please configure a payment wallet in Settings first");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        name: subscriptionName || undefined,
        message: message.trim() || undefined,
        nwcUrl: nwcUrl || undefined,
        walletId: !nwcUrl && defaultWallet ? defaultWallet.id : undefined,
        recipients: recipients.map((r) => ({
          lightningAddress: r.lightningAddress,
          amount: Number.parseFloat(r.amount),
          currency: r.currency || "SATS",
          label: r.label,
        })),
        schedule: {
          type: scheduleType,
          value:
            scheduleType === "interval"
              ? `${intervalValue} ${Number.parseInt(intervalValue, 10) === 1 ? intervalUnit.replace(/s$/, "") : intervalUnit}`
              : cronExpression,
        },
      };

      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const error = await res.text();
        throw new Error(error);
      }

      toast.success("Subscription created successfully!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to create subscription");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getProviderBadge = (type: string) => {
    switch (type) {
      case "NWC":
        return <Badge variant="primary" size="sm" icon={<Zap size={10} />}>NWC Wallet</Badge>;
      case "LNBITS":
        return <Badge variant="warning" size="sm" icon={<Server size={10} />}>LNbits API</Badge>;
      case "BLINK":
        return <Badge variant="error" size="sm" icon={<Flame size={10} />}>Blink API</Badge>;
      default:
        return <Badge variant="outline" size="sm">{type}</Badge>;
    }
  };

  return (
    <div className="glass-card p-6 lg:p-10 max-w-3xl mx-auto animate-in fade-in zoom-in duration-300">
      <h2 className="section-title mb-6">Create New Payment Plan</h2>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="form-control">
          <label className="label">
            <span className="label-text font-bold">Subscription Name</span>
          </label>
          <input
            type="text"
            placeholder="Monthly Salary"
            className="input-styled input-lg w-full"
            value={subscriptionName}
            onChange={(e) => setSubscriptionName(e.target.value)}
          />
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-lg text-primary">Recipients</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="btn btn-sm btn-outline gap-1.5 text-xs rounded-xl hover:bg-primary hover:text-white transition-all shadow-sm"
              >
                <FileSpreadsheet size={15} />
                <span>Bulk Import (Excel / CSV / JSON)</span>
              </button>
              <button type="button" onClick={addRecipient} className="btn btn-sm btn-ghost gap-1 text-primary">
                <Plus size={14} /> Add Recipient
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {recipients.map((recipient, index) => (
              <RecipientInput
                key={index}
                index={index}
                recipient={recipient}
                onChange={handleRecipientChange}
                onRemove={removeRecipient}
                isOnly={recipients.length === 1}
              />
            ))}
          </div>

          <div className="text-right text-sm text-base-content/60 font-mono">
            Total Recipients: <span className="text-primary font-bold">{recipients.length}</span>
          </div>
        </div>

        <div className="divider opacity-50"></div>

        <div className="form-control">
          <label className="label">
            <span className="label-text font-bold">Message (optional)</span>
          </label>
          <textarea
            placeholder="Thanks for your work!"
            className="textarea textarea-bordered w-full bg-base-200/60"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={200}
          />
          <label className="label">
            <span className="label-text-alt opacity-60">{message.length}/200</span>
          </label>
        </div>

        <div className="divider opacity-50"></div>

        <div className="space-y-4">
          <h3 className="font-bold text-lg text-primary">Schedule</h3>

          <div className="tabs tabs-boxed bg-base-300/50 p-1">
            <a className={`tab flex-1 ${scheduleType === "interval" ? "tab-active !bg-primary !text-white" : ""}`} onClick={() => setScheduleType("interval")}>
              Interval
            </a>
            <a className={`tab flex-1 ${scheduleType === "cron" ? "tab-active !bg-primary !text-white" : ""}`} onClick={() => setScheduleType("cron")}>
              Advanced (Cron)
            </a>
          </div>

          <div className="p-4 bg-base-300/30 rounded-xl">
            {scheduleType === "interval" ? (
              <div className="flex items-center gap-4">
                <span className="text-sm">Repeat every</span>
                <input
                  type="number"
                  min="1"
                  title="Interval value"
                  aria-label="Interval value"
                  className="input-styled input-sm w-20 text-center"
                  value={intervalValue}
                  onChange={(e) => setIntervalValue(e.target.value)}
                />
                <select
                  title="Time unit"
                  aria-label="Time unit"
                  className="select select-bordered select-sm bg-base-200"
                  value={intervalUnit}
                  onChange={(e) => setIntervalUnit(e.target.value)}
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-4">
                  <span className="text-sm">Cron Expression</span>
                  <input
                    type="text"
                    className="input-styled input-sm flex-1 font-mono"
                    placeholder="* * * * *"
                    value={cronExpression}
                    onChange={(e) => setCronExpression(e.target.value)}
                  />
                </div>
                <div className="text-xs text-base-content/50">
                  <span className="font-bold">Examples:</span>
                  <ul className="list-disc list-inside mt-1 ml-2 space-y-1">
                    <li><code className="bg-base-300 px-1 rounded">0 9 * * 1</code> = Every Monday at 9:00 AM</li>
                    <li><code className="bg-base-300 px-1 rounded">0 0 1 * *</code> = 1st of every month</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="divider opacity-50"></div>

        {/* Payment Source Section */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-lg text-primary">Payment Source</h3>
            <Link href="/settings" className="text-xs text-primary hover:underline flex items-center gap-1">
              <Settings size={12} />
              <span>Manage Wallets</span>
            </Link>
          </div>

          {isLoadingWallets ? (
            <div className="p-6 text-center bg-base-200/40 rounded-2xl">
              <span className="loading loading-spinner loading-sm" />
            </div>
          ) : defaultWallet ? (
            <div className="p-5 bg-base-200/50 rounded-2xl border border-primary/40 shadow-sm space-y-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <div className="font-bold text-base flex items-center gap-2">
                    <Wallet size={18} className="text-primary" />
                    <span>{defaultWallet.name}</span>
                    <Badge variant="success" size="sm" icon={<CheckCircle2 size={10} />}>
                      Default Wallet
                    </Badge>
                  </div>
                  <div>{getProviderBadge(defaultWallet.provider)}</div>
                </div>

                {defaultWalletBalance !== null && (
                  <div className="text-right">
                    <div className="text-[10px] uppercase font-semibold text-base-content/50 tracking-wider">Available Balance</div>
                    <div className="font-mono font-extrabold text-base text-success flex items-center gap-1">
                      <Zap size={14} className="fill-success" />
                      <span>{defaultWalletBalance.toLocaleString()} sats</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="text-xs text-base-content/60 border-t border-base-content/10 pt-3 flex justify-between items-center">
                <span>Payments will automatically be debited from this wallet.</span>
                <Link href="/settings" className="text-primary hover:underline text-[11px] font-semibold flex items-center gap-0.5">
                  <span>Switch</span>
                  <ArrowRight size={10} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-warning/10 p-6 rounded-2xl border border-warning/30 flex flex-col items-center gap-3 text-center">
              <p className="text-xs text-warning font-semibold">
                No default payment wallet configured. Please add a wallet in Settings or connect via NWC below.
              </p>
              <div className="not-prose">
                <BitcoinConnectButton
                  onConnected={(provider: webln.NostrWebLNProvider) => {
                    if (provider.client?.nostrWalletConnectUrl) {
                      setNwcUrl(provider.client.nostrWalletConnectUrl);
                    }
                  }}
                />
              </div>
              <Link href="/settings" className="btn btn-xs btn-warning mt-1">
                Go to Settings → Wallets
              </Link>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="btn btn-gradient btn-lg w-full"
          disabled={isSubmitting || (!nwcUrl && !defaultWallet) || recipients.length === 0}
        >
          {isSubmitting ? (
            <span className="loading loading-spinner"></span>
          ) : (
            <span>Confirm & Activate Plan</span>
          )}
        </button>
      </form>

      {/* Universal Bulk Import Modal (Excel, CSV, JSON, TSV) */}
      <BulkImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImportRecipients}
      />
    </div>
  );
}


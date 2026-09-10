"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { RecipientInput } from "@/app/components/RecipientInput";
import dynamic from "next/dynamic";
import { webln } from "@getalby/sdk";
import Link from "next/link";
import { ArrowLeft, Save, Wallet, CheckCircle2, Zap, Server, Flame, Settings } from "lucide-react";
import { Badge } from "@/components/ui";

const BitcoinConnectButton = dynamic(
  () => import("@getalby/bitcoin-connect-react").then((mod) => mod.Button),
  { ssr: false }
);

interface Recipient {
  id?: string;
  lightningAddress: string;
  amount: number | string;
  currency: string;
  label?: string | null;
}

interface SubscriptionData {
  id: string;
  name?: string | null;
  message?: string | null;
  cronExpression?: string | null;
  sleepDuration?: string | null;
  recipients: Recipient[];
}

interface EditSubscriptionFormProps {
  subscription: SubscriptionData;
}

interface WalletItem {
  id: string;
  name: string;
  provider: "NWC" | "LNBITS" | "BLINK";
  isDefault: boolean;
}

export function EditSubscriptionForm({ subscription }: EditSubscriptionFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nwcUrl, setNwcUrl] = useState("");
  const [subscriptionName, setSubscriptionName] = useState(subscription.name || "");
  const [message, setMessage] = useState(subscription.message || "");

  // Determine initial schedule type
  const isCron = !!subscription.cronExpression;
  const [scheduleType, setScheduleType] = useState<"interval" | "cron">(isCron ? "cron" : "interval");

  // Parse interval value and unit if applicable
  let initVal = "1";
  let initUnit = "days";
  if (subscription.sleepDuration) {
    const parts = subscription.sleepDuration.split(" ");
    if (parts.length >= 2) {
      initVal = parts[0];
      initUnit = parts[1].endsWith("s") ? parts[1] : `${parts[1]}s`;
    }
  }

  const [intervalValue, setIntervalValue] = useState(initVal);
  const [intervalUnit, setIntervalUnit] = useState(initUnit);
  const [cronExpression, setCronExpression] = useState(subscription.cronExpression || "0 9 * * 1");

  const [recipients, setRecipients] = useState(
    subscription.recipients.map((r) => ({
      lightningAddress: r.lightningAddress,
      amount: String(r.amount),
      currency: r.currency || "SATS",
      label: r.label || "",
    }))
  );

  // Default Wallet State
  const [defaultWallet, setDefaultWallet] = useState<WalletItem | null>(null);
  const [defaultWalletBalance, setDefaultWalletBalance] = useState<number | null>(null);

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

  const totalSats = recipients.reduce((acc, r) => acc + (Number.parseInt(r.amount, 10) || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        name: subscriptionName || undefined,
        message: message.trim() || undefined,
        nwcUrl: nwcUrl || undefined,
        recipients: recipients.map((r) => ({
          lightningAddress: r.lightningAddress,
          amount: Number.parseInt(r.amount, 10),
          currency: r.currency,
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

      const res = await fetch(`/api/subscriptions/${subscription.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const error = await res.text();
        throw new Error(error);
      }

      toast.success("Subscription updated successfully!");
      router.push(`/subscriptions/${subscription.id}`);
      router.refresh();
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to update subscription");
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
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href={`/subscriptions/${subscription.id}`}>
            <button className="btn btn-circle btn-sm btn-ghost">
              <ArrowLeft size={18} />
            </button>
          </Link>
          <h2 className="section-title text-2xl font-bold">Edit Payment Plan</h2>
        </div>
      </div>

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
          <div className="flex justify-between items-end">
            <h3 className="font-bold text-lg text-primary">Recipients</h3>
            <button type="button" onClick={addRecipient} className="btn btn-sm btn-ghost gap-1 text-primary">
              <span>+</span> Add Recipient
            </button>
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
            Total: <span className="text-primary font-bold">{totalSats} sats</span>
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

          {defaultWallet ? (
            <div className="p-5 bg-base-200/50 rounded-2xl border border-primary/40 shadow-sm space-y-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <div className="font-bold text-base flex items-center gap-2">
                    <Wallet size={18} className="text-primary" />
                    <span>{defaultWallet.name}</span>
                    <Badge variant="success" size="sm" icon={<CheckCircle2 size={10} />}>
                      Default Active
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

              {nwcUrl ? (
                <div className="text-xs text-success font-semibold flex items-center gap-1">
                  <span>✓</span> Custom NWC Wallet URL connected for this plan
                </div>
              ) : (
                <div className="text-xs text-base-content/50 border-t border-base-content/10 pt-3">
                  This plan will automatically debit from your Default Wallet ({defaultWallet.name}).
                </div>
              )}
            </div>
          ) : (
            <div className="bg-base-300/30 p-6 rounded-xl border border-base-300 flex flex-col items-center gap-4">
              <p className="text-sm text-center text-base-content/70">
                Connect a Nostr Wallet Connect URL or configure a default wallet in Settings.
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
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <Link href={`/subscriptions/${subscription.id}`} className="flex-1">
            <button type="button" className="btn btn-ghost btn-lg w-full">
              Cancel
            </button>
          </Link>
          <button
            type="submit"
            className="btn btn-gradient btn-lg flex-1 gap-2"
            disabled={isSubmitting || totalSats <= 0}
          >
            {isSubmitting ? (
              <span className="loading loading-spinner"></span>
            ) : (
              <>
                <Save size={18} />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

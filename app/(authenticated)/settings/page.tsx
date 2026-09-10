"use client";

import { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { User, Wallet, Bell, ShieldCheck, Mail, AlertTriangle, Lock, Server, CheckCircle2, Send } from "lucide-react";
import { WalletManager } from "./components/WalletManager";
import { ProfileSection } from "./components/ProfileSection";
import { Card, Button, Input, Badge } from "@/components/ui";

type SettingsSection = "profile" | "wallets" | "notifications" | "security";

export default function SettingsPage() {
     const [activeSection, setActiveSection] = useState<SettingsSection>("profile");
     const [userData, setUserData] = useState<{
          pubkey?: string;
          email?: string;
          sendPaymentNotifications?: boolean;
          telegramChatId?: string | null;
          telegramUsername?: string | null;
          sendTelegramNotifications?: boolean;
          createdAt?: string;
     } | null>(null);

     const [emailInput, setEmailInput] = useState("");
     const [sendEmailNotifications, setSendEmailNotifications] = useState(true);

     const [telegramChatIdInput, setTelegramChatIdInput] = useState("");
     const [telegramUsername, setTelegramUsername] = useState<string | null>(null);
     const [sendTelegramNotifications, setSendTelegramNotifications] = useState(true);

     const [isLoading, setIsLoading] = useState(true);
     const [isSavingEmail, setIsSavingEmail] = useState(false);
     const [isConnectingTelegram, setIsConnectingTelegram] = useState(false);
     const [isTestingTelegram, setIsTestingTelegram] = useState(false);
     const [isSavingTelegramChatId, setIsSavingTelegramChatId] = useState(false);

     useEffect(() => {
          fetchProfile();
     }, []);

     const fetchProfile = async () => {
          try {
               const res = await fetch("/api/user");
               if (res.ok) {
                    const data = await res.json();
                    setUserData(data);
                    setEmailInput(data.email || "");
                    setSendEmailNotifications(data.sendPaymentNotifications !== false);
                    setTelegramChatIdInput(data.telegramChatId || "");
                    setTelegramUsername(data.telegramUsername || null);
                    setSendTelegramNotifications(data.sendTelegramNotifications !== false);
               }
          } catch (error) {
               console.error("Failed to fetch user profile", error);
          } finally {
               setIsLoading(false);
          }
     };

     const handleSaveEmail = async (e: React.FormEvent) => {
          e.preventDefault();
          setIsSavingEmail(true);
          try {
               const res = await fetch("/api/user", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: emailInput }),
               });
               if (!res.ok) throw new Error("Failed to update email");
               toast.success("Email address saved successfully!");
               fetchProfile();
          } catch (error) {
               toast.error("Error saving email address");
          } finally {
               setIsSavingEmail(false);
          }
     };

     const handleToggleEmailNotifications = async () => {
          const newValue = !sendEmailNotifications;
          setSendEmailNotifications(newValue);
          try {
               const res = await fetch("/api/user", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ sendPaymentNotifications: newValue }),
               });
               if (!res.ok) throw new Error("Failed to update preferences");
               toast.success(newValue ? "Email notifications enabled" : "Email notifications paused");
          } catch (error) {
               setSendEmailNotifications(!newValue);
               toast.error("Failed to update notification settings");
          }
     };

     const handleToggleTelegramNotifications = async () => {
          const newValue = !sendTelegramNotifications;
          setSendTelegramNotifications(newValue);
          try {
               const res = await fetch("/api/user", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ sendTelegramNotifications: newValue }),
               });
               if (!res.ok) throw new Error("Failed to update preferences");
               toast.success(newValue ? "Telegram notifications enabled" : "Telegram notifications paused");
          } catch (error) {
               setSendTelegramNotifications(!newValue);
               toast.error("Failed to update notification settings");
          }
     };

     const handleConnectTelegram = async () => {
          setIsConnectingTelegram(true);
          try {
               const res = await fetch("/api/telegram/connect-link");
               if (!res.ok) throw new Error("Failed to get Telegram connect link");
               const data = await res.json();
               window.open(data.url, "_blank");
               toast.success("Opened Telegram app! Click START in Telegram to finish linking.", { duration: 5000 });
          } catch (error) {
               toast.error("Could not generate Telegram connect link");
          } finally {
               setIsConnectingTelegram(false);
          }
     };

     const handleSaveManualTelegramChatId = async (e: React.FormEvent) => {
          e.preventDefault();
          setIsSavingTelegramChatId(true);
          try {
               const res = await fetch("/api/user", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ telegramChatId: telegramChatIdInput }),
               });
               if (!res.ok) throw new Error("Failed to update Chat ID");
               toast.success("Telegram Chat ID saved!");
               fetchProfile();
          } catch (error) {
               toast.error("Failed to save Chat ID");
          } finally {
               setIsSavingTelegramChatId(false);
          }
     };

     const handleSendTestTelegram = async () => {
          setIsTestingTelegram(true);
          try {
               const res = await fetch("/api/telegram/test", { method: "POST" });
               if (!res.ok) {
                    const text = await res.text();
                    throw new Error(text || "Failed to send test alert");
               }
               toast.success("Test alert sent to Telegram!");
          } catch (error: any) {
               toast.error(error.message || "Error sending Telegram test alert");
          } finally {
               setIsTestingTelegram(false);
          }
     };

     const handleDisconnectTelegram = async () => {
          if (!confirm("Are you sure you want to disconnect Telegram notifications?")) return;
          try {
               const res = await fetch("/api/user", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ disconnectTelegram: true }),
               });
               if (!res.ok) throw new Error("Failed to disconnect");
               toast.success("Telegram disconnected");
               fetchProfile();
          } catch (error) {
               toast.error("Failed to disconnect Telegram");
          }
     };

     if (isLoading) {
          return (
               <div className="p-16 text-center">
                    <span className="loading loading-spinner loading-lg text-primary" />
               </div>
          );
     }

     const navItems = [
          { id: "profile" as SettingsSection, label: "Profile & Identity", icon: <User size={18} /> },
          { id: "wallets" as SettingsSection, label: "Wallet Providers", icon: <Wallet size={18} /> },
          { id: "notifications" as SettingsSection, label: "Notifications & Alerts", icon: <Bell size={18} /> },
          { id: "security" as SettingsSection, label: "Security & Encryption", icon: <ShieldCheck size={18} /> },
     ];

     return (
          <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in pb-24">
               {/* Header Banner */}
               <div className="border-b border-base-content/10 pb-6">
                    <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>
                    <p className="text-sm text-base-content/60 mt-1">
                         Manage your Nostr cryptographic identity, Lightning payment providers, and execution alerts.
                    </p>
               </div>

               {/* Mobile Sub-Nav Pills */}
               <div className="flex lg:hidden overflow-x-auto gap-2 pb-2 scrollbar-none">
                    {navItems.map((item) => (
                         <button
                              key={item.id}
                              onClick={() => setActiveSection(item.id)}
                              className={`btn btn-sm gap-2 whitespace-nowrap ${
                                   activeSection === item.id ? "btn-primary" : "btn-ghost bg-base-200/60"
                              }`}
                         >
                              {item.icon}
                              <span>{item.label}</span>
                         </button>
                    ))}
               </div>

               {/* Desktop Grid Layout (Sidebar + Main View) */}
               <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
                    {/* Left Sidebar Sub-Navigation */}
                    <nav className="hidden lg:block lg:col-span-1 sticky top-24 self-start space-y-1 bg-base-200/30 p-2 rounded-2xl border border-base-content/5 shadow-sm">
                         {navItems.map((item) => {
                              const isActive = activeSection === item.id;
                              return (
                                   <button
                                        key={item.id}
                                        onClick={() => setActiveSection(item.id)}
                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-xs transition-all text-left ${
                                             isActive
                                                  ? "bg-primary text-white shadow-md shadow-primary/20"
                                                  : "text-base-content/70 hover:bg-base-200 hover:text-base-content"
                                        }`}
                                   >
                                        {item.icon}
                                        <span>{item.label}</span>
                                   </button>
                              );
                         })}
                    </nav>

                    {/* Right Content Area */}
                    <main className="lg:col-span-3 space-y-6 min-h-[500px]">
                         {/* Section 1: Profile & Identity */}
                         {activeSection === "profile" && (
                              <div className="animate-in fade-in duration-200">
                                   <ProfileSection
                                        pubkey={userData?.pubkey}
                                        createdAt={userData?.createdAt}
                                        email={userData?.email}
                                   />
                              </div>
                         )}

                         {/* Section 2: Wallet Providers */}
                         {activeSection === "wallets" && (
                              <div className="animate-in fade-in duration-200">
                                   <WalletManager />
                              </div>
                         )}

                         {/* Section 3: Notifications & Alerts */}
                         {activeSection === "notifications" && (
                              <div className="animate-in fade-in duration-200 space-y-6">
                                   {/* Email Notifications Card */}
                                   <Card glass className="p-8 space-y-6">
                                        <div className="flex items-center gap-3 border-b border-base-content/10 pb-4">
                                             <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-500">
                                                  <Mail size={24} />
                                             </div>
                                             <div>
                                                  <h2 className="font-bold text-xl">Email Execution Alerts</h2>
                                                  <p className="text-xs text-base-content/60">
                                                       Receive execution summaries and payment status reports via SMTP email.
                                                  </p>
                                             </div>
                                        </div>

                                        <form onSubmit={handleSaveEmail} className="space-y-3">
                                             <Input
                                                  label="Email Address"
                                                  type="email"
                                                  placeholder="you@example.com"
                                                  value={emailInput}
                                                  onChange={(e) => setEmailInput(e.target.value)}
                                                  helperText="Used strictly for sending payment execution reports."
                                             />
                                             <Button
                                                  type="submit"
                                                  variant="primary"
                                                  size="sm"
                                                  isLoading={isSavingEmail}
                                             >
                                                  Save Email Address
                                             </Button>
                                        </form>

                                        <div className="divider my-2 opacity-30" />

                                        <div className="flex items-center justify-between p-4 bg-base-200/50 rounded-2xl border border-base-content/10">
                                             <div className="flex items-center gap-3">
                                                  <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                                                       <Mail size={18} />
                                                  </div>
                                                  <div>
                                                       <div className="font-bold text-sm">Email Payout Receipts</div>
                                                       <div className="text-xs text-base-content/60">
                                                            Send automated email reports after payouts run
                                                       </div>
                                                  </div>
                                             </div>
                                             <input
                                                  type="checkbox"
                                                  className="toggle toggle-primary"
                                                  checked={sendEmailNotifications}
                                                  onChange={handleToggleEmailNotifications}
                                                  aria-label="Toggle email notifications"
                                             />
                                        </div>

                                        {!emailInput && sendEmailNotifications && (
                                             <div className="p-3 bg-warning/10 border border-warning/20 rounded-xl text-xs text-warning flex items-center gap-2">
                                                  <AlertTriangle size={16} />
                                                  <span>Please enter and save an email address above to receive notifications.</span>
                                             </div>
                                        )}
                                   </Card>

                                   {/* Telegram Notifications Card */}
                                   <Card glass className="p-8 space-y-6">
                                        <div className="flex items-center justify-between border-b border-base-content/10 pb-4">
                                             <div className="flex items-center gap-3">
                                                  <div className="p-3 bg-sky-500/10 rounded-2xl text-sky-500">
                                                       <Send size={24} />
                                                  </div>
                                                  <div>
                                                       <h2 className="font-bold text-xl">Telegram Execution Alerts</h2>
                                                       <p className="text-xs text-base-content/60">
                                                            Receive instant payment execution receipts directly on Telegram.
                                                       </p>
                                                  </div>
                                             </div>
                                             {userData?.telegramChatId && (
                                                  <Badge variant="success" size="md" icon={<CheckCircle2 size={12} />}>
                                                       Connected
                                                  </Badge>
                                             )}
                                        </div>

                                        {/* Telegram Auto-Connect Action */}
                                        <div className="p-5 bg-base-200/50 rounded-2xl border border-base-content/10 space-y-4">
                                             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                                  <div>
                                                       <div className="font-bold text-sm flex items-center gap-2">
                                                            <span>Telegram Bot Integration</span>
                                                            {userData?.telegramUsername && (
                                                                 <span className="text-sky-500 text-xs font-semibold">
                                                                      @{userData.telegramUsername}
                                                                 </span>
                                                            )}
                                                       </div>
                                                       <div className="text-xs text-base-content/60 mt-0.5">
                                                            {userData?.telegramChatId
                                                                 ? `Chat ID: ${userData.telegramChatId}`
                                                                 : "Connect your Telegram account via one-click Deep Link to receive alerts."}
                                                       </div>
                                                  </div>

                                                  <div className="flex items-center gap-2">
                                                       {userData?.telegramChatId ? (
                                                            <>
                                                                 <Button
                                                                      variant="outline"
                                                                      size="sm"
                                                                      onClick={handleSendTestTelegram}
                                                                      isLoading={isTestingTelegram}
                                                                 >
                                                                      Send Test Alert
                                                                 </Button>
                                                                 <button
                                                                      onClick={handleDisconnectTelegram}
                                                                      className="btn btn-ghost btn-xs text-error hover:bg-error/10"
                                                                      title="Disconnect Telegram"
                                                                 >
                                                                      Disconnect
                                                                 </button>
                                                            </>
                                                       ) : (
                                                            <Button
                                                                 variant="primary"
                                                                 size="sm"
                                                                 className="bg-sky-500 hover:bg-sky-600 border-none text-white gap-2"
                                                                 onClick={handleConnectTelegram}
                                                                 isLoading={isConnectingTelegram}
                                                            >
                                                                 <Send size={14} />
                                                                 <span>Connect Telegram</span>
                                                            </Button>
                                                       )}
                                                  </div>
                                             </div>

                                             {/* Manual Chat ID Fallback Option */}
                                             <details className="text-xs text-base-content/60 border-t border-base-content/10 pt-3">
                                                  <summary className="cursor-pointer font-medium text-primary hover:underline">
                                                       Manual Chat ID Entry (Advanced)
                                                  </summary>
                                                  <form onSubmit={handleSaveManualTelegramChatId} className="mt-3 flex items-center gap-2">
                                                       <Input
                                                            type="text"
                                                            placeholder="Enter Chat ID (e.g. 123456789)"
                                                            value={telegramChatIdInput}
                                                            onChange={(e) => setTelegramChatIdInput(e.target.value)}
                                                            className="flex-1 input-sm"
                                                       />
                                                       <Button type="submit" variant="outline" size="sm" isLoading={isSavingTelegramChatId}>
                                                            Save Chat ID
                                                       </Button>
                                                  </form>
                                             </details>
                                        </div>

                                        <div className="divider my-2 opacity-30" />

                                        {/* Telegram Independent Toggle */}
                                        <div className="flex items-center justify-between p-4 bg-base-200/50 rounded-2xl border border-base-content/10">
                                             <div className="flex items-center gap-3">
                                                  <div className="p-2 rounded-xl bg-sky-500/10 text-sky-500">
                                                       <Send size={18} />
                                                  </div>
                                                  <div>
                                                       <div className="font-bold text-sm">Telegram Payout Receipts</div>
                                                       <div className="text-xs text-base-content/60">
                                                            Send instant Telegram notification reports after recurring payouts run
                                                       </div>
                                                  </div>
                                             </div>
                                             <input
                                                  type="checkbox"
                                                  className="toggle toggle-accent"
                                                  checked={sendTelegramNotifications}
                                                  onChange={handleToggleTelegramNotifications}
                                                  aria-label="Toggle Telegram notifications"
                                             />
                                        </div>

                                        {!userData?.telegramChatId && sendTelegramNotifications && (
                                             <div className="p-3 bg-warning/10 border border-warning/20 rounded-xl text-xs text-warning flex items-center gap-2">
                                                  <AlertTriangle size={16} />
                                                  <span>Click "Connect Telegram" above to pair your account and receive alerts.</span>
                                             </div>
                                        )}
                                   </Card>
                              </div>
                         )}

                         {/* Section 4: Security & System Infrastructure */}
                         {activeSection === "security" && (
                              <div className="animate-in fade-in duration-200">
                                   <Card glass className="p-8 space-y-6">
                                        <div className="flex items-center gap-3 border-b border-base-content/10 pb-4">
                                             <div className="p-3 bg-success/10 rounded-2xl text-success">
                                                  <ShieldCheck size={24} />
                                             </div>
                                             <div>
                                                  <h2 className="font-bold text-xl">Security & Encryption</h2>
                                                  <p className="text-xs text-base-content/60">
                                                       Cryptographic protection and infrastructure security status.
                                                  </p>
                                             </div>
                                        </div>

                                        <div className="space-y-4 text-xs">
                                             <div className="p-4 bg-base-200/50 rounded-2xl border border-base-content/10 flex items-center justify-between">
                                                  <div className="flex items-center gap-3">
                                                       <Lock className="text-primary" size={18} />
                                                       <div>
                                                            <div className="font-bold">AES-256-GCM Wallet Encryption</div>
                                                            <div className="text-base-content/60">NWC & API credentials encrypted at rest</div>
                                                       </div>
                                                  </div>
                                                  <Badge variant="success" size="sm" icon={<CheckCircle2 size={10} />}>
                                                       Encrypted
                                                  </Badge>
                                             </div>

                                             <div className="p-4 bg-base-200/50 rounded-2xl border border-base-content/10 flex items-center justify-between">
                                                  <div className="flex items-center gap-3">
                                                       <ShieldCheck className="text-secondary" size={18} />
                                                       <div>
                                                            <div className="font-bold">Strict Transport Security (HSTS)</div>
                                                            <div className="text-base-content/60">Max-age 63,072,000s with preload</div>
                                                       </div>
                                                  </div>
                                                  <Badge variant="success" size="sm" icon={<CheckCircle2 size={10} />}>
                                                       Active
                                                  </Badge>
                                             </div>

                                             <div className="p-4 bg-base-200/50 rounded-2xl border border-base-content/10 flex items-center justify-between">
                                                  <div className="flex items-center gap-3">
                                                       <Server className="text-warning" size={18} />
                                                       <div>
                                                            <div className="font-bold">Nostr JWT Session Auth</div>
                                                            <div className="text-base-content/60">Signed HS256 HTTP-only cookie authentication</div>
                                                       </div>
                                                  </div>
                                                  <Badge variant="success" size="sm" icon={<CheckCircle2 size={10} />}>
                                                       Signed
                                                  </Badge>
                                             </div>
                                        </div>
                                   </Card>
                              </div>
                         )}
                    </main>
               </div>
          </div>
     );
}

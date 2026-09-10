"use client";

import { useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import {
     Zap,
     ShieldCheck,
     Users,
     Clock,
     ArrowRight,
     RefreshCw,
     Sparkles,
     ChevronDown,
     ChevronUp,
     Check,
     Wallet,
     FileSpreadsheet,
     DollarSign,
     Receipt,
     Send,
     ExternalLink,
     ShieldAlert,
     ArrowUpRight,
} from "lucide-react";

interface LandingPageProps {
     session: { userId: string; pubkey: string } | null;
}

export function LandingPage({ session }: LandingPageProps) {
     // Interactive Mock Widget State
     const [activeTab, setActiveTab] = useState<"payroll" | "grant">("payroll");

     // FAQ state
     const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

     const toggleFaq = (index: number) => {
          setOpenFaqIndex(openFaqIndex === index ? null : index);
     };

     const faqs = [
          {
               q: "Does Sallty hold or control my Bitcoin funds?",
               a: "Never. Sallty is 100% non-custodial. We never have custody of your private keys or Bitcoin. Payments are initiated through your connected Nostr Wallet Connect (NWC), LNbits, or Blink credentials. You maintain full control and can revoke permissions or adjust spending limits directly from your wallet at any time."
          },
          {
               q: "Which Lightning wallets and providers are supported?",
               a: "Sallty supports any wallet with Nostr Wallet Connect (NIP-47), including Alby, Mutiny, Umbrel, Zeus, and Primal. Additionally, you can connect directly via LNbits (Host URL + Admin API Key) or Blink (API Key) with multi-wallet switching."
          },
          {
               q: "How does fiat currency to Bitcoin (Sats) auto-conversion work?",
               a: "When setting up a payout in fiat currency (e.g. $100/mo retainer), Sallty fetches the real-time Bitcoin market rate at the exact moment of execution, converts the amount into the exact Satoshis required, and pays the recipient instantly over the Lightning Network."
          },
          {
               q: "What happens if a recipient's payment fails or wallet is low on funds?",
               a: "If an execution encounters an issue, Sallty sends an instant Telegram or Email alert with error details. You can use Selective Retry to re-run only the failed recipients without double-paying successful ones, or pause the schedule anytime."
          },
          {
               q: "Are payment receipts verifiable by recipients?",
               a: "Yes! Every successful transaction generates a shareable Public Digital Receipt with cryptographic payment proof (Preimage), timestamp, satoshi amount, and recipient Lightning address."
          }
     ];

     const walletPills = [
          "Alby Hub",
          "Mutiny Wallet",
          "Umbrel NWC",
          "Zeus",
          "Primal",
          "LNbits",
          "Blink",
          "NIP-47 & NIP-46",
     ];

     return (
          <div className="min-h-screen flex flex-col bg-base-100 text-base-content selection:bg-primary selection:text-white relative overflow-hidden">
               {/* Ambient Glow Lights */}
               <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[600px] pointer-events-none z-0">
                    <div className="absolute top-[-100px] left-1/4 w-[500px] h-[500px] bg-primary/15 rounded-full blur-[140px] animate-pulse" />
                    <div className="absolute top-[120px] right-1/4 w-[450px] h-[450px] bg-amber-500/10 rounded-full blur-[130px]" />
               </div>

               {/* Header / Navigation */}
               <header className="sticky top-0 z-50 backdrop-blur-xl bg-base-100/75 border-b border-base-content/10 transition-all">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
                         {/* Brand Logo */}
                         <Link href="/" className="flex items-center gap-3 group">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-amber-400 flex items-center justify-center text-primary-content shadow-lg shadow-primary/25 group-hover:scale-105 transition-transform">
                                   <Zap size={22} className="fill-current" />
                              </div>
                              <div className="flex flex-col">
                                   <span className="text-2xl font-black tracking-tight bg-gradient-to-r from-primary via-amber-400 to-primary bg-clip-text text-transparent">
                                        Sallty
                                   </span>
                                   <span className="text-[10px] uppercase font-bold tracking-widest text-primary opacity-90 -mt-1">
                                        Lightning Automation
                                   </span>
                              </div>
                         </Link>

                         {/* Navigation Links */}
                         <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-base-content/70">
                              <a href="#features" className="hover:text-primary transition-colors">Features</a>
                              <a href="#how-it-works" className="hover:text-primary transition-colors">How It Works</a>
                              <a href="#faq" className="hover:text-primary transition-colors">FAQ</a>
                         </nav>

                         {/* Header Right */}
                         <div className="flex items-center gap-3">
                              <ThemeToggle />
                              {session ? (
                                   <Link href="/dashboard">
                                        <button className="btn btn-gradient btn-md gap-2 rounded-xl shadow-lg shadow-primary/20">
                                             <span>Dashboard</span>
                                             <ArrowRight size={16} />
                                        </button>
                                   </Link>
                              ) : (
                                   <Link href="/login">
                                        <button className="btn btn-gradient btn-md gap-2 rounded-xl shadow-lg shadow-primary/20">
                                             <Zap size={16} className="fill-current" />
                                             <span>Login with Nostr</span>
                                        </button>
                                   </Link>
                              )}
                         </div>
                    </div>
               </header>

               {/* Hero Section */}
               <section className="relative z-10 pt-12 pb-16 lg:pt-20 lg:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
                         {/* Left Column: Value Prop & CTAs */}
                         <div className="lg:col-span-7 flex flex-col gap-6 text-center lg:text-left">
                              {/* Non-Custodial Multi-Wallet Badge */}
                              <div className="inline-flex items-center gap-2 self-center lg:self-start px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold tracking-wide">
                                   <Sparkles size={14} className="text-amber-400" />
                                   <span>Non-Custodial Multi-Wallet Engine (NWC · LNbits · Blink)</span>
                              </div>

                              {/* Headline */}
                              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.15]">
                                   Automate Your <br />
                                   <span className="bg-gradient-to-r from-primary via-amber-400 to-yellow-500 bg-clip-text text-transparent">
                                        Bitcoin Lightning
                                   </span>{" "}
                                   Payouts.
                              </h1>

                              {/* Subtitle */}
                              <p className="text-base sm:text-lg text-base-content/70 max-w-2xl font-normal leading-relaxed">
                                   Schedule automated recurring payments, team payroll, and grants over Lightning with 100% custody retained. Features multi-wallet support, bulk CSV import, dynamic fiat pricing, and instant Telegram alerts.
                              </p>

                              {/* Action Buttons */}
                              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                                   {session ? (
                                        <Link href="/dashboard" className="w-full sm:w-auto">
                                             <button className="btn btn-lg btn-gradient w-full sm:w-auto px-8 rounded-2xl gap-3 text-base shadow-xl shadow-primary/25">
                                                  <span>Open Dashboard</span>
                                                  <ArrowRight size={20} />
                                             </button>
                                        </Link>
                                   ) : (
                                        <Link href="/login" className="w-full sm:w-auto">
                                             <button className="btn btn-lg btn-gradient w-full sm:w-auto px-8 rounded-2xl gap-3 text-base shadow-xl shadow-primary/25">
                                                  <Zap size={20} className="fill-current" />
                                                  <span>Start with Nostr</span>
                                             </button>
                                        </Link>
                                   )}
                                   <a href="#how-it-works" className="w-full sm:w-auto">
                                        <button className="btn btn-lg btn-ghost border border-base-content/10 w-full sm:w-auto px-6 rounded-2xl gap-2 hover:bg-base-200">
                                             <Clock size={18} />
                                             <span>See How It Works</span>
                                        </button>
                                   </a>
                              </div>

                              {/* Quick Metrics Strip */}
                              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-base-content/10 mt-2 text-left">
                                   <div>
                                        <div className="text-2xl sm:text-3xl font-black text-primary font-mono">100%</div>
                                        <div className="text-xs text-base-content/60 font-medium">Non-Custodial</div>
                                   </div>
                                   <div>
                                        <div className="text-2xl sm:text-3xl font-black text-amber-500 font-mono">0s</div>
                                        <div className="text-xs text-base-content/60 font-medium">Lightning Finality</div>
                                   </div>
                                   <div>
                                        <div className="text-2xl sm:text-3xl font-black text-accent font-mono">3-in-1</div>
                                        <div className="text-xs text-base-content/60 font-medium">NWC · LNbits · Blink</div>
                                   </div>
                              </div>
                         </div>

                         {/* Right Column: Live Interactive Mockup Widget */}
                         <div className="lg:col-span-5 relative">
                              <div className="glass-card p-6 sm:p-7 rounded-3xl border border-primary/20 shadow-2xl relative overflow-hidden bg-base-200/60 backdrop-blur-xl">
                                   {/* Glow Accent */}
                                   <div className="absolute -top-12 -right-12 w-44 h-44 bg-primary/15 rounded-full blur-2xl pointer-events-none" />

                                   {/* Widget Header & Switcher */}
                                   <div className="flex items-center justify-between border-b border-base-content/10 pb-4 mb-5">
                                        <div className="flex items-center gap-1.5">
                                             <button
                                                  onClick={() => setActiveTab("payroll")}
                                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${ activeTab === "payroll"
                                                       ? "bg-primary text-primary-content shadow-sm"
                                                       : "text-base-content/60 hover:text-base-content hover:bg-base-300/50"
                                                       }`}
                                             >
                                                  Dev Payroll (USD)
                                             </button>
                                             <button
                                                  onClick={() => setActiveTab("grant")}
                                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${ activeTab === "grant"
                                                       ? "bg-primary text-primary-content shadow-sm"
                                                       : "text-base-content/60 hover:text-base-content hover:bg-base-300/50"
                                                       }`}
                                             >
                                                  Creator Grant (Sats)
                                             </button>
                                        </div>
                                        <div className="flex items-center gap-1 text-[11px] font-mono text-success font-semibold">
                                             <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                                             Active
                                        </div>
                                   </div>

                                   {/* Tab 1: Dev Payroll */}
                                   {activeTab === "payroll" && (
                                        <div className="space-y-3.5 fade-in">
                                             <div className="p-4 rounded-2xl bg-base-100/90 border border-primary/20 shadow-sm">
                                                  <div className="flex items-center justify-between mb-2">
                                                       <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold">
                                                                 <Users size={16} />
                                                            </div>
                                                            <div>
                                                                 <div className="font-bold text-sm">Core Engineering Payroll</div>
                                                                 <div className="text-[11px] text-base-content/60">3 Recipients (Bulk CSV Import)</div>
                                                            </div>
                                                       </div>
                                                       <div className="text-right">
                                                            <span className="badge badge-sm badge-outline font-mono text-[10px]">Cron: 0 9 * * 1</span>
                                                       </div>
                                                  </div>

                                                  <div className="space-y-1.5 pt-2 border-t border-base-content/5 text-xs">
                                                       <div className="flex justify-between items-center text-base-content/70">
                                                            <span>alice@getalby.com</span>
                                                            <span className="font-mono font-semibold text-base-content">$150.00 <span className="text-[10px] text-primary">(235,400 sats)</span></span>
                                                       </div>
                                                       <div className="flex justify-between items-center text-base-content/70">
                                                            <span>bob@walletofsatoshi.com</span>
                                                            <span className="font-mono font-semibold text-base-content">$100.00 <span className="text-[10px] text-primary">(156,930 sats)</span></span>
                                                       </div>
                                                       <div className="flex justify-between items-center text-base-content/70">
                                                            <span>dev@blink.sv</span>
                                                            <span className="font-mono font-semibold text-base-content">$100.00 <span className="text-[10px] text-primary">(156,930 sats)</span></span>
                                                       </div>
                                                  </div>
                                             </div>
                                        </div>
                                   )}

                                   {/* Tab 2: Creator Grant */}
                                   {activeTab === "grant" && (
                                        <div className="space-y-3.5 fade-in">
                                             <div className="p-4 rounded-2xl bg-base-100/90 border border-primary/20 shadow-sm">
                                                  <div className="flex items-center justify-between mb-3">
                                                       <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
                                                                 <Zap size={16} />
                                                            </div>
                                                            <div>
                                                                 <div className="font-bold text-sm">Monthly Podcast Host Grant</div>
                                                                 <div className="text-[11px] text-base-content/60">satoshi_radio@fountain.fm</div>
                                                            </div>
                                                       </div>
                                                       <div className="text-right">
                                                            <div className="font-mono font-bold text-primary text-sm">100,000 sats</div>
                                                            <div className="text-[10px] text-base-content/50">Every 1st of month</div>
                                                       </div>
                                                  </div>
                                                  <div className="p-2.5 rounded-xl bg-base-200/50 text-[11px] text-base-content/70 flex items-center justify-between">
                                                       <span>Wallet: Alby NWC (Encrypted)</span>
                                                       <span className="text-success font-medium flex items-center gap-1">
                                                            <Check size={12} /> Auto-renewing
                                                       </span>
                                                  </div>
                                             </div>
                                        </div>
                                   )}

                                   {/* Live Notification Simulation */}
                                   <div className="mt-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-primary/10 via-amber-500/10 to-primary/5 border border-primary/30 flex items-center justify-between shadow-md">
                                        <div className="flex items-center gap-2.5">
                                             <div className="w-7 h-7 rounded-full bg-primary text-primary-content flex items-center justify-center shrink-0 shadow-sm">
                                                  <Send size={14} className="fill-current" />
                                             </div>
                                             <div className="text-xs">
                                                  <div className="font-bold text-primary flex items-center gap-1">
                                                       <span>Telegram Alert Dispatched</span>
                                                       <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/20 text-primary">@SalltyAlertsBot</span>
                                                  </div>
                                                  <div className="text-[10px] opacity-70">Payment executed • Preimage verified</div>
                                             </div>
                                        </div>
                                        <span className="badge badge-sm badge-success text-[10px] font-bold">Receipt 100%</span>
                                   </div>

                                   {/* Bottom Security Footer */}
                                   <div className="mt-4 pt-3 border-t border-base-content/10 flex items-center justify-between text-[11px] text-base-content/60">
                                        <span className="flex items-center gap-1">
                                             <ShieldCheck size={13} className="text-success" />
                                             Non-Custodial Keys
                                        </span>
                                        <span className="font-mono text-[10px] opacity-75">Inngest Durable Engine</span>
                                   </div>
                              </div>
                         </div>
                    </div>
               </section>

               {/* Ecosystem & Protocols Banner */}
               <section className="border-y border-base-content/10 bg-base-200/40 py-6 relative z-10">
                    <div className="max-w-7xl mx-auto px-4 text-center">
                         <p className="text-[11px] font-bold uppercase tracking-widest text-base-content/50 mb-4">
                              Seamless Integration with Leading Lightning & Nostr Standards
                         </p>
                         <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
                              {walletPills.map((name, idx) => (
                                   <span
                                        key={idx}
                                        className="px-3.5 py-1.5 rounded-xl bg-base-100/80 border border-base-content/10 font-medium text-xs text-base-content/80 flex items-center gap-2 shadow-sm hover:border-primary/40 hover:text-primary transition-all"
                                   >
                                        <span className="w-1.5 h-1.5 rounded-full bg-primary/70" />
                                        <span>{name}</span>
                                   </span>
                              ))}
                         </div>
                    </div>
               </section>

               {/* Core Capabilities: Bento Grid (4 Essential Pillars) */}
               <section id="features" className="py-20 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full relative z-10">
                    <div className="text-center max-w-3xl mx-auto mb-14">
                         <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-3">
                              <Zap size={14} className="fill-current" />
                              <span>Core Capabilities</span>
                         </div>
                         <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                              Everything Built for Reliable <br />
                              <span className="bg-gradient-to-r from-primary to-amber-500 bg-clip-text text-transparent">
                                   Lightning Recurring Payments
                              </span>
                         </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                         {/* Card 1: Multi-Wallet & Non-Custodial */}
                         <div className="glass-card p-7 sm:p-8 rounded-3xl flex flex-col gap-4 border border-base-content/10 hover:border-primary/40 hover:shadow-xl transition-all duration-300">
                              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                                   <Wallet size={24} />
                              </div>
                              <h3 className="text-xl font-bold">100% Non-Custodial Multi-Wallet</h3>
                              <p className="text-sm text-base-content/70 leading-relaxed">
                                   Never deposit funds into a third party. Connect securely using <b>Nostr Wallet Connect (NIP-47)</b>, <b>LNbits API</b>, or <b>Blink</b>. Set custom spending limits and revoke access from your wallet anytime.
                              </p>
                              <div className="flex flex-wrap gap-2 mt-auto pt-2">
                                   <span className="badge badge-sm badge-outline text-[11px]">NWC (NIP-47)</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">LNbits REST API</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">Blink GraphQL</span>
                              </div>
                         </div>

                         {/* Card 2: Smart Batching & Fiat Conversion */}
                         <div className="glass-card p-7 sm:p-8 rounded-3xl flex flex-col gap-4 border border-base-content/10 hover:border-amber-500/40 hover:shadow-xl transition-all duration-300">
                              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                                   <FileSpreadsheet size={24} />
                              </div>
                              <h3 className="text-xl font-bold">Universal Bulk Import & Fiat Pricing</h3>
                              <p className="text-sm text-base-content/70 leading-relaxed">
                                   Import dozens of team members instantly via <b>Excel (.xlsx)</b>, <b>CSV</b>, <b>JSON</b>, or copy-pasting directly from Google Sheets. Set amounts in <b>fiat currency</b> (e.g. USD) and Sallty dynamically calculates exact Satoshis at execution time.
                              </p>
                              <div className="flex flex-wrap gap-2 mt-auto pt-2">
                                   <span className="badge badge-sm badge-outline text-[11px]">Excel (.xlsx) / CSV / JSON</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">Google Sheets Paste</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">Real-time Fiat → Sats</span>
                              </div>
                         </div>

                         {/* Card 3: Precision Automation & Selective Retry */}
                         <div className="glass-card p-7 sm:p-8 rounded-3xl flex flex-col gap-4 border border-base-content/10 hover:border-accent/40 hover:shadow-xl transition-all duration-300">
                              <div className="w-12 h-12 rounded-2xl bg-accent/10 text-accent flex items-center justify-center">
                                   <RefreshCw size={24} />
                              </div>
                              <h3 className="text-xl font-bold">Precision Cron & Selective Retry</h3>
                              <p className="text-sm text-base-content/70 leading-relaxed">
                                   Powered by <b>Inngest durable execution</b>. Configure standard intervals or 5-field cron schedules. If one recipient in a batch fails, use <b>Individual Recipient Retry</b> to re-execute without double-charging others.
                              </p>
                              <div className="flex flex-wrap gap-2 mt-auto pt-2">
                                   <span className="badge badge-sm badge-outline text-[11px]">5-Field Cron</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">Selective Retry</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">Pause & Pay Now</span>
                              </div>
                         </div>

                         {/* Card 4: Telegram Alerts & Public Proof Receipts */}
                         <div className="glass-card p-7 sm:p-8 rounded-3xl flex flex-col gap-4 border border-base-content/10 hover:border-blue-500/40 hover:shadow-xl transition-all duration-300">
                              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                                   <Send size={24} />
                              </div>
                              <h3 className="text-xl font-bold">Instant Alerts & Public Receipts</h3>
                              <p className="text-sm text-base-content/70 leading-relaxed">
                                   Get instant notifications via <b>Telegram & Email</b>, and share verifiable <b>public payment receipts</b> with cryptographic proof for easy bookkeeping.
                              </p>
                              <div className="flex flex-wrap gap-2 mt-auto pt-2">
                                   <span className="badge badge-sm badge-outline text-[11px]">Telegram Alerts</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">Public Receipts</span>
                                   <span className="badge badge-sm badge-outline text-[11px]">CSV/JSON Export</span>
                              </div>
                         </div>
                    </div>
               </section>

               {/* How It Works (Streamlined 3 Steps) */}
               <section id="how-it-works" className="py-20 bg-base-200/50 border-y border-base-content/10 relative z-10">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                         <div className="text-center max-w-3xl mx-auto mb-14">
                              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-3">
                                   <Clock size={14} />
                                   <span>Simple Workflow</span>
                              </div>
                              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">How Sallty Works in 3 Steps</h2>
                         </div>

                         <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
                              {/* Step 1 */}
                              <div className="glass-card p-7 rounded-3xl flex flex-col gap-3.5 bg-base-100/90 border border-base-content/10 hover:border-primary/30 transition-all">
                                   <div className="w-10 h-10 rounded-xl bg-primary text-primary-content font-black text-lg flex items-center justify-center shadow-md shadow-primary/20">
                                        1
                                   </div>
                                   <h3 className="text-lg font-bold">Connect Wallet</h3>
                                   <p className="text-sm text-base-content/70 leading-relaxed">
                                        Sign in with your Nostr key (NIP-07 extension or NIP-46 Bunker) and connect your NWC token, LNbits URL, or Blink API key.
                                   </p>
                              </div>

                              {/* Step 2 */}
                              <div className="glass-card p-7 rounded-3xl flex flex-col gap-3.5 bg-base-100/90 border border-base-content/10 hover:border-amber-500/30 transition-all">
                                   <div className="w-10 h-10 rounded-xl bg-amber-500 text-white font-black text-lg flex items-center justify-center shadow-md shadow-amber-500/20">
                                        2
                                   </div>
                                   <h3 className="text-lg font-bold">Configure Payouts</h3>
                                   <p className="text-sm text-base-content/70 leading-relaxed">
                                        Enter recipient Lightning Addresses or import a CSV list. Choose schedule frequency (Daily/Weekly/Monthly or Cron) and currency (Fiat or Sats).
                                   </p>
                              </div>

                              {/* Step 3 */}
                              <div className="glass-card p-7 rounded-3xl flex flex-col gap-3.5 bg-base-100/90 border border-base-content/10 hover:border-accent/30 transition-all">
                                   <div className="w-10 h-10 rounded-xl bg-accent text-accent-content font-black text-lg flex items-center justify-center shadow-md shadow-accent/20">
                                        3
                                   </div>
                                   <h3 className="text-lg font-bold">Autopilot & Alerts</h3>
                                   <p className="text-sm text-base-content/70 leading-relaxed">
                                        Sallty runs in the background with zero maintenance. Get instant Telegram alerts and shareable cryptographic receipt links for every execution.
                                   </p>
                              </div>
                         </div>
                    </div>
               </section>

               {/* FAQ Section */}
               <section id="faq" className="py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto w-full relative z-10">
                    <div className="text-center mb-12">
                         <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-3">
                              <span>Got Questions?</span>
                         </div>
                         <h2 className="text-3xl sm:text-4xl font-extrabold">Frequently Asked Questions</h2>
                    </div>

                    <div className="space-y-3">
                         {faqs.map((faq, idx) => (
                              <div
                                   key={idx}
                                   className={`glass-card rounded-2xl border overflow-hidden transition-all duration-200 ${ openFaqIndex === idx ? "border-primary/30 shadow-md shadow-primary/5" : "border-base-content/10 hover:border-base-content/20"
                                        }`}
                              >
                                   <button
                                        onClick={() => toggleFaq(idx)}
                                        className="w-full p-5 sm:p-6 text-left font-bold text-base sm:text-lg flex items-center justify-between gap-4 hover:text-primary transition-colors"
                                   >
                                        <span>{faq.q}</span>
                                        {openFaqIndex === idx ? (
                                             <ChevronUp size={18} className="text-primary shrink-0 transition-transform duration-200" />
                                        ) : (
                                             <ChevronDown size={18} className="opacity-50 shrink-0 transition-transform duration-200" />
                                        )}
                                   </button>
                                   {openFaqIndex === idx && (
                                        <div className="px-5 sm:px-6 pb-5 sm:pb-6 text-sm text-base-content/70 leading-relaxed border-t border-base-content/5 pt-3">
                                             {faq.a}
                                        </div>
                                   )}
                              </div>
                         ))}
                    </div>
               </section>

               {/* Call to Action Banner */}
               <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full relative z-10 mb-12">
                    <div className="relative rounded-3xl bg-gradient-to-r from-primary via-amber-500 to-amber-600 p-8 sm:p-14 text-primary-content overflow-hidden shadow-2xl">
                         {/* Ambient background blur elements */}
                         <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                         <div className="absolute -left-16 -top-16 w-48 h-48 bg-white/5 rounded-full blur-3xl pointer-events-none" />

                         <div className="relative z-10 max-w-3xl flex flex-col gap-5">
                              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black leading-tight">
                                   Ready to Automate Your Lightning Payouts?
                              </h2>
                              <p className="text-base sm:text-lg opacity-90 leading-relaxed">
                                   Join creators, businesses, and Bitcoin projects automating recurring payments without surrendering custody of funds.
                              </p>
                              <div className="flex flex-col sm:flex-row gap-4 pt-2">
                                   {session ? (
                                        <Link href="/dashboard">
                                             <button className="btn btn-lg bg-base-100 text-base-content hover:bg-base-200 border-0 px-8 rounded-2xl gap-2 font-bold shadow-xl hover:scale-[1.02] transition-all">
                                                  <span>Go to Dashboard</span>
                                                  <ArrowRight size={18} />
                                             </button>
                                        </Link>
                                   ) : (
                                        <Link href="/login">
                                             <button className="btn btn-lg bg-base-100 text-base-content hover:bg-base-200 border-0 px-8 rounded-2xl gap-2 font-bold shadow-xl hover:scale-[1.02] transition-all">
                                                  <Zap size={20} className="fill-current text-primary" />
                                                  <span>Login with Nostr</span>
                                             </button>
                                        </Link>
                                   )}
                              </div>
                         </div>
                    </div>
               </section>

               {/* Footer */}
               <footer className="border-t border-base-content/10 bg-base-200/60 py-10 relative z-10 mt-auto">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
                         <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-primary to-amber-400 text-primary-content flex items-center justify-center font-bold shadow-sm">
                                   <Zap size={16} className="fill-current" />
                              </div>
                              <span className="font-bold text-lg">Sallty</span>
                              <span className="text-xs text-base-content/40">© 2026 Non-custodial Bitcoin Lightning Automation.</span>
                         </div>

                         <div className="flex items-center gap-5 text-xs text-base-content/60">
                              <a href="#features" className="hover:text-primary transition-colors">Features</a>
                              <span className="text-base-content/20">·</span>
                              <a href="#how-it-works" className="hover:text-primary transition-colors">How It Works</a>
                              <span className="text-base-content/20">·</span>
                              <a href="#faq" className="hover:text-primary transition-colors">FAQ</a>
                              <span className="text-base-content/20">·</span>
                              <Link href="/login" className="hover:text-primary transition-colors font-semibold">Sign In</Link>
                         </div>
                    </div>
               </footer>
          </div>
     );
}

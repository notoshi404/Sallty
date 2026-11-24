"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "react-hot-toast";
import clsx from "clsx";
import { ThemeToggle } from "./ThemeToggle";
import { Zap, Plus, Mail, Settings, LogOut, LayoutDashboard, Menu, X, ShieldCheck } from "lucide-react";
import { webln } from "@getalby/sdk";
import type { User } from "@prisma/client";

interface NavbarProps {
     pubkey?: string;
     user?: Pick<User, "avatarUrl" | "displayName" | "nip05" | "role"> | null;
}

interface WalletItem {
     id: string;
     provider: "NWC" | "LNBITS" | "BLINK";
     isDefault: boolean;
}

export function Navbar({ pubkey, user }: NavbarProps) {
     const router = useRouter();
     const pathname = usePathname();
     const [profileEmail, setProfileEmail] = useState<string | null>(null);
     const [hasWallet, setHasWallet] = useState(false);
     const [walletBalance, setWalletBalance] = useState<number | null>(null);
     const [balanceLoading, setBalanceLoading] = useState(false);
     const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

     useEffect(() => {
          let cancelled = false;

          fetch("/api/user")
               .then((res) => res.ok ? res.json() : null)
               .then((data) => {
                    if (data && !cancelled) {
                         setProfileEmail(data.email || null);
                    }
               })
               .catch((err) => console.error("Failed to fetch user profile:", err));

          const fetchDefaultWalletBalance = async () => {
               try {
                    const walletsResponse = await fetch("/api/wallets");
                    if (!walletsResponse.ok) {
                         throw new Error("Failed to fetch wallets");
                    }

                    const wallets: WalletItem[] = await walletsResponse.json();
                    const defaultWallet = wallets.find((wallet) => wallet.isDefault) || wallets[0];

                    if (cancelled) return;
                    setHasWallet(!!defaultWallet);
                    setWalletBalance(null);

                    if (!defaultWallet) return;

                    setBalanceLoading(true);
                    const response = await fetch(`/api/wallets/${defaultWallet.id}/test`);
                    if (!response.ok) {
                         throw new Error("Failed to fetch default wallet balance");
                    }

                    const result = await response.json();
                    if (!result.ok) return;

                    let balance: number | null = null;
                    if (result.provider === "NWC" && result.nwcUrl) {
                         const provider = new webln.NostrWebLNProvider({
                              nostrWalletConnectUrl: result.nwcUrl,
                         });
                         try {
                              await provider.enable();
                              const info = await provider.getBalance();
                              balance = info.balance;
                         } finally {
                              provider.close();
                         }
                    } else if (typeof result.balanceSats === "number") {
                         balance = result.balanceSats;
                    }

                    if (!cancelled) setWalletBalance(balance);
               } catch (err) {
                    console.error("Failed to fetch default wallet balance:", err);
               } finally {
                    if (!cancelled) setBalanceLoading(false);
               }
          };

          void fetchDefaultWalletBalance();
          return () => {
               cancelled = true;
          };
     }, []);

     useEffect(() => {
          setMobileMenuOpen(false);
     }, [pathname]);

     const truncatedPubkey = pubkey
          ? `${ pubkey.slice(0, 8) }...${ pubkey.slice(-4) }`
          : null;

     const handleLogout = async () => {
          try {
               const res = await fetch("/api/auth/logout", { method: "POST" });
               if (!res.ok) {
                    const errorText = await res.text();
                    toast.error(errorText || "Logout failed");
                    return;
               }
               toast.success("Logged out");
               router.push("/");
               router.refresh();
          } catch (error) {
               console.error("Logout request failed:", error);
               toast.error("Logout failed. Please try again.");
          }
     };

     const navLinks = [
          { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
          { href: "/create", label: "New Payment", icon: <Plus size={16} /> },
          ...(user?.role === "ADMIN"
               ? [{ href: "/admin", label: "Operations", icon: <ShieldCheck size={16} /> }]
               : [])
     ];

     return (
          <nav className="navbar relative bg-base-100/80 backdrop-blur-md border-b border-base-content/5 sticky top-0 z-50 h-16">
               <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    {/* Left: Brand Logo & Mobile Toggle */}
                    <div className="flex items-center gap-3">
                         {/* Mobile Hamburger Toggle */}
                         <button
                              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                              className="sm:hidden btn btn-ghost btn-circle btn-sm"
                              aria-label="Toggle Navigation Menu"
                              aria-expanded={mobileMenuOpen}
                              aria-controls="mobile-navigation"
                         >
                              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                         </button>

                         <Link href="/dashboard" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                   <Zap size={18} />
                              </div>
                              <span className="text-lg font-bold tracking-tight">
                                   Sallty
                              </span>
                         </Link>
                    </div>

                    {/* Right: Desktop Links, Theme Toggle, Profile */}
                    <div className="flex items-center gap-2">
                         {/* Desktop Menu */}
                         <div className="hidden sm:flex items-center gap-1 mr-2">
                              {navLinks.map((link) => (
                                   <Link key={link.href} href={link.href}>
                                        <div
                                             className={clsx(
                                                  "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2",
                                                  pathname === link.href
                                                       ? "bg-primary/10 text-primary"
                                                       : "hover:bg-base-200/50 text-base-content/70 hover:text-base-content"
                                             )}
                                        >
                                             {link.icon && <span>{link.icon}</span>}
                                             {link.label}
                                        </div>
                                   </Link>
                              ))}
                         </div>

                         {/* Theme Toggle */}
                         <ThemeToggle />

                         {/* Profile Dropdown */}
                         <div className="dropdown dropdown-end ml-2">
                              <label tabIndex={0} className="btn btn-ghost btn-circle avatar placeholder border border-base-content/10">
                                   {user?.avatarUrl ? (
                                        <div className="w-10 rounded-full">
                                             <img src={user.avatarUrl} alt={user.displayName || "User"} />
                                        </div>
                                   ) : (
                                        <div className="bg-neutral-focus text-neutral-content rounded-full w-10">
                                             <span>{user?.displayName?.[0]?.toUpperCase() || "U"}</span>
                                        </div>
                                   )}
                              </label>
                              <ul tabIndex={0} className="dropdown-content mt-3 z-[1] shadow-2xl bg-base-100 rounded-2xl w-72 border border-base-content/5 overflow-hidden">
                                   {/* Profile Header */}
                                   <li className="px-4 pt-4 pb-3 list-none">
                                        <div className="flex items-center gap-3">
                                             {user?.avatarUrl ? (
                                                  <img src={user.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover border border-base-content/10" />
                                             ) : (
                                                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center text-primary font-bold">
                                                       {user?.displayName?.[0]?.toUpperCase() || "U"}
                                                  </div>
                                             )}
                                             <div className="flex flex-col min-w-0">
                                                  <span className="font-bold text-sm text-base-content truncate">{user?.displayName || "Nostr User"}</span>
                                                  {truncatedPubkey && <span className="text-[10px] font-mono opacity-40 truncate">{user?.nip05 || truncatedPubkey}</span>}
                                             </div>
                                        </div>
                                   </li>

                                   {/* Wallet Mini Card */}
                                   <li className="px-4 pb-3 list-none">
                                        <div className={clsx(
                                             "rounded-xl p-3 relative overflow-hidden",
                                             hasWallet
                                                  ? "bg-gradient-to-br from-primary/15 via-primary/5 to-transparent border border-primary/10"
                                                  : "bg-base-200/50 border border-base-content/5"
                                        )}>
                                             <div className="flex items-center justify-between mb-1">
                                                  <div className="flex items-center gap-1.5">
                                                       <Zap size={14} className="text-primary" />
                                                       <span className="text-[10px] uppercase tracking-wider font-semibold opacity-50">Wallet</span>
                                                  </div>
                                                  <span className={clsx(
                                                       "text-[9px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded-full",
                                                       hasWallet ? "bg-success/20 text-success" : "bg-base-content/10 text-base-content/40"
                                                  )}>
                                                       {hasWallet ? "Active" : "None"}
                                                  </span>
                                             </div>
                                             {hasWallet && (
                                                  <div className="text-xl font-bold font-mono text-primary tracking-tight">
                                                       {balanceLoading ? (
                                                            <span className="loading loading-dots loading-sm text-primary"></span>
                                                       ) : walletBalance != null ? (
                                                            <>{walletBalance.toLocaleString()} <span className="text-xs font-normal opacity-50">sats</span></>
                                                       ) : (
                                                            <span className="text-sm opacity-40">—</span>
                                                       )}
                                                  </div>
                                             )}
                                        </div>
                                   </li>

                                   {/* Email Row */}
                                   <li className="px-4 pb-3 list-none">
                                        <div className="flex items-center gap-2 text-xs">
                                             <Mail size={12} className="text-base-content/40" />
                                             <span className={clsx("truncate", profileEmail ? "opacity-70" : "opacity-40 italic")}>
                                                  {profileEmail || "No email set"}
                                             </span>
                                        </div>
                                   </li>

                                   {/* Actions */}
                                   <li className="list-none border-t border-base-content/5">
                                        <div className="p-1.5">
                                             <Link href="/settings" className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm hover:bg-base-200/60 transition-colors">
                                                  <Settings size={16} />
                                                  <span>Settings</span>
                                             </Link>
                                             <button onClick={handleLogout} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-error hover:bg-error/10 transition-colors w-full text-left">
                                                  <LogOut size={16} />
                                                  <span>Logout</span>
                                             </button>
                                        </div>
                                   </li>
                              </ul>
                         </div>
                    </div>
               </div>

               {/* Mobile Hamburger Dropdown Menu Drawer */}
               {mobileMenuOpen && (
                    <div
                         id="mobile-navigation"
                         className="absolute left-0 right-0 top-full sm:hidden border-b border-base-content/10 bg-base-100/95 backdrop-blur-xl px-4 py-3 space-y-1 shadow-lg"
                    >
                         {navLinks.map((link) => (
                              <Link
                                   key={link.href}
                                   href={link.href}
                                   onClick={() => setMobileMenuOpen(false)}
                                   className={clsx(
                                        "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors",
                                        pathname === link.href
                                             ? "bg-primary/10 text-primary"
                                             : "hover:bg-base-200/60 text-base-content/70"
                                   )}
                              >
                                   {link.icon}
                                   <span>{link.label}</span>
                              </Link>
                         ))}
                         <Link
                              href="/settings"
                              onClick={() => setMobileMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-base-200/60 text-base-content/70"
                         >
                              <Settings size={16} />
                              <span>Settings</span>
                         </Link>
                    </div>
               )}
          </nav>
     );
}

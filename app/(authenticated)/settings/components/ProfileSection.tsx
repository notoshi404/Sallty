"use client";

import { useState, useEffect } from "react";
import { nip19, SimplePool } from "nostr-tools";
import { toast } from "react-hot-toast";
import { User, Copy, Check, ShieldCheck, Key, Lock, Clock, ExternalLink, AtSign, Zap, FileText } from "lucide-react";
import { Card, Badge } from "@/components/ui";

const RELAYS = [
     "wss://purplepag.es",
     "wss://relay.damus.io",
     "wss://nos.lol",
     "wss://relay.nostr.band",
];

interface ProfileSectionProps {
     pubkey?: string;
     createdAt?: string;
     email?: string;
}

interface NostrProfileMetadata {
     name?: string;
     display_name?: string;
     picture?: string;
     banner?: string;
     nip05?: string;
     lud16?: string;
     about?: string;
}

export function ProfileSection({ pubkey, createdAt, email }: ProfileSectionProps) {
     const [copiedField, setCopiedField] = useState<"npub" | "hex" | "nip05" | "lud16" | null>(null);
     const [metadata, setMetadata] = useState<NostrProfileMetadata | null>(null);
     const [isLoadingMetadata, setIsLoadingMetadata] = useState(false);

     useEffect(() => {
          if (pubkey) {
               fetchNostrMetadata(pubkey);
          }
     }, [pubkey]);

     const fetchNostrMetadata = async (hexKey: string) => {
          setIsLoadingMetadata(true);
          let foundFromRelay = false;

          // 1. Fetch directly from Nostr Relays via WebSocket (SimplePool)
          try {
               const pool = new SimplePool();
               const event = await pool.get(RELAYS, {
                    kinds: [0],
                    authors: [hexKey],
               });

               if (event?.content) {
                    try {
                         const parsed = JSON.parse(event.content);
                         setMetadata(parsed);
                         foundFromRelay = true;
                    } catch (e) {
                         console.error("Failed to parse kind 0 content", e);
                    }
               }
               pool.close(RELAYS);
          } catch (relayError) {
               console.warn("Direct relay fetch failed, falling back to REST API", relayError);
          }

          // 2. Fallback to REST API if WebSocket relays did not return event
          if (!foundFromRelay) {
               try {
                    const res = await fetch(`https://api.nostr.band/v1/profile/${hexKey}`);
                    if (res.ok) {
                         const data = await res.json();
                         const profileEvent = data?.profiles?.[0]?.profile;
                         if (profileEvent?.content) {
                              const parsed = JSON.parse(profileEvent.content);
                              setMetadata(parsed);
                         }
                    }
               } catch (error) {
                    console.error("Failed to fetch Nostr metadata fallback", error);
               }
          }

          setIsLoadingMetadata(false);
     };

     let npub = "";
     if (pubkey) {
          try {
               npub = nip19.npubEncode(pubkey);
          } catch {
               npub = pubkey;
          }
     }

     const handleCopy = (text: string, field: "npub" | "hex" | "nip05" | "lud16") => {
          navigator.clipboard.writeText(text);
          setCopiedField(field);
          toast.success(`Copied to clipboard!`);
          setTimeout(() => setCopiedField(null), 2000);
     };

     const formattedDate = createdAt
          ? new Date(createdAt).toLocaleDateString("en-US", {
                 year: "numeric",
                 month: "short",
                 day: "numeric",
            })
          : "N/A";

     const displayName = metadata?.display_name || metadata?.name || "Nostr User";
     const avatarUrl = metadata?.picture || (pubkey ? `https://api.dicebear.com/7.x/identicon/svg?seed=${pubkey}` : null);
     const bannerUrl = metadata?.banner || null;

     return (
          <div className="space-y-6">
               {/* Identity Card */}
               <Card glass className="p-0 overflow-hidden space-y-0 relative">
                    {/* Banner Image Background */}
                    <div className="h-32 w-full bg-gradient-to-r from-purple-900/40 via-primary/30 to-amber-900/40 relative overflow-hidden">
                         {bannerUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                   src={bannerUrl}
                                   alt="Nostr Banner"
                                   className="w-full h-full object-cover opacity-60"
                                   onError={(e) => (e.currentTarget.style.display = "none")}
                              />
                         )}
                         <div className="absolute inset-0 bg-gradient-to-t from-base-100 via-transparent to-transparent" />
                    </div>

                    <div className="p-8 pt-0 space-y-6 relative z-10 -mt-12">
                         {/* Avatar Header & Bio Info */}
                         <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6">
                              <div className="flex items-end gap-4">
                                   <div className="relative">
                                        <div className="w-24 h-24 rounded-3xl bg-base-100 p-1.5 shadow-2xl border-2 border-primary/40 flex items-center justify-center overflow-hidden">
                                             {avatarUrl ? (
                                                  // eslint-disable-next-line @next/next/no-img-element
                                                  <img
                                                       src={avatarUrl}
                                                       alt={displayName}
                                                       className="w-full h-full object-cover rounded-2xl"
                                                       onError={(e) => {
                                                            e.currentTarget.src = `https://api.dicebear.com/7.x/identicon/svg?seed=${pubkey}`;
                                                       }}
                                                  />
                                             ) : (
                                                  <User size={40} className="text-primary" />
                                             )}
                                        </div>
                                        <span className="absolute bottom-1 right-1 w-6 h-6 bg-success rounded-full border-2 border-base-100 flex items-center justify-center" title="Active Session">
                                             <Check size={12} className="text-white" />
                                        </span>
                                   </div>

                                   <div className="pb-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                             <h2 className="font-extrabold text-2xl text-base-content">{displayName}</h2>
                                             <Badge variant="primary" size="sm" icon={<ShieldCheck size={11} />}>
                                                  Nostr Key
                                             </Badge>
                                        </div>

                                        {metadata?.nip05 && (
                                             <p className="text-xs font-semibold text-primary flex items-center gap-1 mt-0.5">
                                                  <AtSign size={12} />
                                                  <span>{metadata.nip05}</span>
                                             </p>
                                        )}
                                   </div>
                              </div>

                              {pubkey && (
                                   <a
                                        href={`https://njump.me/${npub}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-sm btn-outline gap-1.5 text-primary hover:bg-primary hover:text-white"
                                   >
                                        <span>View on njump</span>
                                        <ExternalLink size={14} />
                                   </a>
                              )}
                         </div>

                         {/* Bio / About section */}
                         {metadata?.about && (
                              <div className="p-4 bg-base-200/40 rounded-2xl border border-base-content/10 text-xs text-base-content/80 flex items-start gap-2.5">
                                   <FileText size={16} className="text-primary mt-0.5 shrink-0" />
                                   <p className="leading-relaxed whitespace-pre-wrap">{metadata.about}</p>
                              </div>
                         )}

                         {/* Additional Nostr Profile Info (NIP-05 & Lightning Address) */}
                         {(metadata?.nip05 || metadata?.lud16) && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                   {metadata.nip05 && (
                                        <div className="p-3 bg-base-200/50 rounded-xl border border-base-content/10 flex justify-between items-center text-xs">
                                             <div className="flex items-center gap-2 truncate">
                                                  <AtSign size={14} className="text-primary shrink-0" />
                                                  <span className="truncate font-semibold">{metadata.nip05}</span>
                                             </div>
                                             <button
                                                  onClick={() => handleCopy(metadata.nip05!, "nip05")}
                                                  className="btn btn-ghost btn-xs text-primary"
                                             >
                                                  {copiedField === "nip05" ? <Check size={12} /> : <Copy size={12} />}
                                             </button>
                                        </div>
                                   )}

                                   {metadata.lud16 && (
                                        <div className="p-3 bg-base-200/50 rounded-xl border border-base-content/10 flex justify-between items-center text-xs">
                                             <div className="flex items-center gap-2 truncate">
                                                  <Zap size={14} className="text-warning shrink-0" />
                                                  <span className="truncate font-semibold">{metadata.lud16}</span>
                                             </div>
                                             <button
                                                  onClick={() => handleCopy(metadata.lud16!, "lud16")}
                                                  className="btn btn-ghost btn-xs text-warning"
                                             >
                                                  {copiedField === "lud16" ? <Check size={12} /> : <Copy size={12} />}
                                             </button>
                                        </div>
                                   )}
                              </div>
                         )}

                         {/* Key Details Grid */}
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                              {/* npub Address */}
                              <div className="p-4 bg-base-200/50 rounded-2xl border border-base-content/10 space-y-2">
                                   <div className="flex justify-between items-center text-xs font-semibold text-base-content/70">
                                        <span className="flex items-center gap-1.5">
                                             <Key size={14} className="text-primary" />
                                             <span>Nostr Public Key (npub)</span>
                                        </span>
                                        {npub && (
                                             <button
                                                  onClick={() => handleCopy(npub, "npub")}
                                                  className="btn btn-ghost btn-xs gap-1 text-primary"
                                             >
                                                  {copiedField === "npub" ? <Check size={12} /> : <Copy size={12} />}
                                                  <span>{copiedField === "npub" ? "Copied" : "Copy"}</span>
                                             </button>
                                        )}
                                   </div>
                                   <p className="font-mono text-xs break-all bg-base-300/40 p-2.5 rounded-xl border border-base-content/5 text-base-content/80">
                                        {npub || "Loading public key..."}
                                   </p>
                              </div>

                              {/* Hex Pubkey */}
                              <div className="p-4 bg-base-200/50 rounded-2xl border border-base-content/10 space-y-2">
                                   <div className="flex justify-between items-center text-xs font-semibold text-base-content/70">
                                        <span className="flex items-center gap-1.5">
                                             <Lock size={14} className="text-secondary" />
                                             <span>Hex Public Key</span>
                                        </span>
                                        {pubkey && (
                                             <button
                                                  onClick={() => handleCopy(pubkey, "hex")}
                                                  className="btn btn-ghost btn-xs gap-1 text-secondary"
                                             >
                                                  {copiedField === "hex" ? <Check size={12} /> : <Copy size={12} />}
                                                  <span>{copiedField === "hex" ? "Copied" : "Copy"}</span>
                                             </button>
                                        )}
                                   </div>
                                   <p className="font-mono text-xs break-all bg-base-300/40 p-2.5 rounded-xl border border-base-content/5 text-base-content/80">
                                        {pubkey || "Loading hex..."}
                                   </p>
                              </div>
                         </div>

                         {/* Account Metadata Row */}
                         <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-base-content/10 text-xs text-base-content/60">
                              <div className="flex items-center gap-2">
                                   <Clock size={14} />
                                   <span>Member Since: <strong className="text-base-content">{formattedDate}</strong></span>
                              </div>
                              {email && (
                                   <div className="flex items-center gap-2">
                                        <span>Associated Email: <strong className="text-base-content">{email}</strong></span>
                                   </div>
                              )}
                         </div>
                    </div>
               </Card>
          </div>
     );
}

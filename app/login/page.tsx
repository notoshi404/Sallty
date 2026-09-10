"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { parseBunkerInput, createNostrConnectURI } from "nostr-tools/nip46";
import { getPublicKey } from "nostr-tools/pure";
import { LegacyBunkerSigner, BunkerPointer } from "@/lib/nip46Legacy";
import { Puzzle, MonitorSmartphone, QrCode, Link2, Copy, X, RotateCcw, Loader2, ArrowRight } from "lucide-react";

type UnsignedAuthEvent = {
  kind: 27235;
  created_at: number;
  tags: string[][];
  content: string;
  pubkey?: string;
};

interface NostrProfile {
  name?: string;
  display_name?: string;
  picture?: string;
  nip05?: string;
}

async function fetchNostrProfile(pubkey: string): Promise<NostrProfile> {
  try {
    const res = await fetch(`https://api.nostr.band/v0/profiles/${ pubkey }`);
    if (res.ok) {
      const data = await res.json();
      const profile = data?.profiles?.[0]?.profile;
      if (profile) {
        return {
          name: profile.name,
          display_name: profile.display_name || profile.displayName,
          picture: profile.picture,
          nip05: profile.nip05,
        };
      }
    }
  } catch (error) {
    console.warn("Failed to fetch Nostr profile, continuing without it:", error);
  }
  return {};
}

export default function LoginPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [loginMethod, setLoginMethod] = useState<"extension" | "connect">("extension");
  const [connectMethod, setConnectMethod] = useState<"address" | "qr">("address");
  const [bunkerInput, setBunkerInput] = useState("");
  const [loadingText, setLoadingText] = useState("");
  const [connectionUri, setConnectionUri] = useState("");
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  // Cleanup active connections on unmount
  useEffect(() => {
    return () => {
      if (abortController) {
        abortController.abort();
      }
    };
  }, [abortController]);

  const getChallenge = async (): Promise<string> => {
    const challengeRes = await fetch("/api/auth/challenge", {
      method: "GET",
      credentials: "include",
    });

    if (!challengeRes.ok) {
      const errorText = await challengeRes.text();
      throw new Error(errorText || "Failed to get challenge");
    }

    const data = (await challengeRes.json()) as { challenge: string };
    return data.challenge;
  };

  const loginWithExtension = async () => {
    setIsLoading(true);
    try {
      const nostr = (window as any).nostr;
      if (!nostr) throw new Error("No Nostr extension found");

      if (typeof nostr.enable === "function") {
        await nostr.enable();
      }
      if (typeof nostr.signEvent !== "function") {
        throw new Error("Nostr extension does not support NIP-07");
      }

      let pubkey: string | null = null;
      if (typeof nostr.getPublicKey === "function") {
        pubkey = await nostr.getPublicKey();
      }

      const challenge = await getChallenge();
      const loginUrl = new URL("/api/auth/login", window.location.origin).toString();

      const event: UnsignedAuthEvent = {
        kind: 27235,
        created_at: Math.floor(Date.now() / 1000),
        tags: [
          ["challenge", challenge],
          ["u", loginUrl],
          ["method", "POST"],
        ],
        content: "Login",
        ...(pubkey ? { pubkey } : {}),
      };

      const signedEvent = await nostr.signEvent(event);
      const effectivePubkey = signedEvent?.pubkey || pubkey;
      if (!effectivePubkey) {
        throw new Error("Could not determine pubkey from extension");
      }

      const nostrProfile = await fetchNostrProfile(effectivePubkey);

      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          pubkey: effectivePubkey,
          signedEvent,
          challenge,
          profile: {
            displayName: nostrProfile.display_name || nostrProfile.name || undefined,
            avatarUrl: nostrProfile.picture || undefined,
            nip05: nostrProfile.nip05 || undefined,
          },
        }),
      });

      if (!loginRes.ok) {
        const errorText = await loginRes.text();
        throw new Error(errorText || "Login failed");
      }

      toast.success("Logged in successfully!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      console.error("NIP-07 login error:", error);
      toast.error(error?.message || "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithConnect = async () => {
    if (!bunkerInput.trim()) return;
    setIsLoading(true);
    setLoadingText("Resolving address...");
    let signer: LegacyBunkerSigner | null = null;
    try {
      // nostrconnect:// is a QR-flow URI — not valid here
      if (bunkerInput.trim().startsWith("nostrconnect://")) {
        throw new Error("This is a QR code URI. Please use the \"Scan QR Code\" tab instead, or enter a bunker:// URI or Nostr address (user@domain.com).");
      }

      const bp = await parseBunkerInput(bunkerInput.trim());
      if (!bp) {
        throw new Error("Invalid input. Please enter a Nostr address (user@domain.com) or a bunker:// URI.");
      }

      setLoadingText("Connecting to relays...");
      const clientSecretKey = window.crypto.getRandomValues(new Uint8Array(32));

      signer = LegacyBunkerSigner.fromBunker(clientSecretKey, bp as BunkerPointer, {
        onauth: (url) => {
          setLoadingText("Waiting for authorization...");
          window.open(url, "_blank", "width=600,height=800");
          toast.success("Please authorize this connection in the opened window/tab.");
        },
      });

      await signer.connect();

      setLoadingText("Retrieving public key...");
      const pubkey = await signer.getPublicKey();
      if (!pubkey) {
        throw new Error("Failed to retrieve public key from signer");
      }

      setLoadingText("Fetching challenge...");
      const challenge = await getChallenge();
      const loginUrl = new URL("/api/auth/login", window.location.origin).toString();

      const event: UnsignedAuthEvent = {
        kind: 27235,
        created_at: Math.floor(Date.now() / 1000),
        tags: [
          ["challenge", challenge],
          ["u", loginUrl],
          ["method", "POST"],
        ],
        content: "Login",
      };

      setLoadingText("Signing event...");
      const signedEvent = await signer.signEvent(event);

      setLoadingText("Logging in...");
      const nostrProfile = await fetchNostrProfile(pubkey);

      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          pubkey,
          signedEvent,
          challenge,
          profile: {
            displayName: nostrProfile.display_name || nostrProfile.name || undefined,
            avatarUrl: nostrProfile.picture || undefined,
            nip05: nostrProfile.nip05 || undefined,
          },
        }),
      });

      if (!loginRes.ok) {
        const errorText = await loginRes.text();
        throw new Error(errorText || "Login failed");
      }

      toast.success("Logged in successfully!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      console.error("Nostr Connect login error:", error);
      toast.error(error?.message || "Nostr Connect Login failed");
    } finally {
      if (signer) {
        try {
          await signer.close();
        } catch (closeError) {
          console.warn("Failed to close signer connection:", closeError);
        }
      }
      setIsLoading(false);
      setLoadingText("");
    }
  };

  const startQrLogin = async () => {
    if (abortController) {
      abortController.abort();
    }

    const controller = new AbortController();
    setAbortController(controller);
    setIsLoading(true);
    setLoadingText("Generating QR Code...");

    let signer: LegacyBunkerSigner | null = null;
    try {
      const clientSecretKey = window.crypto.getRandomValues(new Uint8Array(32));
      const clientPubkey = getPublicKey(clientSecretKey);

      const relays = [
        "wss://relay.primal.net",
        "wss://relay.bunker.primal.net",
        "wss://relay.damus.io",
        "wss://nos.lol",
        "wss://relay.nostr.band",
      ];
      const secret = Math.random().toString(36).substring(2, 10);

      const uri = createNostrConnectURI({
        clientPubkey,
        relays,
        secret,
        name: "Sallty",
        // Required by Amber and other strict NIP-46 signers
        perms: ["sign_event:27235", "get_public_key", "nip44_encrypt", "nip44_decrypt"],
      });

      setConnectionUri(uri);
      setLoadingText("Waiting for scanner to connect...");

      // fromURI waits for the remote signer to complete the NIP-46 handshake.
      // No need to call signer.connect() afterwards for the QR/nostrconnect flow.
      signer = await LegacyBunkerSigner.fromURI(
        clientSecretKey,
        uri,
        {
          onauth: (url) => {
            setLoadingText("Waiting for authorization...");
            window.open(url, "_blank", "width=600,height=800");
            toast.success("Please authorize this connection in the opened window/tab.");
          },
        },
        controller.signal
      );

      setLoadingText("Retrieving public key...");
      const pubkey = await signer.getPublicKey();
      if (!pubkey) {
        throw new Error("Failed to retrieve public key from signer");
      }

      setLoadingText("Fetching challenge...");
      const challenge = await getChallenge();
      const loginUrl = new URL("/api/auth/login", window.location.origin).toString();

      const event: UnsignedAuthEvent = {
        kind: 27235,
        created_at: Math.floor(Date.now() / 1000),
        tags: [
          ["challenge", challenge],
          ["u", loginUrl],
          ["method", "POST"],
        ],
        content: "Login",
      };

      setLoadingText("Signing event...");
      const signedEvent = await signer.signEvent(event);

      setLoadingText("Logging in...");
      const nostrProfile = await fetchNostrProfile(pubkey);

      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          pubkey,
          signedEvent,
          challenge,
          profile: {
            displayName: nostrProfile.display_name || nostrProfile.name || undefined,
            avatarUrl: nostrProfile.picture || undefined,
            nip05: nostrProfile.nip05 || undefined,
          },
        }),
      });

      if (!loginRes.ok) {
        const errorText = await loginRes.text();
        throw new Error(errorText || "Login failed");
      }

      toast.success("Logged in successfully!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      if (error?.name === "AbortError" || controller.signal.aborted) {
        console.log("Connect attempt aborted by user.");
        return;
      }
      console.error("QR Code login error:", error);
      toast.error(error?.message || "QR Code login failed");
      setIsLoading(false);
      setLoadingText("");
      setConnectionUri("");
    } finally {
      if (signer) {
        try {
          await signer.close();
        } catch (closeError) {
          console.warn("Failed to close signer connection:", closeError);
        }
      }
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setLoadingText("");
        setConnectionUri("");
      }
    }
  };

  const cancelQrLogin = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
    }
    setIsLoading(false);
    setLoadingText("");
    setConnectionUri("");
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      <div className="absolute top-1/3 -left-40 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/3 -right-40 w-96 h-96 bg-secondary/10 rounded-full blur-3xl" />

      <div className="relative z-10 glass-card p-8 max-w-sm w-full mx-4 fade-in">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-base-content">
            Log in to Sallty
          </h1>
          <p className="text-base-content/50 mt-1 text-sm">Connect with your Nostr identity</p>
        </div>

        {/* Remote Signer panel */}
        {loginMethod === "connect" ? (
          <div className="space-y-4">
            {/* Panel header */}
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm text-base-content">Remote signer</p>
                <p className="text-xs text-base-content/50 mt-0.5">
                  {connectMethod === "qr" ? "Scan QR or copy the URI" : "Enter your Nostr address or bunker URI"}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-xs btn-circle"
                onClick={() => {
                  cancelQrLogin();
                  setLoginMethod("extension");
                  setConnectMethod("address");
                }}
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>

            {/* Sub-method tabs */}
            <div className="flex gap-1.5 bg-base-300/30 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => { cancelQrLogin(); setConnectMethod("address"); }}
                disabled={isLoading}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-lg transition-all
                  ${connectMethod === "address"
                    ? "bg-base-100 text-base-content shadow-sm"
                    : "text-base-content/50 hover:text-base-content/80"
                  }`}
              >
                <Link2 size={12} />
                Address / URI
              </button>
              <button
                type="button"
                onClick={() => { setConnectMethod("qr"); startQrLogin(); }}
                disabled={isLoading && connectMethod !== "qr"}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-lg transition-all
                  ${connectMethod === "qr"
                    ? "bg-base-100 text-base-content shadow-sm"
                    : "text-base-content/50 hover:text-base-content/80"
                  }`}
              >
                <QrCode size={12} />
                Scan QR
              </button>
            </div>

            {/* Address/URI input */}
            {connectMethod === "address" ? (
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="user@domain.com or bunker://..."
                  className="input input-bordered w-full bg-base-300/20 text-sm h-11"
                  value={bunkerInput}
                  onChange={(e) => setBunkerInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loginWithConnect()}
                  disabled={isLoading}
                  autoFocus
                />
                <button
                  className="btn btn-primary w-full h-11 text-sm font-semibold"
                  onClick={loginWithConnect}
                  disabled={isLoading || !bunkerInput.trim()}
                >
                  {isLoading ? (
                    <><Loader2 size={15} className="animate-spin" /> {loadingText || "Connecting..."}</>
                  ) : (
                    <>Log in</>
                  )}
                </button>
              </div>
            ) : (
              /* QR view */
              <div className="space-y-3">
                {connectionUri ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="bg-white rounded-xl p-3 shadow-sm">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(connectionUri)}`}
                        alt="Nostr Connect QR Code"
                        className="w-48 h-48 rounded-md"
                      />
                    </div>
                    <p className="text-xs font-medium text-primary animate-pulse text-center">
                      {loadingText || "Waiting for signer..."}
                    </p>
                    {/* Copy URI */}
                    <div className="flex items-center gap-2 bg-base-300/30 rounded-lg px-3 py-2 w-full">
                      <span className="text-xs text-base-content/50 truncate flex-1 font-mono">
                        {connectionUri.slice(0, 32)}…
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs btn-circle flex-shrink-0"
                        onClick={() => navigator.clipboard.writeText(connectionUri).then(() => toast.success("URI copied"))}
                        aria-label="Copy URI"
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm btn-error w-full"
                      onClick={cancelQrLogin}
                    >
                      <X size={14} /> Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 py-10 border border-dashed border-base-content/15 rounded-xl bg-base-300/10">
                    <QrCode size={32} className="text-base-content/30" />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm gap-1.5"
                      onClick={startQrLogin}
                    >
                      <RotateCcw size={13} /> Generate QR
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Default: two login buttons */
          <div className="space-y-3">
            {/* Remote signer */}
            <button
              type="button"
              className="w-full flex items-center gap-3 px-4 h-12 rounded-xl bg-base-300/30 hover:bg-base-300/50 border border-base-content/10 hover:border-base-content/20 transition-all text-left group"
              onClick={() => setLoginMethod("connect")}
              disabled={isLoading}
            >
              <MonitorSmartphone size={18} className="text-base-content/60 flex-shrink-0" />
              <span className="text-sm font-medium text-base-content/80 group-hover:text-base-content flex-1">
                Remote signer
              </span>
              <ArrowRight size={14} className="text-base-content/30 group-hover:text-base-content/60 transition-colors" />
            </button>

            {/* Extension login */}
            <button
              type="button"
              className="w-full flex items-center gap-3 px-4 h-12 rounded-xl bg-base-300/30 hover:bg-base-300/50 border border-base-content/10 hover:border-base-content/20 transition-all text-left group"
              onClick={loginWithExtension}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 size={18} className="text-base-content/60 animate-spin flex-shrink-0" />
              ) : (
                <Puzzle size={18} className="text-base-content/60 flex-shrink-0" />
              )}
              <span className="text-sm font-medium text-base-content/80 group-hover:text-base-content flex-1">
                {isLoading ? "Connecting..." : "Log in using an extension"}
              </span>
              {!isLoading && (
                <ArrowRight size={14} className="text-base-content/30 group-hover:text-base-content/60 transition-colors" />
              )}
            </button>
          </div>
        )}

        {/* Footer hint */}
        <p className="text-center text-[11px] text-base-content/30 mt-6">
          NIP-07 · NIP-46 supported
        </p>
      </div>
    </div>
  );
}


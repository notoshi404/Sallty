import { encrypt as nip04Encrypt, decrypt as nip04Decrypt } from "nostr-tools/nip04";
import { encrypt as nip44Encrypt, decrypt as nip44Decrypt, getConversationKey } from "nostr-tools/nip44";
import { SimplePool } from "nostr-tools/pool";
import { finalizeEvent, verifyEvent, getPublicKey } from "nostr-tools/pure";

export type BunkerPointer = {
    relays: string[];
    pubkey: string;
    secret: null | string;
};

export interface LegacyBunkerSignerParams {
  onauth?: (url: string) => void;
}

export class LegacyBunkerSigner {
  private clientSecretKey: Uint8Array;
  private clientPubkey: string;
  private pool: SimplePool;
  private relays: string[];
  private bunkerPubkey: string = "";
  private secret: string = "";
  private subCloser: any = null;
  private listeners: Record<string, { resolve: (val: any) => void; reject: (err: any) => void }> = {};
  private serial = 0;
  private idPrefix = Math.random().toString(36).substring(7);
  private onauth?: (url: string) => void;
  public encryptionVersion: "nip04" | "nip44" = "nip44";

  constructor(clientSecretKey: Uint8Array, relays: string[], params: LegacyBunkerSignerParams = {}) {
    this.clientSecretKey = clientSecretKey;
    this.clientPubkey = getPublicKey(clientSecretKey);
    this.pool = new SimplePool();
    this.relays = relays;
    this.onauth = params.onauth;
  }

  static fromBunker(clientSecretKey: Uint8Array, bp: BunkerPointer, params: LegacyBunkerSignerParams = {}): LegacyBunkerSigner {
    if (bp.relays.length === 0) {
      throw new Error("no relays specified for this bunker");
    }
    const signer = new LegacyBunkerSigner(clientSecretKey, bp.relays, params);
    signer.bunkerPubkey = bp.pubkey;
    signer.secret = bp.secret || "";

    // Target-specific fallback for Primal when resolving NIP-05 address inputs
    const isPrimal = bp.relays.some(r => r.includes("primal.net"));
    signer.encryptionVersion = isPrimal ? "nip04" : "nip44";

    signer.setupSubscription();
    return signer;
  }

  static async fromURI(clientSecretKey: Uint8Array, connectionURI: string, params: LegacyBunkerSignerParams = {}, abortSignal?: AbortSignal): Promise<LegacyBunkerSigner> {
    const uri = new URL(connectionURI);
    const clientPubkey = getPublicKey(clientSecretKey);
    const relays = uri.searchParams.getAll("relay");
    const secret = uri.searchParams.get("secret") || "";

    const signer = new LegacyBunkerSigner(clientSecretKey, relays, params);
    signer.secret = secret;

    return new Promise((resolve, reject) => {
      let success = false;
      const sub = signer.pool.subscribe(
        relays,
        {
          kinds: [24133],
          "#p": [clientPubkey],
          limit: 0
        },
        {
          onevent: async (event) => {
            try {
              let decryptedContent = "";
              let version: "nip04" | "nip44" = "nip44";
              let response: any = null;

              // 1. Try NIP-44 first
              try {
                const tempConvKey = getConversationKey(clientSecretKey, event.pubkey);
                decryptedContent = nip44Decrypt(event.content, tempConvKey);
                response = JSON.parse(decryptedContent);
                version = "nip44";
              } catch (nip44Error) {
                // 2. Fallback to NIP-04
                try {
                  decryptedContent = nip04Decrypt(clientSecretKey, event.pubkey, event.content);
                  response = JSON.parse(decryptedContent);
                  version = "nip04";
                } catch (nip04Error) {
                  // Ignore event if both decryptions failed
                  return;
                }
              }

              if (!response) return;

              // Case A: RESPONSE format (Primal style) — { result: secret }
              if (response.result === secret) {
                sub.close();
                signer.bunkerPubkey = event.pubkey;
                signer.encryptionVersion = version;
                signer.setupSubscription();
                success = true;
                resolve(signer);
                return;
              }

              // Case B: REQUEST format (Amber/NIP-46 spec) — { method: "connect", params: [signerPubkey, secret] }
              if (
                response.method === "connect" &&
                Array.isArray(response.params) &&
                response.params[1] === secret
              ) {
                // Acknowledge the connect request
                sub.close();
                signer.bunkerPubkey = event.pubkey;
                signer.encryptionVersion = version;
                signer.setupSubscription();
                success = true;

                // Send back ack so the signer knows we accepted
                try {
                  const ackPayload = JSON.stringify({ id: response.id, result: "ack" });
                  let encryptedAck = "";
                  if (version === "nip44") {
                    const convKey = getConversationKey(clientSecretKey, event.pubkey);
                    encryptedAck = nip44Encrypt(ackPayload, convKey);
                  } else {
                    encryptedAck = await nip04Encrypt(clientSecretKey, event.pubkey, ackPayload);
                  }
                  const ackEvent = finalizeEvent(
                    {
                      kind: 24133,
                      tags: [["p", event.pubkey]],
                      content: encryptedAck,
                      created_at: Math.floor(Date.now() / 1000),
                    },
                    clientSecretKey
                  );
                  await Promise.any(signer.pool.publish(relays, ackEvent));
                } catch (ackErr) {
                  console.warn("Failed to send connect ack:", ackErr);
                }

                resolve(signer);
                return;
              }
            } catch (e) {
              console.warn("failed to process potential connection event", e);
            }
          },
          onclose: (reason) => {
            if (!success) reject(new Error(`subscription closed before connection was established: ${reason}`));
          },
          abort: abortSignal
        }
      );
    });
  }


  setupSubscription() {
    const clientPubkey = this.clientPubkey;
    this.subCloser = this.pool.subscribe(
      this.relays,
      {
        kinds: [24133],
        authors: [this.bunkerPubkey],
        "#p": [clientPubkey],
        limit: 0
      },
      {
        onevent: async (event) => {
          try {
            let decryptedContent = "";
            let parsedObj: any = null;

            // Try negotiated version first
            try {
              if (this.encryptionVersion === "nip44") {
                const convKey = getConversationKey(this.clientSecretKey, this.bunkerPubkey);
                decryptedContent = nip44Decrypt(event.content, convKey);
              } else {
                decryptedContent = nip04Decrypt(this.clientSecretKey, this.bunkerPubkey, event.content);
              }
              parsedObj = JSON.parse(decryptedContent);
            } catch (err) {
              // Fallback to the alternative version
              try {
                if (this.encryptionVersion === "nip44") {
                  decryptedContent = nip04Decrypt(this.clientSecretKey, this.bunkerPubkey, event.content);
                } else {
                  const convKey = getConversationKey(this.clientSecretKey, this.bunkerPubkey);
                  decryptedContent = nip44Decrypt(event.content, convKey);
                }
                parsedObj = JSON.parse(decryptedContent);
              } catch (err2) {
                console.warn("Failed to decrypt incoming bunker event with either NIP-44 or NIP-04:", err2);
                return;
              }
            }

            const { id, result, error } = parsedObj;

            if (result === "auth_url" && error) {
              if (this.onauth) {
                this.onauth(error);
              }
              return;
            }

            let handler = this.listeners[id];
            if (handler) {
              if (error) handler.reject(error);
              else if (result !== undefined) handler.resolve(result);
              delete this.listeners[id];
            }
          } catch (e) {
            console.warn("Failed to decrypt incoming bunker event:", e);
          }
        },
        onclose: () => {
          this.subCloser = null;
        }
      }
    );
  }

  async close() {
    if (this.subCloser) {
      this.subCloser.close();
    }
    this.pool.destroy();
  }

  async sendRequest(method: string, params: string[]): Promise<string> {
    return new Promise(async (resolve, reject) => {
      try {
        if (!this.subCloser) {
          this.setupSubscription();
        }
        this.serial++;
        const id = `${this.idPrefix}-${this.serial}`;
        const payloadStr = JSON.stringify({ id, method, params });

        let encryptedContent = "";
        if (this.encryptionVersion === "nip44") {
          const convKey = getConversationKey(this.clientSecretKey, this.bunkerPubkey);
          encryptedContent = nip44Encrypt(payloadStr, convKey);
        } else {
          encryptedContent = await nip04Encrypt(this.clientSecretKey, this.bunkerPubkey, payloadStr);
        }

        const eventTemplate = {
          kind: 24133,
          tags: [["p", this.bunkerPubkey]],
          content: encryptedContent,
          created_at: Math.floor(Date.now() / 1000)
        };

        const verifiedEvent = finalizeEvent(eventTemplate, this.clientSecretKey);
        this.listeners[id] = { resolve, reject };

        await Promise.any(this.pool.publish(this.relays, verifiedEvent));
      } catch (err) {
        reject(err);
      }
    });
  }

  async connect() {
    await this.sendRequest("connect", [this.bunkerPubkey, this.secret]);
  }

  async getPublicKey(): Promise<string> {
    return await this.sendRequest("get_public_key", []);
  }

  async signEvent(event: any): Promise<any> {
    let resp = await this.sendRequest("sign_event", [JSON.stringify(event)]);
    let signed = JSON.parse(resp);
    if (verifyEvent(signed)) {
      return signed;
    } else {
      throw new Error(`event returned from bunker is improperly signed: ${JSON.stringify(signed)}`);
    }
  }
}

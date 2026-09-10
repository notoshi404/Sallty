import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const NEW_IV_LENGTH = 12;
const LEGACY_IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;

const SECRET = process.env.DATA_ENCRYPTION_KEY || "fallback-dev-encryption-key-at-least-32-chars";

if (SECRET.length < 32) {
  throw new Error('DATA_ENCRYPTION_KEY must be at least 32 characters long');
}

// Derive the encryption key once using SHA-256 hash of the secret (extremely fast and runs once at startup)
const ENCRYPTION_KEY = crypto.createHash("sha256").update(SECRET).digest();

// Legacy key derivation function using PBKDF2 (only used as a fallback for old database entries)
function getLegacyKey(salt: Buffer): Buffer {
     return crypto.pbkdf2Sync(SECRET, salt, 100000, 32, "sha512");
}

export function encrypt(text: string): string {
     const iv = crypto.randomBytes(NEW_IV_LENGTH);
     const salt = crypto.randomBytes(SALT_LENGTH);

     const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);

     const encrypted = Buffer.concat([
          cipher.update(text, "utf8"),
          cipher.final(),
     ]);

     const tag = cipher.getAuthTag();

     return Buffer.concat([salt, iv, tag, encrypted]).toString("base64");
}

export function decrypt(ciphertext: string): string {
     const buffer = Buffer.from(ciphertext, "base64");

     // 1. Try modern decryption (12-byte IV, direct SHA-256 derived key)
     try {
          const salt = buffer.subarray(0, SALT_LENGTH);
          const iv = buffer.subarray(SALT_LENGTH, SALT_LENGTH + NEW_IV_LENGTH);
          const tag = buffer.subarray(SALT_LENGTH + NEW_IV_LENGTH, SALT_LENGTH + NEW_IV_LENGTH + TAG_LENGTH);
          const encrypted = buffer.subarray(SALT_LENGTH + NEW_IV_LENGTH + TAG_LENGTH);

          const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
          decipher.setAuthTag(tag);

          return decipher.update(encrypted) + decipher.final("utf8");
     } catch (modernError) {
          // 2. Fallback to legacy decryption (16-byte IV, PBKDF2 key derivation)
          try {
               const salt = buffer.subarray(0, SALT_LENGTH);
               const iv = buffer.subarray(SALT_LENGTH, SALT_LENGTH + LEGACY_IV_LENGTH);
               const tag = buffer.subarray(SALT_LENGTH + LEGACY_IV_LENGTH, SALT_LENGTH + LEGACY_IV_LENGTH + TAG_LENGTH);
               const encrypted = buffer.subarray(SALT_LENGTH + LEGACY_IV_LENGTH + TAG_LENGTH);

               const key = getLegacyKey(salt);

               const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
               decipher.setAuthTag(tag);

               return decipher.update(encrypted) + decipher.final("utf8");
          } catch (legacyError) {
               console.error("Decryption failed for both modern and legacy formats.");
               throw new Error("Decryption failed");
          }
     }
}

import {
     isValidCronExpression,
     convertUsdToSats,
     formatSats,
     parseSleepDuration,
} from "./utils";
import {
     isValidPositiveValue,
     isValidNostrWalletConnectUrl,
     isValidEmail,
} from "./validation";
import { payLightningInvoice } from "./wallet/adapter";

import { encrypt, decrypt } from "./encryption";
import { extractClientIp } from "./rateLimit";

function assert(condition: boolean, message: string) {
     if (!condition) {
          throw new Error(`❌ Assertion Failed: ${message}`);
     }
     console.log(`✅ Passed: ${message}`);
}

async function runTests() {
     console.log("🧪 Running Sallty Unit Test Suite...\n");

     // Test 1: Cron Expression Validation
     assert(isValidCronExpression("0 9 * * 1"), "Valid weekly cron expression");
     assert(isValidCronExpression("*/5 * * * *"), "Valid 5-min cron expression");
     assert(!isValidCronExpression("invalid-cron-string"), "Reject invalid cron expression");

     // Test 2: USD to Sats conversion ($10 @ $65k/BTC = 15,385 sats)
     assert(convertUsdToSats(10, 65000) === 15385, "Convert $10 USD to Sats at $65,000/BTC");
     assert(convertUsdToSats(1, 100000) === 1000, "Convert $1 USD to Sats at $100,000/BTC");
     assert(convertUsdToSats(0, 65000) === 0, "Zero USD converts to 0 Sats");

     // Test 3: Sats formatting
     assert(formatSats(1000000) === "1,000,000", "Format 1,000,000 sats with commas");

     // Test 4: Duration Parsing
     assert(parseSleepDuration("1d") === 86400000, "Parse '1d' to milliseconds");
     assert(parseSleepDuration("1h") === 3600000, "Parse '1h' to milliseconds");

     // Test 5: Positive Value Validation
     assert(isValidPositiveValue(100), "Positive number 100 is valid");
     assert(!isValidPositiveValue(-5), "Negative number -5 is invalid");

     // Test 6: NWC URL Validation
     assert(
          isValidNostrWalletConnectUrl(
               "nostrwalletconnect://pubkey?relay=wss://relay.getalby.com/v1&secret=12345"
          ),
          "Valid NWC URL"
     );
     assert(
          !isValidNostrWalletConnectUrl("http://example.com"),
          "Reject non-NWC URL"
     );

     // Test 7: Email Validation
     assert(isValidEmail("user@example.com"), "Valid email address");
     assert(!isValidEmail("invalid-email"), "Reject invalid email");

     // Test 8: Multi-Wallet Unified Adapter Credentials Check
     const emptyNwc = await payLightningInvoice(
          { type: "NWC", nwcUrl: null },
          "test@getalby.com",
          1000
     );
     assert(emptyNwc.status === "failed", "Unified Adapter rejects missing NWC URL");

     const emptyLNbits = await payLightningInvoice(
          { type: "LNBITS", lnbitsUrl: null, lnbitsApiKey: null },
          "test@getalby.com",
          1000
     );
     assert(emptyLNbits.status === "failed", "Unified Adapter rejects missing LNbits credentials");

     const emptyBlink = await payLightningInvoice(
          { type: "BLINK", blinkApiKey: null, blinkWalletId: null },
          "test@getalby.com",
          1000
     );
     assert(emptyBlink.status === "failed", "Unified Adapter rejects missing Blink credentials");

     // Test 9: AES-256-GCM Encryption / Decryption Roundtrip
     const secretText = "nostrwalletconnect://test-secret-url";
     const ciphertext = encrypt(secretText);
     assert(ciphertext !== secretText, "Encrypted output is ciphertext");
     assert(decrypt(ciphertext) === secretText, "Decrypted ciphertext matches original text");

     // Test 10: Client IP Extraction
     const mockCfHeaders = { get: (k: string) => (k === "cf-connecting-ip" ? "203.0.113.19" : null) };
     assert(extractClientIp(mockCfHeaders) === "203.0.113.19", "Extract IP from Cloudflare header");

     const mockXffHeaders = { get: (k: string) => (k === "x-forwarded-for" ? "198.51.100.42, 10.0.0.1" : null) };
     assert(extractClientIp(mockXffHeaders) === "198.51.100.42", "Extract first client IP from X-Forwarded-For");

     console.log("\n🎉 All 10 Unit Tests Passed Successfully!");
}

runTests().catch((err) => {
     console.error(err);
     process.exit(1);
});

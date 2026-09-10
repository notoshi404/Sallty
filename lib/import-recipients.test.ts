import {
  parseDelimitedText,
  parseJsonText,
  parseExcelBuffer,
} from "./import-recipients";
import * as XLSX from "xlsx";

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ Failed: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ Passed: ${msg}`);
}

console.log("🧪 Testing Sallty Import Recipients Parser...\n");

// 1. Test CSV Parsing
const csvData = `Lightning Address, Amount, Currency, Label
alice@getalby.com, 10000, SATS, Lead Dev
bob@stacker.news, 50.00, USD, Designer
charlie@blink.sv, 25000, SATS, DevOps`;

const csvResult = parseDelimitedText(csvData);
assert(csvResult.validCount === 3, "CSV parsed 3 valid recipients");
assert(csvResult.totalSats === 35000, "CSV total sats is 35,000");
assert(csvResult.totalUsd === 50, "CSV total usd is $50.00");
assert(csvResult.recipients[0].lightningAddress === "alice@getalby.com", "CSV first address correct");

// 2. Test TSV (Google Sheets copy-paste)
const tsvData = `alice@getalby.com\t15000\tSATS\tLead Dev\nbob@stacker.news\t100\tUSD\tDesigner`;
const tsvResult = parseDelimitedText(tsvData);
assert(tsvResult.validCount === 2, "TSV parsed 2 valid recipients");
assert(tsvResult.totalSats === 15000, "TSV total sats is 15,000");
assert(tsvResult.totalUsd === 100, "TSV total usd is $100.00");

// 3. Test Semicolon CSV (European format)
const semiData = `alice@getalby.com; 2000; SATS; Dev\nbob@stacker.news; 20; USD; QA`;
const semiResult = parseDelimitedText(semiData);
assert(semiResult.validCount === 2, "Semicolon CSV parsed 2 valid recipients");

// 4. Test JSON Parsing (Array of Objects)
const jsonObj = JSON.stringify([
  { lightningAddress: "alice@getalby.com", amount: 12000, currency: "SATS", label: "Dev" },
  { address: "bob@stacker.news", amount: "40", currency: "USD", name: "Art" }
]);
const jsonResult = parseJsonText(jsonObj);
assert(jsonResult.validCount === 2, "JSON object array parsed 2 valid recipients");
assert(jsonResult.totalSats === 12000, "JSON total sats is 12,000");
assert(jsonResult.totalUsd === 40, "JSON total usd is $40.00");

// 5. Test JSON Parsing (Array of Arrays)
const jsonArr = JSON.stringify([
  ["alice@getalby.com", 5000, "SATS", "Dev"],
  ["bob@stacker.news", 30, "USD", "Design"]
]);
const jsonArrResult = parseJsonText(jsonArr);
assert(jsonArrResult.validCount === 2, "JSON 2D array parsed 2 valid recipients");

// 6. Test Excel Buffer Parsing (.xlsx)
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.aoa_to_sheet([
  ["Address", "Amount", "Currency", "Label"],
  ["alice@getalby.com", 30000, "SATS", "Principal"],
  ["bob@stacker.news", 75.5, "USD", "Consultant"],
]);
XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
const excelBuffer = XLSX.write(wb, { type: "array", bookType: "xlsx" });
const excelResult = parseExcelBuffer(excelBuffer);
assert(excelResult.validCount === 2, "Excel .xlsx buffer parsed 2 valid recipients");
assert(excelResult.totalSats === 30000, "Excel total sats is 30,000");
assert(excelResult.totalUsd === 75.5, "Excel total usd is $75.50");

// 7. Test Error Handling
const badData = `invalid-address, not-a-number, SATS, Bad`;
const badResult = parseDelimitedText(badData);
assert(badResult.validCount === 0, "Invalid row marked as invalid");
assert(badResult.recipients[0].isValid === false, "Recipient marked isValid=false");

console.log("\n🎉 All Import Parser Unit Tests Passed Successfully!");

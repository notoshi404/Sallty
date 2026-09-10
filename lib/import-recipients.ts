import * as XLSX from "xlsx";

export interface ParsedRecipient {
  lightningAddress: string;
  amount: string;
  currency: "SATS" | "USD";
  label: string;
  isValid: boolean;
  error?: string;
}

export interface ParseResult {
  recipients: ParsedRecipient[];
  validCount: number;
  totalSats: number;
  totalUsd: number;
  errors: string[];
}

/** Helper to validate a single recipient record */
function validateRecipient(
  rawAddress: string,
  rawAmount: string,
  rawCurrency?: string,
  rawLabel?: string
): ParsedRecipient {
  const address = (rawAddress || "").trim();
  const amountStr = (rawAmount || "").trim();
  const label = (rawLabel || "").trim();

  let currency: "SATS" | "USD" = "SATS";
  if (rawCurrency) {
    const cleanCur = rawCurrency.trim().toUpperCase();
    if (cleanCur === "USD" || cleanCur === "$") {
      currency = "USD";
    }
  }

  // Basic address validation (Lightning Address format username@domain.com or LNURL)
  const isLightningFormat = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/i.test(address) || address.toLowerCase().startsWith("lnurl");
  const numAmount = Number.parseFloat(amountStr);
  const isValidAmount = !Number.isNaN(numAmount) && numAmount > 0;

  let isValid = true;
  let error: string | undefined;

  if (!address) {
    isValid = false;
    error = "Missing Lightning Address";
  } else if (!isLightningFormat) {
    isValid = false;
    error = "Invalid Lightning Address (e.g. name@domain.com)";
  } else if (!amountStr) {
    isValid = false;
    error = "Missing amount";
  } else if (!isValidAmount) {
    isValid = false;
    error = "Amount must be a positive number";
  }

  return {
    lightningAddress: address,
    amount: amountStr,
    currency,
    label,
    isValid,
    error,
  };
}

/** Check if a line is likely a header row */
function isHeaderLine(parts: string[]): boolean {
  if (parts.length === 0) return false;
  const col0 = (parts[0] || "").toLowerCase().trim();
  const col1 = (parts[1] || "").toLowerCase().trim();

  // If first column is literally a header label and doesn't contain '@'
  const isCol0Header =
    !col0.includes("@") &&
    (col0 === "address" ||
      col0 === "lightning address" ||
      col0 === "lightning_address" ||
      col0 === "lightning" ||
      col0 === "ln address" ||
      col0 === "ln_address" ||
      col0 === "recipient" ||
      col0 === "recipients" ||
      col0 === "email" ||
      col0 === "user");

  const isCol1Header =
    col1 === "amount" ||
    col1 === "sats" ||
    col1 === "satoshis" ||
    col1 === "value" ||
    col1 === "price" ||
    col1 === "usd";

  return isCol0Header || isCol1Header;
}

/** Detect delimiter: Tab, Comma, Semicolon, or Pipe */
function detectDelimiter(line: string): string {
  if (line.includes("\t")) return "\t";
  if (line.includes(";")) return ";";
  if (line.includes("|")) return "|";
  return ",";
}

/** Parse Delimited Text (CSV, TSV, Semicolon, Pipe) */
export function parseDelimitedText(text: string): ParseResult {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  const recipients: ParsedRecipient[] = [];
  const errors: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const delimiter = detectDelimiter(line);
    const parts = line.split(delimiter).map((p) => p.trim().replace(/^["']|["']$/g, ""));

    if (i === 0 && isHeaderLine(parts)) {
      continue;
    }

    if (parts.length >= 2) {
      const parsed = validateRecipient(parts[0], parts[1], parts[2], parts[3]);
      recipients.push(parsed);
    } else if (parts.length === 1 && parts[0]) {
      recipients.push({
        lightningAddress: parts[0],
        amount: "",
        currency: "SATS",
        label: "",
        isValid: false,
        error: "Missing amount column",
      });
    }
  }

  return summarizeResults(recipients, errors);
}

/** Parse JSON Text */
export function parseJsonText(text: string): ParseResult {
  const errors: string[] = [];
  try {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) {
      errors.push("JSON data must be an array of recipients");
      return summarizeResults([], errors);
    }

    const recipients: ParsedRecipient[] = [];

    for (const item of data) {
      if (typeof item === "object" && item !== null) {
        if (Array.isArray(item)) {
          // Array format: ["alice@getalby.com", 1000, "SATS", "Dev"]
          recipients.push(
            validateRecipient(
              String(item[0] || ""),
              String(item[1] || ""),
              item[2] ? String(item[2]) : undefined,
              item[3] ? String(item[3]) : undefined
            )
          );
        } else {
          // Object format: { address, amount, currency, label }
          const address =
            item.lightningAddress ||
            item.lightning_address ||
            item.address ||
            item.lnAddress ||
            item.email ||
            "";
          const amount = item.amount !== undefined ? String(item.amount) : (item.sats !== undefined ? String(item.sats) : (item.value !== undefined ? String(item.value) : ""));
          const currency = item.currency || item.unit || "SATS";
          const label = item.label || item.name || item.memo || item.note || item.description || "";

          recipients.push(validateRecipient(String(address), String(amount), String(currency), String(label)));
        }
      }
    }

    return summarizeResults(recipients, errors);
  } catch (err: any) {
    errors.push(`Invalid JSON syntax: ${err.message}`);
    return summarizeResults([], errors);
  }
}

/** Parse Excel File Buffer (.xlsx, .xls) */
export function parseExcelBuffer(buffer: ArrayBuffer | Uint8Array): ParseResult {
  const errors: string[] = [];
  try {
    const workbook = XLSX.read(buffer, { type: "array" });
    if (!workbook.SheetNames.length) {
      errors.push("No sheets found in Excel file");
      return summarizeResults([], errors);
    }

    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<any[]>(firstSheet, { header: 1 });

    const recipients: ParsedRecipient[] = [];

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      if (!row || !Array.isArray(row) || row.length === 0) continue;

      const strRow = row.map((cell) => (cell !== null && cell !== undefined ? String(cell).trim() : ""));
      if (strRow.every((c) => c === "")) continue;

      if (i === 0 && isHeaderLine(strRow)) {
        continue;
      }

      if (strRow.length >= 2) {
        recipients.push(
          validateRecipient(strRow[0], strRow[1], strRow[2], strRow[3])
        );
      }
    }

    return summarizeResults(recipients, errors);
  } catch (err: any) {
    errors.push(`Failed to read Excel file: ${err.message}`);
    return summarizeResults([], errors);
  }
}

/** Universal smart parser that auto-routes based on input or file */
export async function parseRecipientFile(file: File): Promise<ParseResult> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "xlsx" || extension === "xls") {
    const buffer = await file.arrayBuffer();
    return parseExcelBuffer(buffer);
  }

  const text = await file.text();
  if (extension === "json" || text.trim().startsWith("[") || text.trim().startsWith("{")) {
    return parseJsonText(text);
  }

  return parseDelimitedText(text);
}

/** Helper to summarize results */
function summarizeResults(recipients: ParsedRecipient[], errors: string[]): ParseResult {
  let validCount = 0;
  let totalSats = 0;
  let totalUsd = 0;

  for (const r of recipients) {
    if (r.isValid) {
      validCount++;
      const val = Number.parseFloat(r.amount) || 0;
      if (r.currency === "USD") {
        totalUsd += val;
      } else {
        totalSats += val;
      }
    }
  }

  return {
    recipients,
    validCount,
    totalSats,
    totalUsd,
    errors,
  };
}

/** Generate Sample CSV for download */
export function downloadSampleCsv(): void {
  const headers = "Lightning Address,Amount,Currency,Label\n";
  const rows = [
    "alice@getalby.com,10000,SATS,Senior Developer",
    "bob@stacker.news,50.00,USD,UI/UX Designer",
    "charlie@blink.sv,25000,SATS,Content Strategist",
    "david@fountain.fm,15.50,USD,Podcast Host",
  ].join("\n");

  const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", "sallty_recipients_template.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Generate Sample Excel (.xlsx) for download */
export function downloadSampleExcel(): void {
  const worksheetData = [
    ["Lightning Address", "Amount", "Currency", "Label"],
    ["alice@getalby.com", 10000, "SATS", "Senior Developer"],
    ["bob@stacker.news", 50.0, "USD", "UI/UX Designer"],
    ["charlie@blink.sv", 25000, "SATS", "Content Strategist"],
    ["david@fountain.fm", 15.5, "USD", "Podcast Host"],
  ];

  const ws = XLSX.utils.aoa_to_sheet(worksheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Recipients");

  // Auto-width columns
  ws["!cols"] = [{ wch: 25 }, { wch: 12 }, { wch: 10 }, { wch: 22 }];

  XLSX.writeFile(wb, "sallty_recipients_template.xlsx");
}

/** Generate Sample JSON for download */
export function downloadSampleJson(): void {
  const data = [
    {
      lightningAddress: "alice@getalby.com",
      amount: 10000,
      currency: "SATS",
      label: "Senior Developer",
    },
    {
      lightningAddress: "bob@stacker.news",
      amount: 50.0,
      currency: "USD",
      label: "UI/UX Designer",
    },
    {
      lightningAddress: "charlie@blink.sv",
      amount: 25000,
      currency: "SATS",
      label: "Content Strategist",
    },
  ];

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", "sallty_recipients_template.json");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

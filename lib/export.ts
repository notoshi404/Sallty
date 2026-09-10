// Convert array of objects to CSV format
export function convertToCSV<T extends Record<string, any>>(
     data: T[],
     headers?: (keyof T)[]
): string {
     if (data.length === 0) return "";

     // Get headers from first object if not provided
     const keys = headers || (Object.keys(data[0]) as (keyof T)[]);

     // Create header row
     const headerRow = keys.map((key) => `"${String(key)}"`).join(",");

     // Create data rows
     const dataRows = data.map((row) =>
          keys
               .map((key) => {
                    const value = row[key];
                    // Handle null/undefined
                    if (value === null || value === undefined) return '""';
                    // Handle dates
                    if (typeof value === 'object' && 'toISOString' in value) {
                         return `"${(value as any).toISOString()}"`;
                    }
                    // Handle strings with quotes/commas
                    const stringValue = String(value);
                    if (stringValue.includes(",") || stringValue.includes('"')) {
                         return `"${stringValue.replace(/"/g, '""')}"`;
                    }
                    return `"${stringValue}"`;
               })
               .join(",")
     );

     return [headerRow, ...dataRows].join("\n");
}

// Generate CSV file and trigger download
export function downloadCSV(csv: string, filename: string) {
     const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
     const link = document.createElement("a");
     const url = URL.createObjectURL(blob);

     link.setAttribute("href", url);
     link.setAttribute("download", filename);
     link.style.visibility = "hidden";

     document.body.appendChild(link);
     link.click();
     document.body.removeChild(link);
}

export function exportPaymentsCSV(
     payments: Array<{
          id: string;
          subscriptionId: string;
          recipientAddress: string;
          amount: number;
          currency: string;
          satoshiAmount: number;
          status: string;
          errorMessage?: string | null;
          preimage?: string | null;
          createdAt: Date;
     }>
) {
     const csv = convertToCSV(payments, [
          "id",
          "createdAt",
          "subscriptionId",
          "recipientAddress",
          "amount",
          "currency",
          "satoshiAmount",
          "status",
          "errorMessage",
          "preimage",
     ]);

     const timestamp = new Date().toISOString().split("T")[0];
     downloadCSV(csv, `sall-payments-${timestamp}.csv`);
}

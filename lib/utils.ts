import ms from "ms";
import cronParser from "cron-parser";

export function isValidCronExpression(expression: string): boolean {
     try {
          cronParser.parseExpression(expression);
          return true;
     } catch {
          return false;
     }
}

export function getNextCronExecution(cronExpression: string): Date {
     const interval = cronParser.parseExpression(cronExpression);
     return interval.next().toDate();
}

export function getCronNextExecutionFromNow(
     cronExpression: string
): Date | null {
     try {
          const next = getNextCronExecution(cronExpression);
          return next.getTime() > Date.now() ? next : null;
     } catch {
          return null;
     }
}

export function parseSleepDuration(duration: string): number | null {
     try {
          const result = ms(duration);
          return result && result > 0 ? result : null;
     } catch {
          return null;
     }
}

export function formatSats(amount: number): string {
     return new Intl.NumberFormat().format(amount);
}

export function formatDate(date: Date | string): string {
     return new Date(date).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
     });
}

export function isError(value: unknown): value is Error {
     return value instanceof Error;
}

export function getRelativeTime(date: Date): string {
     const now = new Date();
     const diffMs = now.getTime() - new Date(date).getTime();
     const diffMins = Math.floor(diffMs / 60000);
     const diffHours = Math.floor(diffMs / 3600000);
     const diffDays = Math.floor(diffMs / 86400000);

     if (diffMins < 1) return "just now";
     if (diffMins < 60) return `${ diffMins }m ago`;
     if (diffHours < 24) return `${ diffHours }h ago`;
     if (diffDays < 30) return `${ diffDays }d ago`;
     return formatDate(date);
}

/**
 * Fetches current Bitcoin price in USD from Coinbase API with fallback
 */
export async function fetchBtcPriceInUsd(): Promise<number> {
     try {
          const res = await fetch("https://api.coinbase.com/v2/prices/spot?currency=USD", {
               next: { revalidate: 60 },
          });
          if (res.ok) {
               const data = await res.json();
               const amount = parseFloat(data?.data?.amount);
               if (amount && !isNaN(amount)) return amount;
          }
     } catch (e) {
          console.warn("Coinbase price fetch failed, trying fallback...", e);
     }

     // Fallback to CoinGecko
     try {
          const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd");
          if (res.ok) {
               const data = await res.json();
               if (data?.bitcoin?.usd) return data.bitcoin.usd;
          }
     } catch (e) {
          console.warn("CoinGecko price fetch failed", e);
     }

     console.error("[fetchBtcPriceInUsd] WARNING: External BTC price APIs failed. Using fallback estimate: $65,000 USD/BTC");
     return 65000; // Default fallback estimate
}

/**
 * Converts USD amount to Satoshis given a BTC price in USD
 */
export function convertUsdToSats(usdAmount: number, btcPriceUsd: number): number {
     if (!usdAmount || usdAmount <= 0 || !btcPriceUsd || btcPriceUsd <= 0) return 0;
     const btcAmount = usdAmount / btcPriceUsd;
     return Math.round(btcAmount * 100000000);
}

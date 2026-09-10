import { useEffect } from "react";

/**
 * Auto-refresh hook for polling data on an interval.
 * Polling is skipped while the tab is not visible.
 */
export function useAutoRefresh(
  refetchFn: () => void | Promise<void>,
  interval: number = 30000
) {
  useEffect(() => {
    const refreshTimer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;

      try {
        await refetchFn();
      } catch (error) {
        console.error("Auto-refresh failed:", error);
      }
    }, interval);

    return () => clearInterval(refreshTimer);
  }, [refetchFn, interval]);
}

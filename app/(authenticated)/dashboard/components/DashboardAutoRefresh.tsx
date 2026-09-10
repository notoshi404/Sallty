"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAutoRefresh } from "@/lib/hooks/useAutoRefresh";

interface DashboardAutoRefreshProps {
  interval?: number;
}

export function DashboardAutoRefresh({ interval = 30000 }: DashboardAutoRefreshProps) {
  const router = useRouter();

  const refresh = useCallback(async () => {
    router.refresh();
  }, [router]);

  useAutoRefresh(refresh, interval);

  return null;
}

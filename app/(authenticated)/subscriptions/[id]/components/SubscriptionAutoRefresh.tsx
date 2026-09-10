"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAutoRefresh } from "@/lib/hooks/useAutoRefresh";

interface SubscriptionAutoRefreshProps {
     interval?: number;
}

export function SubscriptionAutoRefresh({
     interval = 30000,
}: SubscriptionAutoRefreshProps) {
     const router = useRouter();

     const refresh = useCallback(async () => {
          router.refresh();
     }, [router]);

     useAutoRefresh(refresh, interval);

     return null;
}

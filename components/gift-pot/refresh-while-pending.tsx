"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** Re-checks the page every 1.5 s (up to ~30 s) while the payment result is on its way. */
export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      if (n > 20) return clearInterval(id);
      router.refresh();
    }, 1500);
    return () => clearInterval(id);
  }, [router]);
  return null;
}

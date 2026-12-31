"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

export function PrayerViewTracker({
  prayerIds,
  action,
}: {
  prayerIds: string[];
  action: (prayerIds: string[]) => Promise<{ ok?: boolean; recorded?: number }>;
}) {
  const router = useRouter();
  const sent = useRef<Set<string>>(new Set());
  const inFlight = useRef(false);
  const [, start] = useTransition();

  useEffect(() => {
    if (inFlight.current) return;
    const pending = prayerIds.filter((id) => !sent.current.has(id));
    if (!pending.length) return;
    inFlight.current = true;
    start(async () => {
      try {
        const res = await action(pending);
        if (res.ok) {
          for (const id of pending) sent.current.add(id);
          if ((res.recorded ?? 0) > 0) router.refresh();
        }
      } catch {
      } finally {
        inFlight.current = false;
      }
    });
  }, [prayerIds, action, router, start]);

  return null;
}

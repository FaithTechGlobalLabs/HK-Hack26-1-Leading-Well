"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Records one seen entry per visible prayer for this browser reference, once per prayer id. */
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
  const key = prayerIds.join(",");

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
        // Seen counts are engagement hints; failures stay silent.
      } finally {
        inFlight.current = false;
      }
    });
    // Only react to the prayer id set changing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}

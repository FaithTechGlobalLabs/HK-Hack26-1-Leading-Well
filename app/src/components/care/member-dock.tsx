"use client";

import { useEffect, useState } from "react";
import { Heart, HeartPulse, LayoutGrid } from "lucide-react";

const ICONS = { heart: Heart, pulse: HeartPulse, board: LayoutGrid } as const;

/** Floating mobile dock; stays hidden until scroll so it never covers the support lines above the fold. */
export function MemberDock({
  ariaLabel,
  links,
}: {
  ariaLabel: string;
  links: { href: string; label: string; icon: keyof typeof ICONS }[];
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 180);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!shown) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className="fixed inset-x-3 bottom-3 z-30 grid auto-cols-fr grid-flow-col gap-1 rounded-[22px] border border-rule/70 bg-card/90 p-1.5 shadow-[0_18px_40px_-12px_rgba(46,16,101,0.4)] backdrop-blur-xl md:hidden"
      data-testid="member-dock"
    >
      {links.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        return (
          <a
            key={href}
            href={href}
            className="pulse-press flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[16px] px-1 text-center text-compact leading-tight font-medium text-ink-soft hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </a>
        );
      })}
    </nav>
  );
}

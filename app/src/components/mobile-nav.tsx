"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { NavLink } from "./nav-link";

type MobileNavLink = { href: string; label: string };

const subscribeToPopoverSupport = () => () => {};
const getPopoverSupport = () => typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype;
const getServerPopoverSupport = () => false;

export function MobileNav({ links, label }: { links: MobileNavLink[]; label: string }) {
  const pathname = usePathname();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const enhanced = useSyncExternalStore(subscribeToPopoverSupport, getPopoverSupport, getServerPopoverSupport);

  useEffect(() => {
    if (detailsRef.current) detailsRef.current.open = false;
    const panel = panelRef.current;
    if (panel && panel.matches(":popover-open")) panel.hidePopover();
  }, [pathname]);

  const closeNav = () => {
    if (detailsRef.current) detailsRef.current.open = false;
    const panel = panelRef.current;
    if (panel && panel.matches(":popover-open")) panel.hidePopover();
  };

  if (enhanced) {
    return (
      <div className="relative shrink-0 sm:hidden">
        <button
          type="button"
          popoverTarget={panelId}
          aria-label={label}
          className="flex size-10 cursor-pointer items-center justify-center rounded-[8px] border border-rule bg-card hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Menu className="size-4" aria-hidden />
        </button>
        <div ref={panelRef} id={panelId} popover="auto" className="mobile-nav-popover" data-testid="mobile-nav-panel">
          <nav aria-label={label} onClick={closeNav}>
            {links.map((link) => (
              <NavLink
                key={link.href}
                href={link.href}
                label={link.label}
                className="rounded-[8px] px-2 py-1.5 text-body whitespace-nowrap hover:bg-paper-deep"
              />
            ))}
          </nav>
        </div>
      </div>
    );
  }

  return (
    <details ref={detailsRef} className="mobile-nav-details relative shrink-0 sm:hidden">
      <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-[8px] border border-rule bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <Menu className="size-4" aria-hidden />
        <span className="sr-only">{label}</span>
      </summary>
      <nav
        className="absolute right-0 z-20 mt-1.5 flex min-w-36 flex-col gap-0.5 rounded-[12px] border border-rule bg-card p-1 shadow-[0_4px_16px_rgba(28,36,32,.12)]"
        aria-label={label}
        onClick={closeNav}
      >
        {links.map((link) => (
          <NavLink
            key={link.href}
            href={link.href}
            label={link.label}
            className="rounded-[8px] px-2 py-1.5 text-body whitespace-nowrap hover:bg-paper-deep"
          />
        ))}
      </nav>
    </details>
  );
}

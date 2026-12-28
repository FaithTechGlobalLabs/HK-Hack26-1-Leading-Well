"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { NavLink } from "./nav-link";

export function MobileNav({ links, label }: { links: { href: string; label: string }[]; label: string }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);
  return (
    <details ref={ref} className="relative shrink-0 sm:hidden">
      <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-[10px] border border-rule bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <Menu className="size-4" aria-hidden />
        <span className="sr-only">{label}</span>
      </summary>
      <nav className="absolute right-0 z-20 mt-1.5 flex min-w-36 flex-col gap-0.5 rounded-[12px] border border-rule bg-card p-1 shadow-[0_4px_16px_rgba(28,36,32,.12)]" aria-label={label}>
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

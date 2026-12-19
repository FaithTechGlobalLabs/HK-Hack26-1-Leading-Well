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
      <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-md border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <Menu className="size-4" aria-hidden />
        <span className="sr-only">{label}</span>
      </summary>
      <nav className="absolute right-0 z-20 mt-1 flex min-w-36 flex-col gap-0.5 rounded-lg border bg-card p-1 shadow-md" aria-label={label}>
        {links.map((link) => (
          <NavLink
            key={link.href}
            href={link.href}
            label={link.label}
            className="rounded-md px-2 py-1.5 text-body whitespace-nowrap hover:bg-muted"
          />
        ))}
      </nav>
    </details>
  );
}

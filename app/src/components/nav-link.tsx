"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLink({ href, label, className }: { href: string; label: string; className?: string }) {
  const pathname = usePathname();
  const active =
    pathname === href ||
    (href === "/pastor"
      ? pathname.startsWith("/pastor/resources")
      : href !== "/" && pathname.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        className,
        "relative transition-colors duration-150 ease-[cubic-bezier(.2,.7,.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        active
          ? "[background-image:var(--gradient-primary)] font-medium text-primary-foreground shadow-[0_4px_12px_-6px_oklch(0.606_0.25_292/0.7)]"
          : "text-ink-soft hover:bg-accent/70 hover:text-primary",
      )}
    >
      {label}
    </Link>
  );
}

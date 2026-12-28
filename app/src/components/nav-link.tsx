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
          ? "font-medium text-primary after:absolute after:inset-x-2 after:-bottom-2.5 after:h-0.5 after:bg-primary"
          : "text-ink-soft hover:text-ink",
      )}
    >
      {label}
    </Link>
  );
}

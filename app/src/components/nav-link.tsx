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
    <Link href={href} aria-current={active ? "page" : undefined} className={cn(className, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", active && "bg-muted font-medium")}>
      {label}
    </Link>
  );
}

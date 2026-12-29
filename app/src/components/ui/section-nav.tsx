import * as React from "react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";

export async function SectionNav({
  items,
  className,
}: {
  items: { href: string; label: string }[];
  className?: string;
}) {
  const t = await getTranslations("nav");
  return (
    <nav
      aria-label={t("onThisPage")}
      className={cn(
        "sticky top-[56px] z-20 -mx-4 overflow-x-auto bg-background/85 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6",
        className,
      )}
    >
      <ul className="flex items-center gap-1.5 whitespace-nowrap">
        {items.map((item) => (
          <li key={item.href}>
            <a
              href={item.href}
              className="inline-flex min-h-8 items-center rounded-full bg-card px-3 text-compact font-medium text-ink-soft ring-1 ring-rule transition-colors duration-150 hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

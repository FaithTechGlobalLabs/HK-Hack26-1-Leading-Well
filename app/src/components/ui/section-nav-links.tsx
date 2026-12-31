"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Anchor chips with a scroll-spy active state so the strip reads as navigation, not tabs. */
export function SectionNavLinks({ items, label }: { items: { href: string; label: string }[]; label: string }) {
  const [active, setActive] = useState(items[0]?.href ?? "");

  useEffect(() => {
    const ids = items.map((item) => item.href.replace(/^#/, ""));
    const update = () => {
      let current = ids[0] ?? "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) current = id;
      }
      setActive(`#${current}`);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);

  return (
    <nav
      aria-label={label}
      className="sticky top-[56px] z-20 -mx-4 overflow-x-auto bg-background/85 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6"
    >
      <ul className="flex flex-wrap items-center gap-1.5 whitespace-nowrap sm:flex-nowrap">
        {items.map((item) => {
          const isActive = item.href === active;
          return (
            <li key={item.href}>
              <a
                href={item.href}
                aria-current={isActive ? "location" : undefined}
                onClick={() => setActive(item.href)}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-full px-3.5 text-compact font-medium ring-1 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  isActive
                    ? "[background-image:var(--gradient-primary)] text-primary-foreground ring-transparent shadow-[0_6px_16px_-8px_oklch(0.606_0.25_292/0.7)]"
                    : "bg-card/85 text-ink-soft ring-rule backdrop-blur hover:bg-accent hover:text-primary",
                )}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

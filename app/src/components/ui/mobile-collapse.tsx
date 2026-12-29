"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileCollapse({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (ref.current && window.matchMedia("(max-width: 767px)").matches) {
      ref.current.open = false;
      setOpen(false);
    }
  }, []);

  return (
    <details
      ref={ref}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className={cn("group", className)}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-[16px] bg-card px-4 py-3 text-body font-semibold text-ink shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_rgba(16,24,40,0.055)] ring-1 ring-rule focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:hidden [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-2 md:mt-0">{children}</div>
    </details>
  );
}

import * as React from "react";
import { getTranslations } from "next-intl/server";
import { SectionNavLinks } from "@/components/ui/section-nav-links";

export async function SectionNav({
  items,
  className,
}: {
  items: { href: string; label: string }[];
  className?: string;
}) {
  const t = await getTranslations("nav");
  return (
    <div className={className}>
      <SectionNavLinks items={items} label={t("onThisPage")} />
    </div>
  );
}

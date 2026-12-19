import { getTranslations } from "next-intl/server";

export async function CareUnavailable() {
  const t = await getTranslations("care");
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center" data-testid="care-unavailable">
      <h1 className="text-heading font-bold">{t("unavailableTitle")}</h1>
      <p className="mt-2 text-body text-muted-foreground">{t("unavailableBody")}</p>
    </div>
  );
}

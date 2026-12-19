import { getLocale, getTranslations } from "next-intl/server";
import { copyFor } from "@/lib/pilot/consent";

export default async function PrivacyPage() {
  const locale = await getLocale();
  const copy = copyFor(locale);
  const t = await getTranslations("privacy");
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10" data-testid="privacy-page">
      <h1 className="text-heading font-bold">{copy.title}</h1>
      <p className="text-body text-muted-foreground">{copy.intro}</p>
      <section className="flex flex-col gap-2 text-body">
        <p>{copy.data}</p>
        <p>{copy.visibility}</p>
        <p>{copy.scorecard}</p>
        <p>{copy.member}</p>
      </section>
      <p className="text-compact text-muted-foreground">{t("help")}</p>
    </div>
  );
}

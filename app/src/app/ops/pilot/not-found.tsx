import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function OpsNotFound() {
  const t = await getTranslations("ops");
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-16 text-center">
      <h1 className="text-heading font-bold">{t("notFoundTitle")}</h1>
      <p className="text-body text-muted-foreground">{t("notFoundBody")}</p>
      <Link href="/" className="inline-flex min-h-6 items-center text-body underline">
        {t("notFoundBack")}
      </Link>
    </div>
  );
}

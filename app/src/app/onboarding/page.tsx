import Link from "next/link";
import { redirect } from "next/navigation";
import { demoPastorOnboardingSignIn, signOut } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { getTranslations } from "next-intl/server";
import { ConnectorSetup } from "@/components/hub/connector-setup";
import { OnboardingForms } from "@/components/onboarding-forms";
import { getRepo } from "@/lib/data";
import { runtimeMode } from "@/lib/runtime-mode";
import { createSupabaseServerClient, supabaseConfigured } from "@/lib/supabase/server";

export default async function OnboardingPage({ searchParams }: { searchParams?: Promise<{ pilot_key?: string }> }) {
  if (runtimeMode().kind === "demo") {
    const t = await getTranslations("onboarding");
    const repo = getRepo();
    const user = await repo.getCurrentUser();
    const sources = repo.connectors ? await repo.connectors.listSources() : [];
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10" data-testid="demo-onboarding-page">
        <div>
          <h1 className="text-heading font-bold">{t("connectorTitle")}</h1>
          <p className="text-body text-muted-foreground">{t("connectorSubtitle")}</p>
        </div>
        {user?.role !== "pastor" && (
          <form
            action={demoPastorOnboardingSignIn}
            className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 p-3 text-body text-muted-foreground"
            data-testid="demo-onboarding-hint"
          >
            <span>
              {t("connectorPastorHint")}{" "}
              <Link className="text-primary underline underline-offset-4" href="/">
                {t("backHome")}
              </Link>
            </span>
            <Button type="submit" size="sm" data-testid="demo-onboarding-pastor">
              {t("connectorPastorSignIn")}
            </Button>
          </form>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          <ConnectorSetup sources={sources} />
        </div>
      </div>
    );
  }
  if (!supabaseConfigured()) redirect("/");
  const sb = await createSupabaseServerClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/");
  if (await getRepo().getCurrentUser()) redirect("/leader");
  const t = await getTranslations("onboarding");
  const key = (await searchParams)?.pilot_key?.trim();
  let pilotChurch: { name: string; locale: string } | null = null;
  if (key && /^[A-Za-z0-9_-]{1,64}$/.test(key)) {
    const { data: row } = await sb.rpc("pilot_church_by_key", { p_pilot_key: key });
    const first = Array.isArray(row) ? row[0] : row;
    if (first) pilotChurch = { name: first.name, locale: first.locale };
  }
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="text-heading font-bold">{t("title")}</h1>
        <p className="text-body text-muted-foreground">{t("subtitle")}</p>
      </div>
      <OnboardingForms pilotChurch={pilotChurch} />
      <form action={signOut}>
        <Button type="submit" variant="ghost" size="sm">
          {t("signOut")}
        </Button>
      </form>
    </div>
  );
}

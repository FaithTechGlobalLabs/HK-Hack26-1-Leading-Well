import { redirect } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { getTranslations } from "next-intl/server";
import { OnboardingForms } from "@/components/onboarding-forms";
import { getRepo } from "@/lib/data";
import { createSupabaseServerClient, supabaseConfigured } from "@/lib/supabase/server";

export default async function OnboardingPage({ searchParams }: { searchParams?: Promise<{ pilot_key?: string }> }) {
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

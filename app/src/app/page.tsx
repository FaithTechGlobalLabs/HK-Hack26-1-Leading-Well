import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { demoOperatorSignIn, demoSignIn, resetDemo } from "@/app/auth/actions";
import { LoginForm } from "@/components/login-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { getRepo } from "@/lib/data";
import { DEMO_TOKEN } from "@/lib/data/demo";

export default async function Home({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const t = await getTranslations("landing");
  const params = await searchParams;
  const authError = params?.error === "auth";
  const repo = getRepo();
  const user = await repo.getCurrentUser();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10 sm:py-14">
      <section className="flex flex-col gap-3">
        <h1 className="text-display font-bold tracking-tight">{t("title")}</h1>
        <p className="text-prose text-muted-foreground">{t("subtitle")}</p>
        {authError && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-body text-destructive">
            {t("authError")}
          </p>
        )}
      </section>

      <section aria-labelledby="start-heading" className="flex flex-col gap-3">
        {user ? (
          <>
            <h2 id="start-heading" className="text-title font-semibold">
              {t("welcomeBack")}
            </h2>
            <p className="text-body text-muted-foreground">{user.email ?? user.display_name}</p>
            <div className="flex flex-col items-start gap-2">
              {user.role === "pastor" ? (
                <Link className={buttonVariants()} href="/pastor/care">
                  {t("goCare")}
                </Link>
              ) : (
                <Link className={buttonVariants()} href="/leader">
                  {t("goGroups")}
                </Link>
              )}
              {user.role === "pastor" && (
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-body">
                  <Link className="text-primary underline underline-offset-4" href="/pastor/hub">
                    {t("goHub")}
                  </Link>
                  <Link className="text-primary underline underline-offset-4" href="/pastor">
                    {t("goCatalog")}
                  </Link>
                </div>
              )}
            </div>
          </>
        ) : repo.kind === "supabase" ? (
          <>
            <h2 id="start-heading" className="text-title font-semibold">
              {t("signIn")}
            </h2>
            <p className="text-body text-muted-foreground">{t("signInHint")}</p>
            <LoginForm />
          </>
        ) : (
          <>
            <h2 id="start-heading" className="text-title font-semibold">
              {t("demoTitle")}
            </h2>
            <p className="text-body text-muted-foreground">{t("demoHint")}</p>
            <div className="flex flex-col items-start gap-2">
              <form action={demoSignIn.bind(null, "leader")}>
                <Button type="submit" data-testid="demo-leader">
                  {t("demoLeader")}
                </Button>
              </form>
              <form action={demoSignIn.bind(null, "pastor")}>
                <Button variant="link" type="submit" data-testid="demo-pastor" className="h-auto px-0 py-1 underline">
                  {t("demoPastor")}
                </Button>
              </form>
            </div>
          </>
        )}
      </section>

      {repo.kind === "demo" && (
        <section aria-labelledby="demo-survey-heading" className="flex flex-col gap-3 border-t pt-6">
          <h2 id="demo-survey-heading" className="text-title font-semibold" data-testid="demoSurveyTitle">
            {t("demoSurveyTitle")}
          </h2>
          <p className="text-body text-muted-foreground">{t("demoSurveyHint")}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              className="text-body font-medium text-primary underline underline-offset-4"
              href="/care/demo-care"
              data-testid="demo-member-care"
            >
              {t("demoMemberCare")}
            </Link>
            <Link
              className="text-body font-medium text-primary underline underline-offset-4"
              href="/onboarding"
              data-testid="demo-onboarding-link"
            >
              {t("demoConnectPlatforms")}
            </Link>
            <Link className="text-body font-medium text-primary underline underline-offset-4" href={`/s/${DEMO_TOKEN}`}>
              {t("openSurvey")}
            </Link>
            <form action={resetDemo}>
              <Button variant="ghost" size="sm" type="submit">
                {t("resetDemo")}
              </Button>
            </form>
            <form action={demoOperatorSignIn}>
              <Button variant="ghost" size="sm" type="submit" data-testid="demo-operator">
                {t("demoOperator")}
              </Button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}

import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { demoOperatorSignIn, demoSignIn, resetDemo } from "@/app/auth/actions";
import { LoginForm } from "@/components/login-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getRepo } from "@/lib/data";
import { DEMO_TOKEN } from "@/lib/data/demo";

export default async function Home({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const t = await getTranslations("landing");
  const params = await searchParams;
  const authError = params?.error === "auth";
  const repo = getRepo();
  const user = await repo.getCurrentUser();

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-10 sm:py-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
      <section className="page-enter flex flex-col gap-4">
        <h1 className="max-w-xl font-display text-fluid-masthead text-balance font-semibold tracking-[-0.015em] text-ink">{t("title")}</h1>
        <p className="max-w-xl text-pretty text-prose leading-relaxed text-ink-soft">{t("subtitle")}</p>
        {authError && (
          <p role="alert" className="rounded-[12px] bg-crisis-wash p-3 text-body text-crisis ring-1 ring-crisis/30">
            {t("authError")}
          </p>
        )}
      </section>

      <Card className="w-full">
        <CardContent className="flex flex-col gap-6 p-5 sm:p-6">
          <section aria-labelledby="start-heading" className="flex flex-col gap-3">
            {user ? (
              <>
                <h2 id="start-heading" className="font-display text-title font-semibold text-ink">
                  {t("welcomeBack")}
                </h2>
                <p className="text-body text-ink-soft">{user.email ?? user.display_name}</p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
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
                    <>
                      <Link className="text-body text-ink-soft underline decoration-rule underline-offset-4 transition-colors hover:text-primary" href="/pastor/hub">
                        {t("goHub")}
                      </Link>
                      <Link className="text-body text-ink-soft underline decoration-rule underline-offset-4 transition-colors hover:text-primary" href="/pastor">
                        {t("goCatalog")}
                      </Link>
                    </>
                  )}
                </div>
              </>
            ) : repo.kind === "supabase" ? (
              <>
                <h2 id="start-heading" className="font-display text-title font-semibold text-ink">
                  {t("signIn")}
                </h2>
                <p className="text-body text-ink-soft">{t("signInHint")}</p>
                <LoginForm />
              </>
            ) : (
              <>
                <div>
                  <h2 id="start-heading" className="font-display text-title font-semibold text-ink">
                    {t("demoTitle")}
                  </h2>
                  <p className="mt-1 text-body text-ink-soft">{t("demoHint")}</p>
                </div>
                <div className="flex flex-col gap-2">
                  <form action={demoSignIn.bind(null, "leader")}>
                    <Button type="submit" data-testid="demo-leader" className="w-full">
                      {t("demoLeader")}
                    </Button>
                  </form>
                  <form action={demoSignIn.bind(null, "pastor")}>
                    <Button variant="outline" type="submit" data-testid="demo-pastor" className="w-full">
                      {t("demoPastor")}
                    </Button>
                  </form>
                </div>
              </>
            )}
          </section>

          {repo.kind === "demo" && (
            <section aria-labelledby="demo-survey-heading" className="flex flex-col gap-3 border-t border-rule pt-5">
              <div>
                <h2 id="demo-survey-heading" className="font-display text-title font-semibold text-ink" data-testid="demoSurveyTitle">
                  {t("demoSurveyTitle")}
                </h2>
                <p className="mt-1 text-body text-ink-soft">{t("demoSurveyHint")}</p>
              </div>
              <ul className="divide-y divide-rule border-y border-rule">
                <li>
                  <Link
                    className="flex min-h-11 items-center justify-between gap-3 text-body font-medium text-ink transition-colors duration-150 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    href="/care/demo-care"
                    data-testid="demo-member-care"
                  >
                    {t("demoMemberCare")}
                    <span aria-hidden className="text-ink-soft">→</span>
                  </Link>
                </li>
                <li>
                  <Link
                    className="flex min-h-11 items-center justify-between gap-3 text-body font-medium text-ink transition-colors duration-150 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    href={`/s/${DEMO_TOKEN}`}
                  >
                    {t("openSurvey")}
                    <span aria-hidden className="text-ink-soft">→</span>
                  </Link>
                </li>
              </ul>
              <div className="flex flex-wrap items-center gap-2">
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
        </CardContent>
      </Card>
    </div>
  );
}

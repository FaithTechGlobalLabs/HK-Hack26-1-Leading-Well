import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Check, ClipboardCheck, Heart, HeartHandshake, LayoutDashboard, ShieldCheck, UserRound } from "lucide-react";
import { demoOperatorSignIn, demoSignIn, resetDemo } from "@/app/auth/actions";
import { LoginForm } from "@/components/login-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getRepo } from "@/lib/data";
import { DEMO_TOKEN } from "@/lib/data/demo";

export default async function Home({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const t = await getTranslations("landing");
  const tm = await getTranslations("member");
  const tc = await getTranslations("care");
  const params = await searchParams;
  const authError = params?.error === "auth";
  const repo = getRepo();
  const user = await repo.getCurrentUser();
  const features = [
    {
      title: t("f1Title"),
      body: t("f1Body"),
      Icon: HeartHandshake,
      tone: "bg-[linear-gradient(135deg,oklch(0.606_0.25_292),oklch(0.62_0.24_330))] text-white shadow-[0_8px_18px_-8px_oklch(0.606_0.25_292/0.7)]",
    },
    {
      title: t("f2Title"),
      body: t("f2Body"),
      Icon: ClipboardCheck,
      tone: "bg-[linear-gradient(135deg,oklch(0.56_0.16_160),oklch(0.62_0.15_190))] text-white shadow-[0_8px_18px_-8px_oklch(0.56_0.16_160/0.6)]",
    },
    {
      title: t("f3Title"),
      body: t("f3Body"),
      Icon: ShieldCheck,
      tone: "bg-[linear-gradient(135deg,oklch(0.66_0.16_65),oklch(0.66_0.16_35))] text-white shadow-[0_8px_18px_-8px_oklch(0.66_0.16_65/0.6)]",
    },
    {
      title: t("f4Title"),
      body: t("f4Body"),
      Icon: LayoutDashboard,
      tone: "bg-[linear-gradient(135deg,oklch(0.58_0.2_300),oklch(0.6_0.2_265))] text-white shadow-[0_8px_18px_-8px_oklch(0.58_0.2_300/0.6)]",
    },
  ];
  const previewColumns = [
    { title: t("previewNew"), card: t("preview1"), dot: "bg-primary", head: "bg-accent/70", answered: false },
    { title: t("previewPraying"), card: t("preview2"), dot: "bg-[oklch(0.64_0.15_65)]", head: "bg-watch-wash/70", answered: false },
    { title: t("previewAnswered"), card: t("preview3"), dot: "bg-[oklch(0.55_0.15_150)]", head: "bg-steady-wash/80", answered: true },
  ];

  return (
    <div className="mx-auto w-full max-w-[1200px] px-3 py-5 sm:px-6 sm:py-8">
      <div className="landing-stage relative overflow-hidden rounded-[28px] p-4 shadow-[0_20px_56px_-12px_rgba(124,58,237,0.22)] ring-1 ring-primary/15 dark:ring-primary/20 sm:p-8 lg:p-10">
        <div aria-hidden className="landing-dots pointer-events-none absolute inset-0" />
        <div className="relative grid grid-cols-1 gap-7 lg:grid-cols-[1.26fr_0.74fr] lg:items-start lg:gap-10">
          <section className="page-enter flex min-w-0 flex-col gap-5">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-card/80 px-3 py-1 text-compact font-medium text-primary ring-1 ring-primary/15 backdrop-blur">
              <HeartHandshake className="size-4" aria-hidden />
              {t("eyebrow")}
            </span>
            <h1 className="max-w-xl font-display text-fluid-masthead text-4xl font-extrabold tracking-[-0.045em] text-balance text-gradient-brand lg:text-5xl">{t("title")}</h1>
            <p className="max-w-xl text-pretty text-prose leading-relaxed text-ink-soft">{t("subtitle")}</p>
            {authError && (
              <p role="alert" className="rounded-[10px] bg-crisis-wash p-3 text-body text-crisis ring-1 ring-crisis/20">
                {t("authError")}
              </p>
            )}

            <div
              aria-hidden
              className="hidden rounded-[22px] border border-white/80 bg-card/85 p-3 shadow-[0_18px_40px_-12px_rgba(124,58,237,0.28)] ring-1 ring-white/60 backdrop-blur dark:border-white/10 dark:ring-white/10 sm:block sm:p-4"
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="grid size-7 place-items-center rounded-[8px] bg-gradient-to-br from-primary to-[oklch(0.62_0.24_330)] text-primary-foreground">
                    <Heart className="size-3.5" />
                  </span>
                  <span className="font-display text-body font-semibold tracking-[-0.01em] text-ink">{tm("prayerTitle")}</span>
                </span>
                <span className="text-compact tabular-nums text-ink-soft">{tc("stats.openPrayers")}</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,0.54fr)_minmax(0,1.46fr)]">
                <div className="flex flex-col gap-2.5">
                  <div className="rounded-[12px] bg-paper-deep/80 p-3">
                    <p className="text-compact text-ink-soft">{tc("stats.checkins")}</p>
                    <p className="font-display text-display font-semibold tracking-[-0.02em] text-ink tabular-nums">6</p>
                    <div className="mt-1.5 flex items-end gap-1" aria-hidden>
                      {[38, 52, 44, 70, 62, 86].map((h, i) => (
                        <span
                          key={i}
                          className="w-full rounded-t-[4px] bg-[linear-gradient(to_top,var(--primary),oklch(0.68_0.22_330))]"
                          style={{ height: `${Math.round(h * 0.34)}px` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-3">
                  {previewColumns.map((col) => (
                    <div key={col.title} className="flex min-w-0 flex-col overflow-hidden rounded-[10px] bg-paper-deep/60 ring-1 ring-rule/70">
                      <div className={`flex items-center gap-1.5 px-2 py-1.5 ${col.head}`}>
                        <span className={`size-1.5 shrink-0 rounded-full ${col.dot}`} aria-hidden />
                        <span className="text-compact leading-tight font-semibold text-ink">{col.title}</span>
                      </div>
                      <div className="p-1.5">
                        <div className="flex flex-col gap-1.5 rounded-[8px] bg-card p-2 shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-rule">
                          <span className="flex items-center gap-1.5">
                            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent text-primary" aria-hidden>
                              <UserRound className="size-3" />
                            </span>
                          </span>
                          <p className="text-body leading-snug text-ink">{col.card}</p>
                          {col.answered ? (
                            <span className="inline-flex w-fit items-center gap-1 text-body font-medium text-success">
                              <Check className="size-3.5" aria-hidden />
                              {tc("prayer.answered")}
                            </span>
                          ) : (
                            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-body font-medium text-primary">
                              <Heart className="size-3.5" aria-hidden />
                              {tc("prayer.reactLabel")} · 3
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </section>

          <Card className="w-full border-white/70 bg-card/90 backdrop-blur dark:border-white/10 lg:sticky lg:top-24">
            <CardContent className="flex flex-col gap-6 p-5 sm:p-6">
              <section aria-labelledby="start-heading" className="flex flex-col gap-3">
                {user ? (
                  <>
                    <h2 id="start-heading" className="font-display text-heading font-semibold text-ink">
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
                          <Link className="text-body font-medium text-primary underline-offset-4 hover:underline" href="/pastor/hub">
                            {t("goHub")}
                          </Link>
                          <Link className="text-body font-medium text-primary underline-offset-4 hover:underline" href="/pastor">
                            {t("goCatalog")}
                          </Link>
                        </>
                      )}
                    </div>
                  </>
                ) : repo.kind === "supabase" ? (
                  <>
                    <h2 id="start-heading" className="font-display text-heading font-semibold text-ink">
                      {t("signIn")}
                    </h2>
                    <p className="text-body text-ink-soft">{t("signInHint")}</p>
                    <LoginForm />
                  </>
                ) : (
                  <>
                    <div>
                      <h2 id="start-heading" className="font-display text-heading font-semibold text-ink">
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
                  <ul className="flex flex-col gap-1.5">
                    <li>
                      <Link
                        className="group flex min-h-11 items-center justify-between gap-3 rounded-full bg-accent/80 px-4 text-body font-medium text-primary transition-colors duration-150 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        href="/care/demo-care"
                        data-testid="demo-member-care"
                      >
                        {t("demoMemberCare")}
                        <ArrowRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    </li>
                    <li>
                      <Link
                        className="group flex min-h-11 items-center justify-between gap-3 rounded-full bg-accent/80 px-4 text-body font-medium text-primary transition-colors duration-150 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        href={`/s/${DEMO_TOKEN}`}
                      >
                        {t("openSurvey")}
                        <ArrowRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    </li>
                  </ul>
                  <div className="flex flex-wrap items-center gap-1">
                    <form action={resetDemo}>
                      <button
                        className="min-h-10 rounded-[8px] px-2.5 text-compact font-medium text-ink-soft underline decoration-transparent underline-offset-4 transition-colors hover:text-ink hover:decoration-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        type="submit"
                      >
                        {t("resetDemo")}
                      </button>
                    </form>
                    <form action={demoOperatorSignIn}>
                      <button
                        className="min-h-10 rounded-[8px] px-2.5 text-compact font-medium text-ink-soft underline decoration-transparent underline-offset-4 transition-colors hover:text-ink hover:decoration-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        type="submit"
                        data-testid="demo-operator"
                      >
                        {t("demoOperator")}
                      </button>
                    </form>
                  </div>
                </section>
              )}
            </CardContent>
          </Card>
        </div>

        <dl className="relative mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ title, body, Icon, tone }) => (
            <div
              key={title}
              className="pulse-lift flex gap-3 rounded-[18px] bg-card/75 p-4 ring-1 ring-white/70 shadow-[0_10px_28px_-18px_rgba(46,16,101,0.35)] backdrop-blur dark:ring-white/10"
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${tone}`} aria-hidden>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-body font-semibold text-ink">{title}</dt>
                <dd className="mt-1 text-compact leading-relaxed text-ink-soft">{body}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

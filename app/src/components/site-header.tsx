import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HeartHandshake, LogOut } from "lucide-react";
import { getRepo } from "@/lib/data";
import { getOperatorSession, isOperatorEmail } from "@/lib/pilot/operator";
import { signOut } from "@/app/auth/actions";
import { LanguageToggle } from "./language-toggle";
import { MobileNav } from "./mobile-nav";
import { NavLink } from "./nav-link";
import { Button } from "./ui/button";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const repo = getRepo();
  const user = await repo.getCurrentUser();
  const operator = await getOperatorSession(repo);
  const isOperator = Boolean(operator || (user?.email && isOperatorEmail(user.email)));
  const baseLinks =
    user?.role === "pastor"
      ? [
          { href: "/pastor/care", label: t("careOverview") },
          { href: "/assistant", label: t("assistant") },
          { href: "/pastor/hub", label: t("hub") },
          { href: "/pastor", label: t("catalog") },
        ]
      : user
        ? [
            { href: "/leader", label: t("groups") },
            { href: "/assistant", label: t("assistant") },
          ]
        : [];
  const navLinks = isOperator ? [...baseLinks, { href: "/ops/pilot", label: t("operations") }] : baseLinks;
  const showNav = navLinks.length > 0;
  const showSignOut = Boolean(user || operator);

  return (
    <header className="sticky top-0 z-30 border-b border-rule/70 bg-card/80 backdrop-blur-xl supports-[backdrop-filter]:bg-card/70">
      <div className="relative mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-1 px-2 py-2 sm:gap-3 sm:px-6">
        <Link
          href="/"
          className="mr-auto flex min-w-0 shrink flex-wrap items-center gap-x-2 gap-y-0.5 rounded-full text-body font-semibold tracking-[-0.01em] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-[11px] bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)] text-primary-foreground shadow-[0_6px_16px_-6px_oklch(0.606_0.25_292/0.7)]"
          >
            <HeartHandshake className="size-4" />
          </span>
          <span className={showSignOut ? "hidden font-display font-bold min-[360px]:inline" : "font-display font-bold"}>
            {t("appName")}
          </span>
          {repo.kind === "demo" && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2 py-0.5 font-sans text-compact leading-none font-medium whitespace-nowrap text-primary ring-1 ring-primary/15"
              data-testid="demo-badge"
            >
              <span className="size-1.5 rounded-full bg-[oklch(0.64_0.24_330)]" aria-hidden />
              <span className="sm:hidden">{t("demoShort")}</span>
              <span className="hidden sm:inline">{t("demoMode")}</span>
            </span>
          )}
        </Link>
        {showNav && (
          <>
            <nav
              className="hidden items-center gap-0.5 rounded-full bg-paper-deep/80 p-1 whitespace-nowrap text-body ring-1 ring-rule/70 shadow-[0_1px_2px_rgba(46,16,101,0.04)] sm:flex md:absolute md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2"
              aria-label={t("primaryNav")}
            >
              {navLinks.map((link) => (
                <NavLink key={link.href} className="rounded-full px-3 py-1" href={link.href} label={link.label} />
              ))}
            </nav>
            <MobileNav links={navLinks} label={t("menu")} />
          </>
        )}
        <LanguageToggle />
        {showSignOut && (
          <form action={signOut} className="shrink-0">
            <Button
              variant="ghost"
              size="icon"
              type="submit"
              aria-label={t("signOut")}
              title={t("signOut")}
              className="size-9 min-h-9 rounded-full"
            >
              <LogOut className="size-4" aria-hidden />
            </Button>
          </form>
        )}
      </div>
    </header>
  );
}

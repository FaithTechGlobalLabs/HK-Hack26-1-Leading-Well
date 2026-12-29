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
          { href: "/pastor/hub", label: t("hub") },
          { href: "/pastor", label: t("catalog") },
        ]
      : user
        ? [{ href: "/leader", label: t("groups") }]
        : [];
  const navLinks = isOperator ? [...baseLinks, { href: "/ops/pilot", label: t("operations") }] : baseLinks;
  const showNav = navLinks.length > 0;
  const showSignOut = Boolean(user || operator);

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
      <div className="relative mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-1 px-2 py-2 sm:gap-3 sm:px-6">
        <Link
          href="/"
          className="mr-auto flex min-w-0 shrink-0 items-center gap-2 rounded-[8px] text-body font-semibold tracking-[-0.01em] whitespace-nowrap text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span
            aria-hidden
            className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-gradient-to-br from-primary to-[oklch(0.6_0.19_292)] text-primary-foreground shadow-[0_1px_3px_rgba(37,99,235,0.35)]"
          >
            <HeartHandshake className="size-4" />
          </span>
          <span className="sr-only sm:not-sr-only sm:truncate">{t("appName")}</span>
          {repo.kind === "demo" && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-paper-deep px-2 py-0.5 font-sans text-compact leading-none font-medium text-ink-soft ring-1 ring-rule"
              data-testid="demo-badge"
            >
              <span className="size-1.5 rounded-full bg-[oklch(0.7_0.15_75)]" aria-hidden />
              <span className="sm:hidden">{t("demoShort")}</span>
              <span className="hidden sm:inline">{t("demoMode")}</span>
            </span>
          )}
        </Link>
        {showNav && (
          <>
            <nav
              className="hidden items-center gap-0.5 rounded-full bg-paper-deep p-1 whitespace-nowrap text-body ring-1 ring-rule sm:flex md:absolute md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2"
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
              className="size-9 min-h-9 rounded-[8px]"
            >
              <LogOut className="size-4" aria-hidden />
            </Button>
          </form>
        )}
      </div>
    </header>
  );
}

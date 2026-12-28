import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LogOut } from "lucide-react";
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
    <header className="border-b border-rule bg-card">
      <div className="mx-auto flex w-full max-w-[1140px] flex-nowrap items-center gap-1 px-2 py-1.5 sm:gap-3 sm:px-4 sm:py-2">
        <Link
          href="/"
          className="mr-auto flex shrink-0 items-center gap-1.5 rounded-[8px] font-display text-body font-semibold whitespace-nowrap text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-title"
        >
          {t("appName")}
          {repo.kind === "demo" && (
            <span
              className="rounded-[6px] bg-watch-wash px-1.5 py-0.5 font-sans text-compact leading-none font-medium text-ink"
              data-testid="demo-badge"
            >
              <span className="sm:hidden">{t("demoShort")}</span>
              <span className="hidden sm:inline">{t("demoMode")}</span>
            </span>
          )}
        </Link>
        {showNav && (
          <>
            <nav className="hidden items-center gap-2 whitespace-nowrap text-body sm:flex" aria-label={t("primaryNav")}>
              {navLinks.map((link) => (
                <NavLink key={link.href} className="rounded-[6px] px-2 py-1.5 hover:bg-paper-deep" href={link.href} label={link.label} />
              ))}
            </nav>
            <MobileNav links={navLinks} label={t("menu")} />
          </>
        )}
        <LanguageToggle />
        {showSignOut && (
          <form action={signOut} className="shrink-0">
            <Button variant="ghost" size="icon" type="submit" aria-label={t("signOut")} title={t("signOut")}>
              <LogOut className="size-4" aria-hidden />
            </Button>
          </form>
        )}
      </div>
    </header>
  );
}

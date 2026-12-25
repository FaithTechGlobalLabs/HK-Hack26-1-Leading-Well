import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LogOut } from "lucide-react";
import { getRepo } from "@/lib/data";
import { getOperatorSession, isOperatorEmail } from "@/lib/pilot/operator";
import { runtimeMode } from "@/lib/runtime-mode";
import { signOut } from "@/app/auth/actions";
import { LanguageToggle } from "./language-toggle";
import { MobileNav } from "./mobile-nav";
import { NavLink } from "./nav-link";
import { Button } from "./ui/button";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  // Render the header without a session in misconfigured mode so page errors reach app/error.tsx.
  const repo = runtimeMode().kind === "misconfigured" ? null : getRepo();
  const user = repo ? await repo.getCurrentUser() : null;
  const operator = repo ? await getOperatorSession(repo) : null;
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
    <header className="border-b bg-card/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-nowrap items-center gap-1 px-2 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <Link href="/" className="mr-auto flex shrink-0 items-center gap-1.5 rounded-md text-compact font-semibold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-body">
          {t("appName")}
          {repo?.kind === "demo" && (
            <span className="rounded bg-warning/30 px-1.5 py-0.5 text-compact leading-none font-medium" data-testid="demo-badge">
              <span className="sm:hidden">{t("demoShort")}</span>
              <span className="hidden sm:inline">{t("demoMode")}</span>
            </span>
          )}
        </Link>
        {showNav && (
          <>
            <nav className="hidden items-center gap-1 whitespace-nowrap text-body sm:flex" aria-label={t("primaryNav")}>
              {navLinks.map((link) => (
                <NavLink key={link.href} className="rounded-md px-2 py-1.5 hover:bg-muted" href={link.href} label={link.label} />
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

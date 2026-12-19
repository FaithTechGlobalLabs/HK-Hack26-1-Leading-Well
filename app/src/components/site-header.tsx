import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LogOut, Menu } from "lucide-react";
import { getRepo } from "@/lib/data";
import { signOut } from "@/app/auth/actions";
import { LanguageToggle } from "./language-toggle";
import { Button } from "./ui/button";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const repo = getRepo();
  const user = await repo.getCurrentUser();
  const navLinks =
    user?.role === "pastor"
      ? [
          { href: "/pastor/care", label: t("careOverview") },
          { href: "/pastor/hub", label: t("hub") },
          { href: "/pastor", label: t("catalog") },
        ]
      : user
        ? [{ href: "/leader", label: t("groups") }]
        : [];

  return (
    <header className="border-b bg-card/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-nowrap items-center gap-1 px-2 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <Link href="/" className="mr-auto flex shrink-0 items-center gap-1.5 rounded-md text-compact font-semibold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-body">
          {t("appName")}
          {repo.kind === "demo" && (
            <span className="rounded bg-warning/30 px-1.5 py-0.5 text-compact leading-none font-medium" data-testid="demo-badge">
              <span className="sm:hidden">{t("demoShort")}</span>
              <span className="hidden sm:inline">{t("demoMode")}</span>
            </span>
          )}
        </Link>
        {user && (
          <>
            <nav className="hidden items-center gap-1 whitespace-nowrap text-body sm:flex" aria-label={t("appName")}>
              {navLinks.map((link) => (
                <Link key={link.href} className="rounded-md px-2 py-1.5 hover:bg-muted" href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>
            <details className="relative shrink-0 sm:hidden">
              <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-md border bg-card">
                <Menu className="size-4" aria-hidden />
                <span className="sr-only">{t("menu")}</span>
              </summary>
              <nav
                className="absolute right-0 z-20 mt-1 flex min-w-36 flex-col gap-0.5 rounded-lg border bg-card p-1 shadow-md"
                aria-label={t("menu")}
              >
                {navLinks.map((link) => (
                  <Link key={link.href} className="rounded-md px-2 py-1.5 text-body whitespace-nowrap hover:bg-muted" href={link.href}>
                    {link.label}
                  </Link>
                ))}
              </nav>
            </details>
          </>
        )}
        <LanguageToggle />
        {user && (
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

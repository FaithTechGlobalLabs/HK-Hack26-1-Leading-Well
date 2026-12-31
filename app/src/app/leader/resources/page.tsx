import Link from "next/link";
import { redirect } from "next/navigation";
import { Library, SearchX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/page-masthead";
import { getRepo } from "@/lib/data";
import { pageUser } from "@/lib/page-auth";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { getLeaderResourceLibrary, type LeaderResourceCard, type LeaderResourceFilters } from "@/lib/services";
import { isZh, tagLabel } from "@/lib/taxonomy";

const langLabel = (l: string) => (l === "en" ? "English" : l === "zh-Hant" || l === "zh" ? "繁體中文" : l);

export default async function LeaderResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const repo = getRepo();
  const user = await pageUser(repo);
  if (user.role !== "leader" && user.role !== "pastor") redirect("/");
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;

  const sp = await searchParams;
  const param = (key: string) => {
    const v = sp[key];
    return Array.isArray(v) ? v[0] : v;
  };
  const sourceParam = param("source");
  const filters: LeaderResourceFilters = {
    shelf: param("shelf") || undefined,
    q: param("q") || undefined,
    source: sourceParam === "bibleproject" || sourceParam === "rightnow" || sourceParam === "custom" ? sourceParam : undefined,
    browse: param("browse") === "1" ? "1" : undefined,
  };

  const library = await getLeaderResourceLibrary(user, filters, repo);
  const t = await getTranslations("resourceLibrary");
  const locale = await getLocale();
  const zh = isZh(locale);

  const hasTextFilter = filters.browse === "1" || Boolean((filters.q ?? "").trim()) || Boolean(filters.source);
  const visibleShelves = filters.shelf ? library.shelves.filter((s) => s.key === filters.shelf) : library.shelves;
  const renderShelves = !hasTextFilter && visibleShelves.length > 0;
  const renderBrowse = hasTextFilter || visibleShelves.length === 0;

  const sourceLabel = (source: string) =>
    source === "bibleproject" ? "BibleProject" : source === "rightnow" ? "RightNow Media" : t("sourceCustom");

  const renderCard = (card: LeaderResourceCard) => {
    const title = zh && card.title_zh ? card.title_zh : card.title;
    const description = zh && card.description_zh ? card.description_zh : card.description;
    const meta = [
      sourceLabel(card.source),
      t(`formats.${card.format}`),
      t("unitsMinutes", { units: card.units, minutes: card.minutes_per_unit }),
      card.language.map(langLabel).join("/"),
      card.access === "subscription" ? t("subscription") : t("free"),
      ...(card.has_guide ? [t("hasGuide")] : []),
    ].join(" · ");
    return (
      <Card key={card.id} data-testid={`resource-card-${card.id}`} className="flex flex-col">
        <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
          <CardTitle as="h3" className="text-prose leading-snug font-semibold [overflow-wrap:anywhere]">
            <a
              href={card.url}
              target="_blank"
              rel="noreferrer"
              data-testid={`resource-link-${card.id}`}
              className="inline-flex min-h-6 items-center text-ink transition-colors hover:text-primary hover:underline"
            >
              {title}
            </a>
          </CardTitle>
          <CardDescription className="text-compact leading-relaxed [overflow-wrap:anywhere]">{meta}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3 p-4 pt-0 sm:p-5 sm:pt-0">
          {description && <p className="text-body leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{description}</p>}
          {card.tags.length > 0 && (
            <ul className="mt-auto flex flex-wrap items-center gap-1.5" aria-label={t("matchingTags")}>
              {card.tags.map((tag) => (
                <li key={tag} className="rounded-full bg-accent/70 px-2.5 py-0.5 text-compact text-primary">
                  {tagLabel(tag, locale)}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8" data-testid="resource-library">
      <PageMasthead
        back={{ href: user.role === "pastor" ? "/pastor/care" : "/leader", label: t("back") }}
        icon={<Library className="size-5" />}
        title={t("title")}
        lede={t("subtitle")}
      />

      <nav aria-label={t("curatedTitle")} className="flex flex-wrap gap-2" data-testid="resource-shelf-filters">
        <Link
          href="/leader/resources"
          className={buttonVariants({ variant: !filters.shelf && !hasTextFilter ? "secondary" : "outline" })}
          data-testid="resource-shelf-filter-all"
        >
          {t("allShelves")}
        </Link>
        {library.shelves.map((shelf) => (
          <Link
            key={shelf.key}
            href={`/leader/resources?shelf=${shelf.key}`}
            className={buttonVariants({ variant: filters.shelf === shelf.key && !hasTextFilter ? "secondary" : "outline" })}
            aria-current={filters.shelf === shelf.key && !hasTextFilter ? "page" : undefined}
            data-testid={`resource-shelf-filter-${shelf.key}`}
          >
            {t(`shelves.${shelf.key}.title`)}
          </Link>
        ))}
        <Link
          href="/leader/resources?browse=1"
          className={buttonVariants({ variant: filters.browse === "1" && !filters.shelf && !filters.q && !filters.source ? "secondary" : "outline" })}
          data-testid="resource-browse-all"
        >
          {t("browseAll")}
        </Link>
      </nav>

      <form method="get" action="/leader/resources" className="flex flex-col gap-3 rounded-[16px] bg-card p-4 ring-1 ring-rule sm:flex-row sm:flex-wrap sm:items-end">
        {filters.shelf && <input type="hidden" name="shelf" value={filters.shelf} />}
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:min-w-48">
          <Label htmlFor="resource-q">{t("searchLabel")}</Label>
          <Input
            id="resource-q"
            type="search"
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder={t("searchPlaceholder")}
            data-testid="resource-search-input"
          />
        </div>
        <div className="flex w-full flex-col gap-1 sm:w-auto">
          <Label htmlFor="resource-source">{t("sourceLabel")}</Label>
          <Select
            id="resource-source"
            name="source"
            defaultValue={filters.source ?? ""}
            className="w-full sm:w-auto sm:min-w-40"
            data-testid="resource-source-select"
          >
            <option value="">{t("allSources")}</option>
            <option value="bibleproject">BibleProject</option>
            <option value="rightnow">RightNow Media</option>
            <option value="custom">{t("sourceCustom")}</option>
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={buttonVariants({ variant: "secondary" })} data-testid="resource-filter-submit">
            {t("filter")}
          </button>
          <Link href="/leader/resources" className={buttonVariants({ variant: "ghost" })}>
            {t("clear")}
          </Link>
        </div>
      </form>

      {renderShelves && (
        <div className="flex flex-col gap-6">
          {!filters.shelf && (
            <div>
              <h2 className="font-display text-heading font-semibold text-ink">{t("curatedTitle")}</h2>
              <p className="mt-1 text-body text-ink-soft">{t("curatedHint")}</p>
            </div>
          )}
          {visibleShelves.map((shelf) => (
            <section key={shelf.key} className="flex flex-col gap-4" data-testid={`resource-shelf-${shelf.key}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-title font-semibold text-ink">{t(`shelves.${shelf.key}.title`)}</h3>
                  <p className="mt-1 text-body text-ink-soft">{t(`shelves.${shelf.key}.description`)}</p>
                  <p className="mt-1 text-compact text-ink-soft tabular-nums">{t("showing", { n: shelf.totalMatches })}</p>
                </div>
                <Link
                  href={`/leader/resources?browse=1&shelf=${shelf.key}`}
                  className={buttonVariants({ variant: "ghost" })}
                  data-testid={`resource-shelf-browse-all-${shelf.key}`}
                >
                  {t("browseAll")}
                </Link>
              </div>
              <ul className="flex flex-wrap gap-1.5" aria-label={t("matchingTags")}>
                {shelf.tags.map((tag) => (
                  <li key={tag} className="rounded-full bg-accent/60 px-2.5 py-0.5 text-compact text-primary">
                    {tagLabel(tag, locale)}
                  </li>
                ))}
              </ul>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{shelf.items.map(renderCard)}</div>
            </section>
          ))}
        </div>
      )}

      {renderBrowse && (
        <section className="flex flex-col gap-4" data-testid="resource-browse">
          <div>
            <h2 className="font-display text-heading font-semibold text-ink">{t("browseTitle")}</h2>
            <p className="mt-1 text-body text-ink-soft">{filters.shelf ? t("browseShelfHint") : t("browseHint")}</p>
          </div>
          {library.browse.length === 0 ? (
            <div data-testid="resource-empty">
              <EmptyState
                icon={<SearchX className="size-5" />}
                title={t("emptyTitle")}
                hint={t("emptyHint")}
                action={
                  <Link href="/leader/resources?browse=1" className={buttonVariants({ variant: "outline" })}>
                    {t("browseAll")}
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              <p className="text-body text-ink-soft tabular-nums">{t("showing", { n: library.browse.length })}</p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{library.browse.map(renderCard)}</div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionButton, ActionForm } from "@/components/care/action-form";
import { ImportForm } from "@/components/import-form";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/page-masthead";
import { StatStrip } from "@/components/ui/stat-strip";
import { getRepo } from "@/lib/data";
import { pageUser } from "@/lib/page-auth";
import { isZh, tagLabel } from "@/lib/taxonomy";
import { bulkAllowStateAction, updateCatalogEntryStateAction } from "./actions";

const PAGE_SIZE = 50;

type Search = { q?: string; source?: string; status?: string; tags?: string; page?: string };

export default async function PastorPage({ searchParams }: { searchParams: Promise<Search> }) {
  const repo = getRepo();
  const user = await pageUser(repo, "pastor");
  const sp = await searchParams;
  const t = await getTranslations("pastor");
  const locale = await getLocale();
  const zh = isZh(locale);
  const [church, resources, catalog] = await Promise.all([repo.getChurch(user.church_id), repo.listResources(user.church_id), repo.listCatalog(user.church_id)]);
  const entries = new Map(catalog.map((c) => [c.resource_id, c]));

  const q = (sp.q ?? "").trim().toLowerCase();
  const filtered = resources
    .filter((r) => !sp.source || r.source === sp.source)
    .filter((r) => !sp.tags || r.tag_status === sp.tags)
    .filter((r) => {
      if (!sp.status) return true;
      const e = entries.get(r.id);
      return sp.status === "none" ? !e : e?.status === sp.status;
    })
    .filter((r) => !q || `${r.title} ${r.title_zh ?? ""} ${r.description}`.toLowerCase().includes(q))
    .sort((a, b) => a.source.localeCompare(b.source) || a.title.localeCompare(b.title));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, parseInt(sp.page ?? "1", 10) || 1));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const notInCatalog = filtered.filter((r) => !entries.has(r.id));
  const stats = {
    total: resources.length,
    allowed: catalog.filter((c) => c.status === "allowed").length,
    blocked: catalog.filter((c) => c.status === "blocked").length,
    pendingReview: resources.filter((r) => r.tag_status !== "reviewed").length,
  };
  const pageHref = (p: number) => {
    const params = new URLSearchParams(Object.entries({ ...sp, page: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `/pastor?${params}`;
  };

  return (
    <div className="mx-auto flex w-full max-w-[1140px] flex-col gap-6 px-4 py-8">
      <PageMasthead
        title={t("title")}
        lede={t("subtitle")}
        actions={
          <>
            <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/pastor/care">
              {t("careLink")}
            </Link>
            {church && (
              <div className="rounded-[10px] bg-paper-deep px-3.5 py-2 text-body">
                <p className="text-compact text-ink-soft">{church.name}</p>
                <p className="whitespace-nowrap">
                  {t("inviteCode")}: <code className="font-mono font-semibold tabular-nums text-ink" data-testid="invite-code">{church.invite_code}</code>
                </p>
              </div>
            )}
          </>
        }
      />

      <StatStrip
        items={(
          [
            ["total", stats.total],
            ["allowed", stats.allowed],
            ["blocked", stats.blocked],
            ["pendingReview", stats.pendingReview],
          ] as const
        ).map(([k, v]) => ({ label: t(`stats.${k}`), value: v }))}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t("importTitle")}</CardTitle>
          <CardDescription>{t("importHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("catalogTitle")}</CardTitle>
          <CardDescription>{t("catalogHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form className="flex flex-wrap items-center gap-2 border-y border-rule py-3" method="get">
            <Input name="q" defaultValue={sp.q} placeholder={t("search")} className="w-56" aria-label={t("search")} />
            <Select name="source" defaultValue={sp.source ?? ""} className="w-auto min-w-36 max-w-full" aria-label={t("source")}>
              <option value="">{t("allSources")}</option>
              <option value="bibleproject">BibleProject</option>
              <option value="rightnow">RightNow Media</option>
              <option value="custom">{t("sourceCustom")}</option>
            </Select>
            <Select name="status" defaultValue={sp.status ?? ""} className="w-auto min-w-36 max-w-full" aria-label={t("statusLabel")}>
              <option value="">{t("allStatuses")}</option>
              <option value="allowed">{t("status.allowed")}</option>
              <option value="blocked">{t("status.blocked")}</option>
              <option value="none">{t("status.none")}</option>
            </Select>
            <Select name="tags" defaultValue={sp.tags ?? ""} className="w-auto min-w-36 max-w-full" aria-label={t("tagStatusLabel")}>
              <option value="">{t("allTagStatuses")}</option>
              <option value="ai">{t("tagStatus.ai")}</option>
              <option value="pending">{t("tagStatus.pending")}</option>
              <option value="reviewed">{t("tagStatus.reviewed")}</option>
            </Select>
            <Button type="submit" variant="secondary">
              {t("filter")}
            </Button>
            <Link href="/pastor" className={buttonVariants({ variant: "ghost" })}>
              {t("clear")}
            </Link>
          </form>

          {notInCatalog.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-3 text-body">
              <span>{t("notInCatalog", { n: notInCatalog.length })}</span>
              <ActionButton action={bulkAllowStateAction} label={t("allowAll")} variant="outline" size="sm">
                {notInCatalog.slice(0, 500).map((r) => (
                  <input key={r.id} type="hidden" name="ids" value={r.id} />
                ))}
              </ActionButton>
            </div>
          )}

          <p className="text-body text-ink-soft tabular-nums">{t("showing", { n: filtered.length })}</p>

          <div className="defer-render overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("catalogTitle")}>
            <table className="w-full text-compact" data-testid="catalog-table">
              <thead className="bg-paper-deep/50 text-left">
                <tr>
                  <th className="px-3 py-2.5 font-medium">{t("col.resource")}</th>
                  <th className="px-3 py-2.5 font-medium">{t("col.tags")}</th>
                  <th className="px-3 py-2.5 font-medium">{t("col.catalog")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {rows.map((r) => {
                  const e = entries.get(r.id);
                  return (
                    <tr key={r.id} className="align-top transition-colors duration-150 hover:bg-paper-deep/30">
                      <td className="max-w-sm px-3 py-3">
                        <a href={r.url} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                          {zh && r.title_zh ? r.title_zh : r.title}
                        </a>
                        <p className="text-compact text-ink-soft">
                          {r.source === "bibleproject" ? "BibleProject" : r.source === "rightnow" ? "RightNow Media" : t("sourceCustom")} · {r.units}×
                          {r.minutes_per_unit}′ · {r.language.map((l) => (l === "en" ? "English" : l === "zh-Hant" || l === "zh" ? "繁體中文" : l)).join("/")} · {r.access === "subscription" ? t("subscription") : t("free")}
                        </p>
                        {r.url_verified === false && (
                          <p className="mt-1 text-compact text-destructive" data-testid="url-unverified">
                            {t("urlUnverified")}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {r.tags.length > 0 && (
                          <p className="text-compact text-ink-soft">
                            {r.tags
                              .slice(0, 5)
                              .map((tg) => tagLabel(tg.tag, locale))
                              .join(" · ")}
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Badge variant={r.tag_status === "reviewed" ? "success" : "warning"}>{t(`tagStatus.${r.tag_status}`)}</Badge>
                          <Link href={`/pastor/resources/${r.id}`} className="inline-flex min-h-6 items-center text-compact underline">
                            {t("reviewTags")}
                          </Link>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <ActionForm action={updateCatalogEntryStateAction.bind(null, r.id)} className="flex flex-row flex-wrap items-center gap-1.5" submitLabel={e ? t("update") : t("add")} variant="outline" size="sm">
                          <Select name="status" defaultValue={e?.status ?? "allowed"} className="h-10 w-auto min-w-28 max-w-full" aria-label={t("statusLabel")}>
                            <option value="allowed">{t("status.allowed")}</option>
                            <option value="blocked">{t("status.blocked")}</option>
                          </Select>
                          <Input
                            name="priority"
                            type="number"
                            min={0}
                            max={1}
                            step={0.1}
                            defaultValue={e?.priority ?? 0.5}
                            className="h-10 w-20"
                            aria-label={t("priority")}
                            title={t("priority")}
                          />
                          <Input name="notes" defaultValue={e?.notes ?? ""} placeholder={t("notes")} className="h-10 w-40" aria-label={t("notes")} />
                        </ActionForm>
                        {!e && <p className="mt-1 text-compact text-ink-soft">{t("status.none")}</p>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {rows.length === 0 && <p className="text-body text-ink-soft">{t("emptyCatalog")}</p>}

          {pages > 1 && (
            <nav className="flex items-center justify-center gap-2 text-body" aria-label={t("pagination")}>
              {page > 1 && (
                <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={pageHref(page - 1)} aria-label={t("prevPage")}>
                  ←
                </Link>
              )}
              <span>
                {page} / {pages}
              </span>
              {page < pages && (
                <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={pageHref(page + 1)} aria-label={t("nextPage")}>
                  →
                </Link>
              )}
            </nav>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

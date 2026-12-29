import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getLocale, getTranslations } from "next-intl/server";
import { BookOpen, ExternalLink, EyeOff, Sparkles } from "lucide-react";
import { Callout, Tag } from "@openuidev/react-ui";
import { ActionButton, ActionForm } from "@/components/care/action-form";
import { CopyButton } from "@/components/copy-button";
import { Bar } from "@/components/ui/bar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/page-masthead";
import { StatStrip } from "@/components/ui/stat-strip";
import { getRepo, type CatalogResource, type RecommendationRow, type SessionPlanRow } from "@/lib/data";
import { canShowBreakdown, formatShare, MIN_RESPONSES, type GroupNeedProfile, type TagNeed } from "@/lib/engine/needs";
import { projectSeasonResults } from "@/lib/engine/results";
import { SCORE_WEIGHTS } from "@/lib/engine/recommend";
import { pageUser, siteOrigin } from "@/lib/page-auth";
import { AccessError, recomputeNeeds, requireSeason } from "@/lib/services";
import { BIBLE_AREAS, LIVING, PRACTICES, tagLabel } from "@/lib/taxonomy";
import {
  dismissRecommendationStateAction,
  generateRecommendationsStateAction,
  pickRecommendationStateAction,
  rateRecommendationStateAction,
  saveObservationsStateAction,
  setSeasonStatusStateAction,
  updateSeasonWeeksStateAction,
} from "../../actions";

type T = Awaited<ReturnType<typeof getTranslations>>;

export default async function SeasonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = getRepo();
  const user = await pageUser(repo);
  const ctx = await requireSeason(id, repo, user).catch((e) => {
    if (e instanceof AccessError) notFound();
    throw e;
  });
  const { season, group } = ctx;
  const locale = await getLocale();
  const t = await getTranslations("season");
  const tc = await getTranslations("common");

  const responses = await repo.listResponses(id);
  let profileRow = await repo.getNeedProfile(id);
  if (!profileRow || profileRow.profile.n !== responses.length) {
    const profile = await recomputeNeeds(id, repo);
    profileRow = { season_id: id, profile, computed_at: new Date().toISOString() };
  }
  const profile = profileRow.profile;
  const [observations, recs, plans] = await Promise.all([repo.getObservations(id), repo.listRecommendations(id), repo.listSessionPlans(id)]);
  const results = projectSeasonResults(responses, profile, recs);
  const n = results.counts.responses;
  const showBreakdown = canShowBreakdown(n);
  const crisisCount = results.counts.crisis;
  const resourceIds = [...new Set([...results.recommendations.map((r) => r.resource_id), ...plans.map((p) => p.resource_id)])];
  const resources = new Map(
    (await Promise.all(resourceIds.map((rid) => repo.getResource(rid)))).filter((r): r is CatalogResource => !!r).map((r) => [r.id, r]),
  );

  const surveyUrl = `${await siteOrigin()}/s/${season.survey_token}`;
  const qr = await QRCode.toDataURL(surveyUrl, { margin: 1, width: 220 });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8">
      <PageMasthead
        back={{ href: "/leader", label: group.name }}
        icon={<BookOpen className="size-5" />}
        title={season.name}
        lede={
          <>
            <span data-testid="response-count">{t("responsesCount", { n })}</span> · {t("weeks", { n: season.target_weeks })} · {t(`status.${season.status}`)}
          </>
        }
      />

      {crisisCount > 0 && (
        <Callout
          role="alert"
          variant="danger"
          title={t("crisisTitle", { n: crisisCount })}
          description={t("crisisBody")}
          className="rounded-[10px] bg-crisis-wash"
        />
      )}

      {/* Share + status */}
      <Card>
        <CardHeader>
          <CardTitle>{t("shareTitle")}</CardTitle>
          <CardDescription>{t("shareHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 md:flex-row">
          <div className="shrink-0 self-start rounded-[10px] bg-paper-deep p-2 ring-1 ring-rule">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={t("qrAlt")} width={160} height={160} className="rounded-[8px] bg-card dark:invert" />
          </div>
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <code className="max-w-full truncate rounded-[8px] bg-paper-deep px-2 py-1 text-body text-ink" data-testid="survey-url">
                {surveyUrl}
              </code>
              <CopyButton
                value={surveyUrl}
                label={tc("copy")}
                copiedLabel={tc("copied")}
                failedLabel={tc("copyFailed")}
                textareaLabel={tc("copyText")}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {season.status !== "open" && (
                <ActionButton action={setSeasonStatusStateAction.bind(null, id, "open")} label={t("openSurvey")} variant="default" />
              )}
              {season.status === "open" && (
                <ActionButton action={setSeasonStatusStateAction.bind(null, id, "closed")} label={t("closeSurvey")} variant="outline" />
              )}
              <ActionForm
                action={updateSeasonWeeksStateAction.bind(null, id)}
                className="flex flex-row items-center gap-2 rounded-[12px] border border-rule bg-card py-1 pr-1.5 pl-3"
                submitLabel={tc("save")}
                variant="secondary"
                size="sm"
                inline
              >
                <Label htmlFor="weeks" className="text-compact text-ink-soft">
                  {t("targetWeeks")}
                </Label>
                <Input id="weeks" name="weeks" type="number" min={1} max={52} defaultValue={season.target_weeks} className="h-9 w-16 px-2 text-center" />
              </ActionForm>
            </div>
            {season.status === "draft" && <p className="text-body text-ink-soft">{t("draftHint")}</p>}
          </div>
        </CardContent>
      </Card>

      {/* Needs dashboard */}
      <section className="flex flex-col gap-4" aria-labelledby="needs-heading">
        <h2 id="needs-heading" className="font-display text-heading font-semibold tracking-[-0.01em] text-ink">
          {t("needsTitle")}
        </h2>
        {!showBreakdown ? (
          <div className="flex gap-3 rounded-[12px] bg-paper-deep/50 p-6" data-testid="k-guard">
            <EyeOff className="size-5 shrink-0 text-ink-soft" aria-hidden />
            <p className="text-body text-ink-soft">{t("kGuard", { min: MIN_RESPONSES, n })}</p>
          </div>
        ) : (
          <NeedsDashboard profile={results.needs} locale={locale} t={t} />
        )}
        <p className="text-compact text-ink-soft" data-testid="aggregate-note">
          {t("aggregateNote")}
        </p>
      </section>

      {/* Leader observations */}
      <details className="rounded-[12px] border border-rule bg-card p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <summary className="inline-flex min-h-10 cursor-pointer items-center gap-2 py-1 font-display text-title font-semibold text-ink [&::-webkit-details-marker]:hidden">{t("observationsTitle")}<span aria-hidden className="text-compact text-ink-soft">⌄</span></summary>
        <p className="mt-2 text-body text-ink-soft">{t("observationsHint")}</p>
        <ActionForm action={saveObservationsStateAction.bind(null, id)} className="mt-4" submitLabel={t("saveObservations")} variant="secondary">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {observationTags(profile, observations).map((tag) => (
              <label key={tag} className="flex items-center justify-between gap-2 text-body">
                <span>{tagLabel(tag, locale)}</span>
                <Select
                  name={`obs_${tag}`}
                  defaultValue={observations[tag] != null ? String(Math.round(observations[tag] * 4)) : ""}
                  className="h-10 w-36 max-w-full shrink-0"
                >
                  <option value="">{t("obsUnset")}</option>
                  {[0, 1, 2, 3, 4].map((v) => (
                    <option key={v} value={v}>
                      {t(`obs.${v}`)}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
          </div>
        </ActionForm>
      </details>

      {/* Recommendations */}
      <section className="flex flex-col gap-4" aria-labelledby="recs-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="recs-heading" className="font-display text-heading font-semibold text-ink">
            {t("recsTitle")}
          </h2>
          <ActionButton
            action={generateRecommendationsStateAction.bind(null, id)}
            label={
              <>
                <Sparkles className="size-4" aria-hidden />
                {recs.length ? t("regenerate") : t("generate")}
              </>
            }
            pendingLabel={t("generating")}
            disabled={!showBreakdown}
            variant="default"
            size="default"
            testId="generate-recs"
          />
        </div>
        {!showBreakdown && <p className="text-body text-ink-soft">{t("recsNeedResponses", { min: MIN_RESPONSES })}</p>}
        {showBreakdown && recs.length === 0 && (
          <EmptyState
            compact
            icon={<Sparkles className="size-4" />}
            title={t("recsEmpty")}
            tone="bg-[oklch(0.56_0.19_300)] text-white"
          />
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          {results.recommendations.map((rec) => (
            <RecommendationCard key={rec.id} rec={rec} resource={resources.get(rec.resource_id)} n={n} locale={locale} seasonId={id} t={t} />
          ))}
        </div>
      </section>

      {/* Session plans */}
      <section id="plans" className="flex flex-col gap-4" aria-labelledby="plans-heading">
        <h2 id="plans-heading" className="font-display text-heading font-semibold text-ink">
          {t("plansTitle")}
        </h2>
        {plans.length === 0 ? (
          <EmptyState
            compact
            icon={<Sparkles className="size-4" />}
            title={t("plansEmpty")}
          />
        ) : (
          plans.map((p) => <SessionPlanCard key={p.id} plan={p} resource={resources.get(p.resource_id)} tiered={profile.tieredQuestions} t={t} />)
        )}
      </section>
    </div>
  );
}

function observationTags(profile: GroupNeedProfile, obs: Record<string, number>): string[] {
  const top = profile.needs.slice(0, 12).map((x) => x.tag);
  return [...new Set([...top, ...Object.keys(obs)])];
}

function NeedRow({ need, n, locale, t }: { need: TagNeed; n: number; locale: string; t: T }) {
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-body">
        <span className="min-w-0 truncate font-medium text-ink" title={tagLabel(need.tag, locale)}>
          {tagLabel(need.tag, locale)}
        </span>
        <span className="shrink-0 whitespace-nowrap text-compact tabular-nums text-ink-soft">
          {t("needCount", { share: formatShare(need.count, n, locale) })}
          {need.interestCount > 0 && ` · ${t("interestCount", { share: formatShare(need.interestCount, n, locale) })}`}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <Bar
          label={`${tagLabel(need.tag, locale)} ${t("needCount", { share: formatShare(need.count, n, locale) })}`}
          value={need.need}
          tone="primary"
          className="h-2.5"
        />
        {need.interestCount > 0 && (
          <Bar
            label={`${tagLabel(need.tag, locale)} ${t("interestCount", { share: formatShare(need.interestCount, n, locale) })}`}
            value={need.interestShare}
            tone="warning"
            className="h-2"
          />
        )}
      </div>
    </li>
  );
}

function NeedsDashboard({ profile, locale, t }: { profile: GroupNeedProfile; locale: string; t: T }) {
  const n = profile.n;
  const byFamily = (keys: string[], limit: number) => profile.needs.filter((x) => keys.includes(x.tag)).slice(0, limit);
  const families: { title: string; items: TagNeed[] }[] = [
    { title: t("familyBible"), items: byFamily(BIBLE_AREAS, 8) },
    { title: t("familyPractice"), items: byFamily(PRACTICES, 5) },
    { title: t("familyLiving"), items: byFamily(LIVING, 8) },
  ];
  const formats = Object.entries(profile.formatShare).sort((a, b) => b[1] - a[1]);
  const stripItems = [
    { label: t("depthTarget"), value: t(`depth.${profile.depthTarget}`) },
    { label: t("spread"), value: profile.tieredQuestions ? t("spreadWide") : t("spreadNarrow") },
    {
      label: t("formatPref"),
      value: formats.length ? (
        <span className="flex flex-wrap gap-1">
          {formats.map(([f, s]) => (
            <span
              key={f}
              className="inline-flex items-center gap-1 rounded-[6px] bg-accent px-1.5 py-0.5 font-sans text-[11px] leading-4 font-medium text-primary"
            >
              {t(`format.${f}`)}
              <span className="tabular-nums text-ink">{formatShare(Math.round(s * n), n, locale)}</span>
            </span>
          ))}
        </span>
      ) : (
        t("obsUnset")
      ),
    },
    { label: t("prepTime"), value: profile.medianPrepMinutes != null ? t("minutes", { n: profile.medianPrepMinutes }) : t("obsUnset") },
  ];
  return (
    <div className="flex flex-col gap-4" data-testid="needs-dashboard">
      <Card>
        <CardContent className="p-5">
          <StatStrip variant="wells" columns={4} items={stripItems} />
        </CardContent>
      </Card>

      {profile.hiddenNeeds.length > 0 && (
        <Card className="bg-watch-wash/40 ring-1 ring-watch/20" data-testid="hidden-needs">
          <CardHeader>
            <CardTitle>{t("hiddenTitle")}</CardTitle>
            <CardDescription>{t("hiddenHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {Array.from(
              profile.hiddenNeeds.reduce((groups, h) => {
                const list = groups.get(h.reason) ?? [];
                list.push(h);
                groups.set(h.reason, list);
                return groups;
              }, new Map<string, typeof profile.hiddenNeeds>()),
            ).map(([reason, items]) => (
              <div key={reason} className="flex flex-col gap-1.5">
                <p className="text-compact font-semibold text-warning">{t(`hiddenReason.${reason}`)}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {items.slice(0, 8).map((h) => (
                    <li key={h.tag} className="inline-flex">
                      <Tag variant="neutral" size="sm" text={tagLabel(h.tag, locale)} />
                    </li>
                  ))}
                  {items.length > 8 && (
                    <li
                      className="rounded-full px-2 py-1 text-compact tabular-nums text-ink-soft"
                      title={items.slice(8).map((h) => tagLabel(h.tag, locale)).join(" · ")}
                    >
                      +{items.length - 8}
                    </li>
                  )}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="@container overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 border-b border-rule px-5 py-3 text-compact text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-primary" aria-hidden />
            {t("legendNeed")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-warning" aria-hidden />
            {t("legendInterest")}
          </span>
        </div>
        <div className="grid divide-y divide-rule @lg:grid-cols-3 @lg:divide-x @lg:divide-y-0">
          {families.map((f) => (
            <section key={f.title} className="flex flex-col gap-4 p-5">
              <h3 className="font-display text-title font-semibold text-ink">{f.title}</h3>
              <ul className="flex flex-col gap-3">
                {f.items.map((need) => (
                  <NeedRow key={need.tag} need={need} n={n} locale={locale} t={t} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Card>
    </div>
  );
}

function localized(r: CatalogResource, locale: string) {
  const zh = locale.startsWith("zh");
  return { title: (zh && r.title_zh) || r.title, description: (zh && r.description_zh) || r.description };
}

function RecommendationCard({
  rec,
  resource,
  n,
  locale,
  seasonId,
  t,
}: {
  rec: RecommendationRow;
  resource?: CatalogResource;
  n: number;
  locale: string;
  seasonId: string;
  t: T;
}) {
  if (!resource) return null;
  const { title, description } = localized(resource, locale);
  const rationale = (locale.startsWith("zh") ? rec.rationale_zh : rec.rationale_en) ?? rec.rationale_en;
  const b = rec.breakdown;
  const parts: [string, number, number][] = [
    [t("score.coverage"), b.coverage, SCORE_WEIGHTS.coverage],
    [t("score.depthFit"), b.depthFit, SCORE_WEIGHTS.depthFit],
    [t("score.interest"), b.interest, SCORE_WEIGHTS.interest],
    [t("score.priority"), b.priority, SCORE_WEIGHTS.priority],
    [t("score.formatFit"), b.formatFit, SCORE_WEIGHTS.formatFit],
    [t("score.repetition"), b.repetition, -SCORE_WEIGHTS.repetition],
  ];
  const fb = rec.feedback;
  return (
    <Card data-testid="recommendation-card" className={fb?.action === "dismissed" ? "bg-paper-deep/40" : undefined}>
      <CardHeader className="p-5 pb-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-compact text-ink-soft">
          <span>{resource.source === "bibleproject" ? "BibleProject" : resource.source === "rightnow" ? "RightNow Media" : t("custom")}</span>
          {resource.access === "subscription" && <span>{t("subscription")}</span>}
          {fb && <span>{t(`feedback.${fb.action}`)}</span>}
          <span className="ml-auto font-display text-title font-semibold text-ink tabular-nums" aria-label={t("matchScore", { score: Math.round(rec.score * 100) })}>
            {Math.round(rec.score * 100)}
            <span className="font-sans text-compact font-normal text-ink-soft">/100</span>
          </span>
        </div>
        <CardTitle className="mt-1">
          <a href={resource.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
            {title}
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </CardTitle>
        <CardDescription>
          {t("units", { units: resource.units, minutes: resource.minutes_per_unit })} · {t(`depth.${resource.depth}`)} · {t(`format.${resource.format}`)}
          {resource.has_guide && ` · ${t("hasGuide")}`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 p-5 pt-0">
        <p className="text-body text-ink">{description}</p>
        {rationale && <p className="rounded-[10px] bg-steady-wash/70 p-3 text-body text-ink">{rationale}</p>}
        {b.coveredTags.length > 0 && (
          <p className="text-compact text-ink-soft">
            {b.coveredTags
              .slice(0, 5)
              .map((c) => `${tagLabel(c.tag, locale)} ${formatShare(c.count, n, locale)}`)
              .join(" · ")}
          </p>
        )}
        <details className="text-body">
          <summary className="inline-flex min-h-10 cursor-pointer items-center gap-2 py-1 text-ink-soft [&::-webkit-details-marker]:hidden">{t("whyScore")}<span aria-hidden className="text-compact">⌄</span></summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {parts.map(([label, v, w]) => (
              <li key={label} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2 rounded-[8px] bg-paper-deep/40 px-2 py-1">
                <span className="text-compact">{label}</span>
                <Bar label={`${label} ${Math.round(v * 100)}%`} value={v} tone={w < 0 ? "muted" : "primary"} />
                <span className="text-right text-compact text-ink-soft tabular-nums">
                  {w < 0 ? "−" : "×"}
                  {Math.abs(w).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </details>
        {resource.attribution && <p className="text-compact text-ink-soft">{resource.attribution}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            action={pickRecommendationStateAction.bind(null, seasonId, rec.id)}
            label={t("pick")}
            pendingLabel={t("drafting")}
            size="sm"
            testId="pick-rec"
          >
            <input type="hidden" name="locale" value={locale} />
          </ActionButton>
          {fb?.action !== "dismissed" && (
            <ActionButton action={dismissRecommendationStateAction.bind(null, seasonId, rec.id)} label={t("dismiss")} variant="ghost" size="sm" />
          )}
        </div>
        {fb && (
          <ActionForm action={rateRecommendationStateAction.bind(null, seasonId, rec.id)} className="flex flex-row flex-wrap items-end gap-2 border-t border-rule pt-3" submitLabel={t("sendFeedback")} variant="outline" size="sm">
            <Select name="rating" defaultValue={fb.rating ? String(fb.rating) : ""} className="h-10 w-28 max-w-full shrink-0" aria-label={t("rating")}>
              <option value="">{t("rating")}</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {"★".repeat(r)}
                </option>
              ))}
            </Select>
            <Textarea
              name="comment"
              defaultValue={fb.comment ?? ""}
              placeholder={t("commentPlaceholder")}
              aria-label={t("feedbackCommentLabel")}
              className="min-h-9 flex-1 py-1"
              rows={1}
            />
          </ActionForm>
        )}
      </CardContent>
    </Card>
  );
}

function SessionPlanCard({ plan, resource, tiered, t }: { plan: SessionPlanRow; resource?: CatalogResource; tiered: boolean; t: T }) {
  const c = plan.content;
  const tiers = ["beginner", "growing", "mature"] as const;
  return (
    <Card data-testid="session-plan">
      <CardHeader>
        <CardTitle>{c.title}</CardTitle>
        <CardDescription>
          {resource && (
            <a href={resource.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
              {resource.title}
            </a>
          )}
          {" · "}
          {plan.locale === "en" ? "English" : "繁體中文"}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 p-5 pt-0 text-body text-ink md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <PlanBlock title={t("plan.opener")}>{c.opener}</PlanBlock>
          <PlanBlock title={t("plan.scripture")}>
            <ul className="flex flex-col gap-1">
              {c.scripture.map((s) => (
                <li key={s.reference}>
                  <span className="font-medium">{s.reference}</span>: {s.note}
                </li>
              ))}
            </ul>
          </PlanBlock>
          <PlanBlock title={t("plan.application")}>{c.application}</PlanBlock>
          <PlanBlock title={t("plan.prayer")}>{c.prayer_focus}</PlanBlock>
        </div>
        <div className="flex flex-col gap-3">
          <p className="font-display text-title font-semibold text-ink">
            {t("plan.questions")}
            {tiered && <span className="ml-2 font-sans text-compact font-normal text-ink-soft">{t("plan.tieredHint")}</span>}
          </p>
          {tiers.map((tier) => (
            <PlanBlock key={tier} title={t(`plan.${tier}`)}>
              <ol className="list-decimal pl-5">
                {c.questions[tier].map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </PlanBlock>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function PlanBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-body font-semibold text-ink">{title}</p>
      <div>{children}</div>
    </div>
  );
}

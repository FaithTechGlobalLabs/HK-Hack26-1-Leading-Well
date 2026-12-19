import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { SubmitButton } from "@/components/submit-button";
import { getRepo } from "@/lib/data";
import { pageUser } from "@/lib/page-auth";
import { BIBLE_AREAS, LIVING, PRACTICES, isZh, tagLabel } from "@/lib/taxonomy";
import { saveResourceTagsAction } from "../../actions";

export default async function ResourceTagsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = getRepo();
  await pageUser(repo, "pastor");
  const resource = await repo.getResource(id);
  if (!resource) notFound();
  const t = await getTranslations("pastor");
  const tl = await getTranslations("season");
  const locale = await getLocale();
  const current = new Map(resource.tags.map((x) => [x.tag, x.relevance]));
  const families = [
    ["familyBible", BIBLE_AREAS],
    ["familyPractice", PRACTICES],
    ["familyLiving", LIVING],
  ] as const;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <Link href="/pastor" className="inline-flex min-h-6 items-center text-body underline">
        ← {t("backToCatalog")}
      </Link>
      <Card>
        <CardHeader>
          <h1 className="text-heading leading-tight font-semibold">{isZh(locale) && resource.title_zh ? resource.title_zh : resource.title}</h1>
          <CardDescription className="text-prose">{isZh(locale) && resource.description_zh ? resource.description_zh : resource.description}</CardDescription>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-body text-muted-foreground">
            <span>{t(`tagStatus.${resource.tag_status}`)}</span>
            <a href={resource.url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
              {resource.url}
            </a>
          </p>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-body text-muted-foreground">{t("reviewHint")}</p>
          <form action={saveResourceTagsAction.bind(null, resource.id)} className="flex flex-col gap-6" data-testid="tag-review">
            {families.map(([fam, keys]) => (
              <fieldset key={fam}>
                <legend className="mb-2 text-title font-semibold">{tl(fam)}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {keys.map((k) => (
                    <div key={k} className="flex items-center gap-2 rounded-md bg-muted/30 p-2 text-body">
                      <label htmlFor={`tag_${k}`} className="mr-auto flex min-h-11 items-center gap-2">
                        <Checkbox id={`tag_${k}`} name={`tag_${k}`} defaultChecked={current.has(k)} />
                        <span>
                          {tagLabel(k, locale)}
                          {resource.tag_sources?.[k] === "ai" && <span className="ml-1 text-compact text-muted-foreground">(AI)</span>}
                        </span>
                      </label>
                      <input
                        type="range"
                        name={`rel_${k}`}
                        min={0.1}
                        max={1}
                        step={0.1}
                        defaultValue={current.get(k) ?? 0.7}
                        aria-label={`${t("relevance")}: ${tagLabel(k, locale)}`}
                        className="h-6 w-24"
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
            <SubmitButton className="self-start">{t("approveTags")}</SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

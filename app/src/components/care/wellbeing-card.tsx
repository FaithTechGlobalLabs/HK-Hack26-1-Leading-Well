import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LeaderWellbeingData } from "@/lib/care/wellbeing-service";
import { WellbeingCheckin, WellbeingSupportForm, type WellbeingCardModel } from "./wellbeing-form";

export async function LeaderWellbeingCard({
  data,
  groups,
}: {
  data: LeaderWellbeingData;
  groups: { id: string; name: string }[];
}) {
  const t = await getTranslations("wellbeing");
  const model: WellbeingCardModel = {
    consentActive: data.consent.active,
    due: data.due,
    latest: data.latest ? { submittedAt: data.latest.submittedAt, score: data.latest.score } : null,
    trend: data.trend,
    items: data.items,
    options: data.options,
    cadenceDays: data.cadenceDays,
  };

  return (
    <Card data-testid="wellbeing-card">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <WellbeingCheckin model={model} />
        <WellbeingSupportForm groups={groups} />
        <p className="text-compact text-muted-foreground" data-testid="wellbeing-citation">
          {data.citation}
        </p>
      </CardContent>
    </Card>
  );
}

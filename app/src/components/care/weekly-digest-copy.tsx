import { getFormatter, getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/copy-button";
import { formatWeeklyDigestText, type WeeklyDigest } from "@/lib/care/digest";
import { signalLabelKey } from "@/lib/care/text";

export async function WeeklyDigestCopy({
  groups,
}: {
  groups: { groupName: string; digest: WeeklyDigest }[];
}) {
  const t = await getTranslations("leader");
  const tc = await getTranslations("common");
  const tEn = await getTranslations({ locale: "en", namespace: "leader" });
  const tCareEn = await getTranslations({ locale: "en", namespace: "care" });
  const tHubEn = await getTranslations({ locale: "en", namespace: "leaderHub" });
  const formatEn = await getFormatter({ locale: "en" });
  const date = (iso: string) => formatEn.dateTime(new Date(iso), { dateStyle: "medium" });

  const text = formatWeeklyDigestText(groups, date, {
    summaryTitle: tEn("weeklySummaryTitle"),
    range: (start, end) => tEn("weeklyRange", { start, end }),
    empty: tEn("weeklyEmpty"),
    due: (due) => tEn("weeklyDue", { date: due }),
    status: { open: tHubEn("open"), contacted: tHubEn("contacted") },
    supportFallback: tCareEn("kinds.support_request"),
    signal: (code) => tCareEn(signalLabelKey(code)),
  });

  return (
    <CopyButton
      value={text}
      label={t("weeklyCopy")}
      copiedLabel={tc("copied")}
      failedLabel={tc("copyFailed")}
      textareaLabel={tc("copyText")}
      testId="copy-weekly-digest"
    />
  );
}

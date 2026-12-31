import { getFormatter, getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/copy-button";
import { formatWeeklyDigestText, type WeeklyDigest } from "@/lib/care/digest";
import { signalLabelKey } from "@/lib/care/text";
import { siteOrigin } from "@/lib/page-auth";

export async function WeeklyDigestCopy({
  groups,
}: {
  groups: { groupId: string; groupName: string; digest: WeeklyDigest }[];
}) {
  const t = await getTranslations("leader");
  const tc = await getTranslations("common");
  const tCare = await getTranslations("care");
  const tHub = await getTranslations("leaderHub");
  const format = await getFormatter();
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeZone: "Asia/Hong_Kong" });
  const origin = await siteOrigin();

  const text = formatWeeklyDigestText(
    groups,
    date,
    {
      summaryTitle: t("weeklySummaryTitle"),
      range: (start, end) => t("weeklyRange", { start, end }),
      empty: t("weeklyEmpty"),
      due: (due) => t("weeklyDue", { date: due }),
      status: { open: tHub("open"), contacted: tHub("contacted") },
      categories: { follow_up: tCare("kinds.follow_up"), support_request: tCare("kinds.support_request") },
      signal: (code) => tCare(signalLabelKey(code)),
    },
    (groupId) => `${origin}/leader/care/${groupId}`,
  );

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

import type { CareAnalysis, CareLocale, LocalizedText, Signal, SuggestionCode } from "./types";

export function signalLabelKey(code: Signal["code"]): string {
  return `signals.${code}`;
}

export function suggestionLabelKey(code: SuggestionCode): string {
  return `suggestions.${code}`;
}

export function localized(text: LocalizedText, locale: CareLocale): string {
  return locale === "en" ? text.en : text.zh;
}

export function defaultCareRecordTitle(
  kind: "care_note" | "follow_up",
  locale: CareLocale,
  nowIso: string,
): string {
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-HK" : "zh-Hant-HK", {
    timeZone: "Asia/Hong_Kong",
    dateStyle: "medium",
  }).format(new Date(nowIso));
  const templates: Record<"care_note" | "follow_up", LocalizedText> = {
    care_note: { en: `Care note (${date})`, zh: `關懷記錄（${date}）` },
    follow_up: { en: `Follow-up (${date})`, zh: `跟進事項（${date}）` },
  };
  return localized(templates[kind], locale);
}

const SIGNAL_SCRIPT_KEY: Record<Signal["code"], string> = {
  crisis: "outreachScript.signal.crisis",
  support_request: "outreachScript.signal.support_request",
  prayer_concern: "outreachScript.signal.prayer_concern",
  contact_request: "outreachScript.signal.contact_request",
  prayer_watch: "outreachScript.signal.prayer_watch",
  low_trend: "outreachScript.signal.low_trend",
  leader_capacity: "outreachScript.signal.leader_capacity",
  attendance_drop: "outreachScript.signal.attendance_drop",
  overdue_follow_ups: "outreachScript.signal.overdue_follow_ups",
};

export function outreachScriptKey(
  target: { kind: "follow_up" } | { kind: "support_request" } | { kind: "signal"; code: Signal["code"] },
): string {
  if (target.kind === "follow_up") return "outreachScript.followUp";
  if (target.kind === "support_request") return "outreachScript.supportRequest";
  return SIGNAL_SCRIPT_KEY[target.code];
}

export function buildCareSummary(
  input: Pick<CareAnalysis, "severity" | "signals" | "stats">,
): LocalizedText {
  const en: string[] = [];
  const zh: string[] = [];
  const hasCheckins = input.stats.checkins > 0;

  for (const signal of input.signals) {
    switch (signal.code) {
      case "crisis":
        en.push("A recent check-in or prayer raised a safety concern. Please follow up with care today.");
        zh.push("最近的簽到或代禱反映出安全關注，請今日內以關懷跟進。");
        break;
      case "support_request":
        en.push("A group leader has asked for support in the last 14 days.");
        zh.push("有小組組長在過去 14 日內請求支援。");
        break;
      case "prayer_concern":
        en.push(`${signal.count} prayer${signal.count === 1 ? "" : "s"} raised a concern-level pastoral need in the last 14 days.`);
        zh.push(`過去 14 日有 ${signal.count} 項代禱反映需要關注的牧養需要。`);
        break;
      case "contact_request":
        en.push("A member asked their leader to reach out.");
        zh.push("有組員希望組長主動聯絡。");
        break;
      case "prayer_watch":
        en.push(`${signal.count} prayer${signal.count === 1 ? "" : "s"} is worth watching in the last 14 days.`);
        zh.push(`過去 14 日有 ${signal.count} 項代禱值得留意。`);
        break;
      case "low_trend": {
        const lowCount = Math.round(signal.lowRatio * signal.recentCount);
        const priorEn = signal.priorAvg != null ? ` (was ${signal.priorAvg.toFixed(1)})` : "";
        const priorZh = signal.priorAvg != null ? `（之前為 ${signal.priorAvg.toFixed(1)}）` : "";
        en.push(`${lowCount} of ${signal.recentCount} recent check-ins are low and the group average is ${signal.recentAvg.toFixed(1)}${priorEn}.`);
        zh.push(`最近 ${signal.recentCount} 次簽到中有 ${lowCount} 次偏低，平均分為 ${signal.recentAvg.toFixed(1)}${priorZh}。`);
        break;
      }
      case "leader_capacity":
        en.push("Leader capacity has been low in recent check-ins.");
        zh.push("組長近期的精神狀態偏低。");
        break;
      case "attendance_drop":
        en.push(`Attendance dropped ${Math.round(signal.dropPct * 100)}% over the last two gatherings.`);
        zh.push(`最近兩次聚會出席人數下跌 ${Math.round(signal.dropPct * 100)}%。`);
        break;
      case "overdue_follow_ups":
        en.push(`${signal.count} follow-up${signal.count === 1 ? " is" : "s are"} overdue.`);
        zh.push(`有 ${signal.count} 項跟進已逾期。`);
        break;
    }
  }

  if (!input.signals.length) {
    if (hasCheckins) {
      en.push("No early-warning signals in the last 28 days. Keep checking in.");
      zh.push("過去 28 日暫無預警訊號，請繼續關心組員。");
    } else {
      en.push("No check-ins yet. Share the care link to start hearing from your group.");
      zh.push("仍未收到簽到。分享關顧連結，開始聆聽組員的心聲。");
    }
  }

  return { en: en.join(" "), zh: zh.join(" ") };
}

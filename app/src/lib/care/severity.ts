import { keywordCrisis } from "../engine/pii";
import type { PrayerSeverityOrNone } from "./types";

const RANK: Record<PrayerSeverityOrNone, number> = { none: 0, watch: 1, concern: 2, crisis: 3 };

export function maxPrayerSeverity(a: PrayerSeverityOrNone, b: PrayerSeverityOrNone): PrayerSeverityOrNone {
  return RANK[a] >= RANK[b] ? a : b;
}

export function normalizePrayerSeverity(value: unknown): PrayerSeverityOrNone {
  return value === "watch" || value === "concern" || value === "crisis" ? value : "none";
}

const CONCERN_PATTERNS: RegExp[] = [
  /\b(hopeless(ness)?|despair|desperate|desperation|depress(ed|ion|ing)?|panic(ked|king)?|breakdown|burn(ed|t)?[\s-]?out|can'?t\s+cope|can\s*not\s+cope|unable\s+to\s+cope|overwhelm(ed|ing)?|grief|grieving|bereav(ed|ing)|mourning|self[\s-]?harm|suicid\w*)\b/i,
  /\b(hospital(ized|ised)?|surgery|operation|diagnos(is|ed)|cancer|tumou?r|terminal\s+illness|critically\s+ill|intensive\s+care|icu|stroke|heart\s+attack|miscarriage)\b/i,
  /\b(addict(ed|ion)?|alcoholi[cs]|drug\s+abuse|abusive|abused)\b/i,
  /絕望|崩潰|抑鬱|憂鬱|焦慮症|恐慌|無助|撐唔住|頂唔順|承受唔到|想放棄|走投無路|住院|入院|手術|癌症|重病|病危|離世|過身|喪親|哀傷|創傷|家暴|虐待|壓力爆煲|自殘|輕生/,
];

const WATCH_PATTERNS: RegExp[] = [
  /\b(lonely|loneliness|alone|isolat(ed|ion)|doubt(ing|s)?|worry|worried|worries|stress(ed|ful)?|weary|tired|exhausted|discouraged|sad(ness)?|downcast|struggl(ing|e)|hard\s+time|difficult\s+time|pressure|anxious|anxiety|fear(s|ful)?|afraid|scared|confused|lost|restless|sleepless|insomnia)\b/i,
  /\b(sick|illness|unwell|pain|hurting|conflict|rejected|broken\s+relationship)\b/i,
  /孤單|孤獨|寂寞|懷疑|疑惑|信心不足|擔心|憂慮|壓力|緊張|失眠|疲累|疲倦|失落|難過|唔開心|沮喪|迷惘|困惑|困難|艱難|無力|灰心|掛住|掛念|懼怕|害怕|恐懼|驚慌|好驚|生病|疾病|病咗|衝突|關係破裂|被拒絕/,
];

/**
 * Deterministic bilingual severity floor for prayer free text. Runs on the original text before scrubbing;
 * crisis keywords always win and can only raise a tier, never lower it.
 */
export function keywordSeverity(text: string): PrayerSeverityOrNone {
  const value = text ?? "";
  if (!value.trim()) return "none";
  if (keywordCrisis(value)) return "crisis";
  if (CONCERN_PATTERNS.some((p) => p.test(value))) return "concern";
  if (WATCH_PATTERNS.some((p) => p.test(value))) return "watch";
  return "none";
}

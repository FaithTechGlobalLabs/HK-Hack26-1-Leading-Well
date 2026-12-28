export const PILOT_CONSENT_VERSION = "2026-12-pilot-1";

export type ConsentLocale = "en" | "zh";

export interface ConsentCopy {
  title: string;
  intro: string;
  data: string;
  visibility: string;
  scorecard: string;
  accept: string;
  accepted: string;
  member: string;
}

export const CONSENT_COPY: Record<ConsentLocale, ConsentCopy> = {
  en: {
    title: "Pilot privacy notice",
    intro: "Leading Well is running a short pilot with participating churches. This notice explains what we collect and who can see it.",
    data: "We collect survey answers, check-ins, prayer requests, care notes, follow-ups and records that link data, which you or your church team enter, plus the consent version and time you accepted it. An anonymous browser reference stored on this device supports prayer reactions and seen counts without identifying you.",
    visibility: "Members see group-visible prayers only. Leaders see their own group's care records and safety alerts with personal details hidden. Pastors see their own church's shared records. Anonymous crisis check-ins stay a flag only.",
    scorecard: "The care scorecard uses group and church totals only. It shows response counts, 48-hour contact rates, weekly check-in and prayer activity, and leader survey totals. It never shows member names, prayer bodies or free text.",
    accept: "Accept and continue",
    accepted: "Consent recorded for this pilot version.",
    member: "I have read the pilot privacy notice and consent to this prayer or check-in being stored and shared under the rules above.",
  },
  zh: {
    title: "試行私隱通知",
    intro: "Leading Well 正與參與教會進行短期試行。本通知說明我們收集甚麼資料，以及誰可以查看。",
    data: "我們會收集你或教會團隊輸入的問卷答案、近況簽到、代禱事項、關顧記錄、跟進事項及連結資料的記錄，以及你接受同意書的版本和時間。此裝置亦會儲存一個匿名瀏覽器參考碼，只用作代禱回應及已看次數，不會識別你的身份。",
    visibility: "組員只會看到小組公開的代禱事項。組長會看到自己小組的關顧記錄及已隱藏個人資料的安全提示。牧者會看到自己教會中已分享的記錄。匿名危機簽到只會顯示為提示。",
    scorecard: "關顧評分表只使用小組及教會整體數字，顯示回應數目、48 小時聯絡率、每週簽到及代禱活動，以及組長問卷總計。不會顯示組員姓名、禱文內容或自由文字。",
    accept: "接受並繼續",
    accepted: "已記錄此試行版本的同意。",
    member: "我已閱讀試行私隱通知，並同意此代禱事項或近況簽到按上述規則儲存及分享。",
  },
};

export const CONSENT_KEYS: (keyof ConsentCopy)[] = [
  "title",
  "intro",
  "data",
  "visibility",
  "scorecard",
  "accept",
  "accepted",
  "member",
];

export function consentLocale(locale: string): ConsentLocale {
  return locale.startsWith("zh") ? "zh" : "en";
}

export function copyFor(locale: string): ConsentCopy {
  return CONSENT_COPY[consentLocale(locale)];
}

export function hasAcceptedConsent(acceptedVersion: string | null | undefined, version = PILOT_CONSENT_VERSION): boolean {
  return acceptedVersion === version;
}

export function consentRequired(acceptedVersion: string | null | undefined, version = PILOT_CONSENT_VERSION): boolean {
  return !hasAcceptedConsent(acceptedVersion, version);
}

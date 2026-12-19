import { cookies, headers } from "next/headers";
import { hasLocale } from "next-intl";
import type { Locale } from "@/lib/data/types";

export const LOCALES = ["en", "zh-Hant"] as const satisfies readonly Locale[];
export const LOCALE_COOKIE = "locale";

export function isSupportedLocale(v: unknown): v is Locale {
  return hasLocale(LOCALES, v);
}

export function localeFromCookie(v: string | null | undefined): Locale | null {
  return isSupportedLocale(v) ? v : null;
}

/** Resolve an Accept-Language tag (e.g. zh-HK -> zh-Hant, en-GB -> en) to a supported locale. */
export function normaliseLocale(v: string | null | undefined): Locale | null {
  if (!v) return null;
  const tag = v.trim();
  if (!tag) return null;
  if (isSupportedLocale(tag)) return tag;
  const base = tag.toLowerCase().split(/[-_]/)[0];
  if (base === "en") return "en";
  if (base === "zh") return "zh-Hant";
  return null;
}

export function localeFromAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  for (const part of header.split(",")) {
    const locale = normaliseLocale(part.split(";")[0]);
    if (locale) return locale;
  }
  return null;
}

/** Locale from a validated cookie, then Accept-Language, else English. */
export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const fromCookie = localeFromCookie(c);
  if (fromCookie) return fromCookie;
  return localeFromAcceptLanguage((await headers()).get("accept-language")) ?? "en";
}

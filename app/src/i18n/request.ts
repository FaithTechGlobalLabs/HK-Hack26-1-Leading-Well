import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { getLocale, LOCALES } from "./locale";

export default getRequestConfig(async ({ locale: requestedLocale }) => {
  const requested = requestedLocale ?? (await getLocale());
  const locale = hasLocale(LOCALES, requested) ? requested : "en";
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "Asia/Hong_Kong",
  };
});

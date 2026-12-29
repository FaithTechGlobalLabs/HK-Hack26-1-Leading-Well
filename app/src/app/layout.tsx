import type { Metadata } from "next";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { OpenUIProvider } from "@/components/openui-provider";
import { SiteHeader } from "@/components/site-header";
import { body, display } from "./fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("appName"), description: t("tagline"), other: { "text-scale": "scale" } };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  const t = await getTranslations("nav");
  return (
    <html lang={locale} className={`${body.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <OpenUIProvider>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-[8px] focus:bg-card focus:px-3 focus:py-2 focus:text-body focus:shadow-[0_2px_8px_rgba(16,24,40,.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t("skipToContent")}
          </a>
          <SiteHeader />
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            {children}
          </main>
          <footer className="mt-8 border-t border-rule bg-card">
            <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-compact text-ink-soft sm:px-6">
              <span>{t("helpHint")}</span>
              <Link href="/privacy" className="rounded-sm underline underline-offset-4 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                {t("privacy")}
              </Link>
            </div>
          </footer>
        </NextIntlClientProvider>
        </OpenUIProvider>
      </body>
    </html>
  );
}

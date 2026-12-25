"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { RUNTIME_CONFIG_DIGEST, RuntimeConfigError } from "@/lib/runtime-mode";

function isRuntimeConfigError(error: Error & { digest?: string }): boolean {
  return (
    error instanceof RuntimeConfigError ||
    error.name === "RuntimeConfigError" ||
    error.digest === RUNTIME_CONFIG_DIGEST ||
    error.message.includes("NEXT_PUBLIC_SUPABASE_URL")
  );
}

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors");
  const config = isRuntimeConfigError(error);
  return (
    <div role="alert" className="mx-auto flex max-w-2xl flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-display font-bold tracking-tight">{config ? t("configTitle") : t("title")}</h1>
      <p className="text-prose text-muted-foreground">{config ? t("configBody") : t("body")}</p>
      <Button type="button" onClick={reset}>
        {t("retry")}
      </Button>
    </div>
  );
}

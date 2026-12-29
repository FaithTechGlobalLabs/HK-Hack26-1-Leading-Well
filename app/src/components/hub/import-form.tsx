"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { importConnectorAction, type ImportState } from "@/app/pastor/care/actions";
import { SubmitButton } from "@/components/submit-button";
import { Label, Textarea } from "@/components/ui/input";

export function HubImportForm({ connectorId }: { connectorId: string }) {
  const t = useTranslations("hub");
  const router = useRouter();
  const [state, action] = useActionState<ImportState, FormData>(importConnectorAction, {});
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const lastImported = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (state.imported !== undefined && state.imported !== lastImported.current) {
      lastImported.current = state.imported;
      router.refresh();
    }
  }, [state.imported, router]);

  return (
    <form action={action} className="flex flex-col gap-3" data-testid={`hub-import-${connectorId}`}>
      <input type="hidden" name="connector" value={connectorId} />
      <div className="flex flex-col gap-1">
        <Label htmlFor={`file-${connectorId}`}>{t("fileLabel")}</Label>
        <label
          htmlFor={`file-${connectorId}`}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-dashed border-ink-soft/30 bg-paper-deep/50 px-3 text-body transition-colors hover:border-primary/40 hover:bg-accent/50 focus-within:ring-2 focus-within:ring-primary"
        >
          <Upload className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="shrink-0 font-medium text-primary">{t("chooseFile")}</span>
          <span className="min-w-0 truncate text-compact text-ink-soft">{fileName ?? t("noFileChosen")}</span>
          <input
            id={`file-${connectorId}`}
            name="file"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
          />
        </label>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`csv-${connectorId}`}>{t("pasteLabel")}</Label>
        <Textarea
          id={`csv-${connectorId}`}
          name="csv"
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          rows={2}
          className="min-h-16 flex-1 font-mono text-compact"
          placeholder={t("pastePlaceholder")}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton variant="secondary" pendingText={t("importing")} data-testid={`hub-import-submit-${connectorId}`}>
          {t("import")}
        </SubmitButton>
        {state.imported !== undefined && (
          <p
            role="status"
            className="rounded-[8px] bg-steady-wash px-3 py-2 text-body text-primary ring-1 ring-primary/20"
            data-testid="import-result"
          >
            {t("importResult", { imported: state.imported, skipped: state.skipped ?? 0 })}
          </p>
        )}
      </div>
      {state.error && (
        <p role="alert" className="text-body text-destructive">
          {t(`formErrors.${state.error}`)}
        </p>
      )}
      {!!state.errors?.length && (
        <ul role="alert" className="list-disc pl-5 text-body text-destructive">
          {state.errors.slice(0, 10).map((e, i) => (
            <li key={`${e.row}-${e.column ?? ""}-${i}`}>
              {t("rowError", { row: e.row, code: t(`errors.${e.code}`) })}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

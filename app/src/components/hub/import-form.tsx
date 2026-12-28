"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { importConnectorAction, type ImportState } from "@/app/pastor/care/actions";
import { SubmitButton } from "@/components/submit-button";
import { Input, Label, Textarea } from "@/components/ui/input";

export function HubImportForm({ connectorId, sample }: { connectorId: string; sample: string }) {
  const t = useTranslations("hub");
  const router = useRouter();
  const [state, action] = useActionState<ImportState, FormData>(importConnectorAction, {});
  const [csv, setCsv] = useState("");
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
        <Input
          id={`file-${connectorId}`}
          name="file"
          type="file"
          accept=".csv,text/csv"
          className="h-auto py-1.5 file:mr-3 file:cursor-pointer file:rounded-[8px] file:border-0 file:bg-paper-deep file:px-3 file:py-1.5 file:text-compact file:font-medium file:text-ink"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`csv-${connectorId}`}>{t("pasteLabel")}</Label>
        <Textarea
          id={`csv-${connectorId}`}
          name="csv"
          rows={3}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          className="min-h-20 font-mono text-compact"
          placeholder={sample}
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

"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { importCsvAction, type ImportState } from "@/app/pastor/actions";
import { SubmitButton } from "@/components/submit-button";
import { Label, Select, Textarea } from "@/components/ui/input";

export function ImportForm() {
  const t = useTranslations("pastor");
  const localizeError = (raw: string) => {
    let m = raw.match(/^Row (\d+): title and url are required$/);
    if (m) return t("csvErrors.missingFields", { row: m[1] });
    m = raw.match(/^Row (\d+): url must start with http\(s\):\/\/$/);
    if (m) return t("csvErrors.invalidUrl", { row: m[1] });
    if (raw === "File is too large (max 512 KB).") return t("csvErrors.tooLarge");
    if (raw === "Paste CSV text or choose a file.") return t("csvErrors.empty");
    m = raw.match(/^Too many rows \(max (\d+)\)\.$/);
    if (m) return t("csvErrors.tooMany", { max: m[1] });
    return t("csvErrors.generic");
  };
  const [state, action] = useActionState<ImportState, FormData>(importCsvAction, {});
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none">
          <Label htmlFor="csv-file">{t("csvFile")}</Label>
          <label
            htmlFor="csv-file"
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-dashed border-ink-soft/30 bg-paper-deep/50 px-3 text-body transition-colors hover:border-primary/40 hover:bg-accent/50 focus-within:ring-2 focus-within:ring-primary"
          >
            <Upload className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="shrink-0 font-medium text-primary">{t("chooseCsvFile")}</span>
            <span className="min-w-0 truncate text-compact text-ink-soft">{fileName ?? t("noFileChosen")}</span>
            <input
              id="csv-file"
              name="file"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            />
          </label>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="csv-source">{t("source")}</Label>
          <Select id="csv-source" name="source" defaultValue="rightnow" className="w-auto min-w-36 max-w-full">
            <option value="rightnow">RightNow Media</option>
            <option value="custom">{t("sourceCustom")}</option>
          </Select>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="csv-text">{t("csvPaste")}</Label>
        <Textarea
          id="csv-text"
          name="csv"
          rows={4}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          className="font-mono text-compact"
          placeholder="external_id,title,title_zh,description,..."
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingText={t("importing")}>{t("import")}</SubmitButton>
        <a className="text-body underline" href="/pastor/template.csv" download>
          {t("downloadTemplate")}
        </a>
      </div>
      {state.imported !== undefined && (
        <p role="status" className="text-body text-success" data-testid="import-result">
          {t("imported", { n: state.imported })}
        </p>
      )}
      {!!state.errors?.length && (
        <ul role="alert" className="list-disc pl-5 text-body text-destructive">
          {state.errors.slice(0, 10).map((e) => (
            <li key={e}>{localizeError(e)}</li>
          ))}
        </ul>
      )}
    </form>
  );
}

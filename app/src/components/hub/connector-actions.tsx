"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  importConnectorAction,
  previewConnectorAction,
  type ConnectorImportState,
  type ConnectorPreviewState,
} from "@/app/pastor/hub/actions";
import { Button } from "@/components/ui/button";
import type { SourceId } from "@/lib/connectors/types";

export function ConnectorActions({ source }: { source: SourceId }) {
  const t = useTranslations("hub");
  const router = useRouter();
  const [previewState, previewAction, previewPending] = useActionState<ConnectorPreviewState, FormData>(
    previewConnectorAction,
    {},
  );
  const [importState, importAction, importPending] = useActionState<ConnectorImportState, FormData>(
    importConnectorAction,
    {},
  );
  const lastRunId = useRef<string | null>(null);

  useEffect(() => {
    const runId = importState.result?.runId;
    if (!runId || runId === lastRunId.current) return;
    lastRunId.current = runId;
    router.refresh();
  }, [importState.result, router]);

  const preview = previewState.preview;
  const result = importState.result;
  const hasSample = !!preview && (preview.sample.people.length > 0 || preview.sample.groups.length > 0 || preview.sample.signups.length > 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <form action={previewAction}>
          <input type="hidden" name="source" value={source} />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={previewPending}
            aria-busy={previewPending}
            data-testid={`connector-preview-${source}`}
          >
            {previewPending ? t("connectorPreviewing") : t("connectorPreview")}
          </Button>
        </form>
        <form action={importAction}>
          <input type="hidden" name="source" value={source} />
          <Button
            type="submit"
            size="sm"
            disabled={importPending}
            aria-busy={importPending}
            data-testid={`connector-import-${source}`}
          >
            {importPending ? t("connectorImporting") : t("connectorImportSample")}
          </Button>
        </form>
      </div>

      {previewState.error && (
        <p role="alert" className="text-body text-destructive" data-testid={`connector-preview-error-${source}`}>
          {t(`connectorErrors.${previewState.error}`)}
        </p>
      )}

      {preview && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3 text-compact"
          data-testid={`connector-preview-result-${source}`}
        >
          <ul className="flex flex-wrap gap-x-4 gap-y-1 font-medium">
            <li>{t("connectorCountsPeople", { count: preview.counts.people })}</li>
            <li>{t("connectorCountsGroups", { count: preview.counts.groups })}</li>
            <li>{t("connectorCountsMemberships", { count: preview.counts.memberships })}</li>
            <li>{t("connectorCountsSignups", { count: preview.counts.signups })}</li>
          </ul>
          <p>
            {t("connectorNewCounts", {
              people: preview.newCounts.people,
              groups: preview.newCounts.groups,
              memberships: preview.newCounts.memberships,
              signups: preview.newCounts.signups,
            })}
          </p>
          <p className="text-muted-foreground">
            {t("connectorDuplicateCounts", {
              people: preview.duplicateCounts.people,
              groups: preview.duplicateCounts.groups,
              memberships: preview.duplicateCounts.memberships,
              signups: preview.duplicateCounts.signups,
            })}
          </p>
          {hasSample && (
            <div className="flex flex-col gap-1">
              <p className="font-medium">{t("connectorSampleTitle")}</p>
              {preview.sample.people.length > 0 && (
                <div>
                  <p className="text-muted-foreground">{t("connectorSamplePeople")}</p>
                  <ul className="list-disc pl-5">
                    {preview.sample.people.map((person) => (
                      <li key={person.externalId}>
                        {[person.fullName, person.email, person.ministry].filter(Boolean).join(" · ")}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {preview.sample.groups.length > 0 && (
                <div>
                  <p className="text-muted-foreground">{t("connectorSampleGroups")}</p>
                  <ul className="list-disc pl-5">
                    {preview.sample.groups.map((group) => (
                      <li key={group.externalId}>
                        {[group.name, group.ministry, group.leaderName].filter(Boolean).join(" · ")}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {preview.sample.signups.length > 0 && (
                <div>
                  <p className="text-muted-foreground">{t("connectorSampleSignups")}</p>
                  <ul className="list-disc pl-5">
                    {preview.sample.signups.map((signup) => (
                      <li key={signup.externalId}>
                        {[signup.personName, signup.formName, signup.ministry].filter(Boolean).join(" · ")}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {preview.warnings.length > 0 && (
            <div>
              <p className="font-medium">{t("connectorWarningsTitle")}</p>
              <ul className="list-disc pl-5 text-destructive">
                {preview.warnings.map((warning, index) => (
                  <li key={`${index}-${warning}`}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {importState.error && (
        <p role="alert" className="text-body text-destructive" data-testid={`connector-error-${source}`}>
          {t(`connectorErrors.${importState.error}`)}
        </p>
      )}

      {result && (
        <p role="status" className="text-body text-success" data-testid={`connector-result-${source}`}>
          {t("connectorImportResult", {
            people: result.imported.people,
            groups: result.imported.groups,
            memberships: result.imported.memberships,
            signups: result.imported.signups,
            skippedPeople: result.skippedDuplicates.people,
            skippedGroups: result.skippedDuplicates.groups,
            skippedMemberships: result.skippedDuplicates.memberships,
            skippedSignups: result.skippedDuplicates.signups,
          })}
        </p>
      )}
    </div>
  );
}

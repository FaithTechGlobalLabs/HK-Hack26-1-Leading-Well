import { getFormatter, getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CONNECTOR_ADAPTERS } from "@/lib/connectors/adapters";
import type { ConnectorSourceStatus } from "@/lib/connectors/types";
import { ConnectorActions } from "./connector-actions";

/** Shared sample connector cards for the pastor hub and the demo onboarding step. */
export async function ConnectorSetup({
  sources,
  unavailable = false,
}: {
  sources: ConnectorSourceStatus[];
  unavailable?: boolean;
}) {
  const t = await getTranslations("hub");
  const format = await getFormatter();

  return (
    <>
      {CONNECTOR_ADAPTERS.map((adapter) => {
        const status = sources.find((s) => s.source === adapter.id);
        const lastRunAt = status?.lastRunAt ?? null;
        return (
          <Card key={adapter.id} data-testid={`connector-${adapter.id}`}>
            <CardHeader>
              <CardTitle>{t(`connectors.${adapter.id}.label`)}</CardTitle>
              <CardDescription>{t(`connectors.${adapter.id}.hint`)}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p
                className="flex flex-wrap items-center gap-x-2 text-compact text-muted-foreground"
                data-testid={`connector-status-${adapter.id}`}
              >
                <span className={status?.connectedAt ? "font-medium text-success" : undefined}>
                  {status?.connectedAt ? t("connectorStatusConnected") : t("connectorStatusDisconnected")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {lastRunAt
                    ? t("connectorLastImport", {
                        date: format.dateTime(new Date(lastRunAt), { dateStyle: "medium", timeStyle: "short" }),
                      })
                    : t("connectorNeverImported")}
                </span>
              </p>
              {unavailable && <p className="text-compact text-muted-foreground">{t("connectorDemoOnly")}</p>}
              <ConnectorActions source={adapter.id} />
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}

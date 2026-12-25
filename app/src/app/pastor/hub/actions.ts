"use server";

import { revalidatePath } from "next/cache";
import { CONNECTOR_ADAPTERS } from "@/lib/connectors/adapters";
import type { ConnectorImportResult, ConnectorPreview, SourceId } from "@/lib/connectors/types";
import { getRepo } from "@/lib/data";
import { AccessError, requireUser } from "@/lib/services";

export type ConnectorActionError = "demo_only" | "forbidden" | "invalid_source" | "unavailable";

export interface ConnectorPreviewState {
  preview?: ConnectorPreview;
  error?: ConnectorActionError;
}

export interface ConnectorImportState {
  result?: ConnectorImportResult;
  error?: ConnectorActionError;
}

async function requirePastor() {
  const repo = getRepo();
  const user = await requireUser(repo);
  if (user.role !== "pastor") throw new AccessError("Pastor role required");
  return { repo, user };
}

function parseSource(value: FormDataEntryValue | null): SourceId | null {
  return CONNECTOR_ADAPTERS.find((adapter) => adapter.id === value)?.id ?? null;
}

function actionError(error: unknown): ConnectorActionError {
  return error instanceof AccessError ? "forbidden" : "unavailable";
}

export async function previewConnectorAction(_prev: ConnectorPreviewState, form: FormData): Promise<ConnectorPreviewState> {
  try {
    const { repo } = await requirePastor();
    if (!repo.connectors) return { error: "demo_only" };
    const source = parseSource(form.get("source"));
    if (!source) return { error: "invalid_source" };
    return { preview: await repo.connectors.preview(source) };
  } catch (error) {
    return { error: actionError(error) };
  }
}

export async function importConnectorAction(_prev: ConnectorImportState, form: FormData): Promise<ConnectorImportState> {
  try {
    const { repo } = await requirePastor();
    if (!repo.connectors) return { error: "demo_only" };
    const source = parseSource(form.get("source"));
    if (!source) return { error: "invalid_source" };
    const result = await repo.connectors.importSample(source);
    revalidatePath("/pastor/hub");
    revalidatePath("/onboarding");
    return { result };
  } catch (error) {
    return { error: actionError(error) };
  }
}

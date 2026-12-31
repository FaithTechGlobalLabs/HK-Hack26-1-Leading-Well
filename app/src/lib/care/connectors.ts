import { parseCsv } from "../csv";
import { scrubPII } from "../engine/pii";
import { dedupeKeyFor } from "./ingest";
import { FOLLOW_UP_STATUSES } from "./types";
import type { EventKind, FollowUpStatus, ImportConnectorId, NewEvidence, PlannedConnectorId } from "./types";

export interface ColumnSpec {
  name: string;
  required: boolean;
  example: string;
  note?: string;
}

export interface RowError {
  row: number;
  column?: string;
  code: string;
}

export interface ImportContext {
  churchId: string;
  importedBy: string;
  now: string;
  groups: { id: string; name: string }[];
  batchId?: string;
}

export interface ParsedImport {
  items: NewEvidence[];
  errors: RowError[];
}

export interface ImportConnector {
  id: ImportConnectorId;
  labelKey: string;
  hintKey: string;
  columns: readonly ColumnSpec[];
  sample: string;
  parse(csv: string, ctx: ImportContext): ParsedImport;
}

export interface PlannedConnector {
  id: PlannedConnectorId;
  labelKey: string;
  hintKey: string;
  transport: "oauth" | "webhook" | "csv_api";
  status: "planned";
}

/** Inbound webhook capture, never a CSV upload target. Kept separate from IMPORT_CONNECTORS and PLANNED_CONNECTORS. */
export interface InboundConnector {
  id: "whatsapp";
  labelKey: string;
  hintKey: string;
  transport: "webhook";
  status: "inbound_capture";
}

interface CsvRow {
  row: number;
  values: Record<string, string>;
}

function readCsv(csv: string): { header: string[]; rows: CsvRow[] } {
  const parsed = parseCsv(csv);
  if (!parsed.length) return { header: [], rows: [] };
  const header = parsed[0].map((h) => h.trim());
  const rows = parsed.slice(1).map((cells, i) => ({
    row: i + 2,
    values: Object.fromEntries(header.map((k, j) => [k, (cells[j] ?? "").trim()])),
  }));
  return { header, rows };
}

function normalizeDate(value: string): string | null {
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isNaN(Date.parse(v))) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00.000Z`) : new Date(v);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function parseBool(value: string | undefined, fallback: boolean): boolean | null {
  const v = (value ?? "").trim().toLowerCase();
  if (!v) return fallback;
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return null;
}

const EVENT_KINDS: EventKind[] = ["service", "workshop", "class", "group_meeting", "care_event"];

function sourceFor(id: ImportConnectorId, ctx: ImportContext, externalId: string | null, normalized: Record<string, unknown>) {
  return {
    source: {
      kind: "import" as const,
      connectorId: id,
      externalId,
      batchId: ctx.batchId ?? "",
      importedBy: ctx.importedBy,
      importedAt: ctx.now,
    },
    dedupeKey: dedupeKeyFor(id, externalId, normalized),
  };
}

function groupIdFor(row: CsvRow, value: string, ctx: ImportContext, errors: RowError[]): string | null {
  if (!value) return null;
  const match = ctx.groups.find((g) => g.name.trim() === value.trim());
  if (!match) {
    errors.push({ row: row.row, column: "group", code: "unknown_group" });
    return null;
  }
  return match.id;
}

function checkRequired(header: string[], name: string, errors: RowError[]): boolean {
  if (header.includes(name)) return true;
  errors.push({ row: 1, column: name, code: "missing_column" });
  return false;
}

function parseCareNotes(csv: string, ctx: ImportContext): ParsedImport {
  const { header, rows } = readCsv(csv);
  const errors: RowError[] = [];
  const items: NewEvidence[] = [];
  const requiredOk = ["occurred_at", "group", "title", "body"]
    .map((c) => checkRequired(header, c, errors))
    .every(Boolean);
  if (!requiredOk) return { items, errors };

  for (const row of rows) {
    const { values } = row;
    const rowErrors: RowError[] = [];
    const occurredAt = normalizeDate(values.occurred_at);
    if (!occurredAt) rowErrors.push({ row: row.row, column: "occurred_at", code: "invalid_date" });
    const groupId = groupIdFor(row, values.group, ctx, rowErrors);
    if (!values.group) rowErrors.push({ row: row.row, column: "group", code: "missing_value" });
    const title = scrubPII(values.title ?? "").text;
    if (!title) rowErrors.push({ row: row.row, column: "title", code: "missing_value" });
    const body = scrubPII(values.body ?? "").text;
    if (!body) rowErrors.push({ row: row.row, column: "body", code: "missing_value" });
    const shareWithPastor = parseBool(values.share_with_pastor ?? values.shared_with_pastor, true);
    if (shareWithPastor == null) rowErrors.push({ row: row.row, column: "share_with_pastor", code: "invalid_bool" });
    if (rowErrors.length) {
      errors.push(...rowErrors);
      continue;
    }
    const externalId = values.external_id?.trim() || null;
    const normalized = {
      occurred_at: values.occurred_at,
      group: values.group,
      title,
      body,
      subject: values.subject ?? "",
      share_with_pastor: shareWithPastor,
    };
    items.push({
      kind: "care_note",
      churchId: ctx.churchId,
      groupId: groupId!,
      occurredAt: occurredAt!,
      title,
      body,
      subject: values.subject?.trim() || null,
      authorId: ctx.importedBy,
      authorName: null,
      shareWithPastor: !!shareWithPastor,
      ...sourceFor("care_notes", ctx, externalId, normalized),
    });
  }
  return { items, errors };
}

function parseEvents(csv: string, ctx: ImportContext): ParsedImport {
  const { header, rows } = readCsv(csv);
  const errors: RowError[] = [];
  const items: NewEvidence[] = [];
  const requiredOk = ["occurred_at", "title", "kind"].map((c) => checkRequired(header, c, errors)).every(Boolean);
  if (!requiredOk) return { items, errors };

  for (const row of rows) {
    const { values } = row;
    const rowErrors: RowError[] = [];
    const occurredAt = normalizeDate(values.occurred_at);
    if (!occurredAt) rowErrors.push({ row: row.row, column: "occurred_at", code: "invalid_date" });
    const title = scrubPII(values.title ?? "").text;
    if (!title) rowErrors.push({ row: row.row, column: "title", code: "missing_value" });
    if (!EVENT_KINDS.includes(values.kind as EventKind)) {
      rowErrors.push({ row: row.row, column: "kind", code: "invalid_enum" });
    }
    const groupId = groupIdFor(row, values.group ?? "", ctx, rowErrors);
    if (rowErrors.length) {
      errors.push(...rowErrors);
      continue;
    }
    const externalId = values.external_id?.trim() || null;
    const normalized = {
      occurred_at: values.occurred_at,
      title,
      kind: values.kind,
      group: values.group ?? "",
      location: values.location ?? "",
    };
    items.push({
      kind: "event",
      churchId: ctx.churchId,
      groupId,
      occurredAt: occurredAt!,
      title,
      eventKind: values.kind as EventKind,
      location: values.location?.trim() || null,
      ...sourceFor("events", ctx, externalId, normalized),
    });
  }
  return { items, errors };
}

function parseAttendance(csv: string, ctx: ImportContext): ParsedImport {
  const { header, rows } = readCsv(csv);
  const errors: RowError[] = [];
  const items: NewEvidence[] = [];
  const requiredOk = ["occurred_at", "event", "kind", "attended"]
    .map((c) => checkRequired(header, c, errors))
    .every(Boolean);
  if (!requiredOk) return { items, errors };

  for (const row of rows) {
    const { values } = row;
    const rowErrors: RowError[] = [];
    const occurredAt = normalizeDate(values.occurred_at);
    if (!occurredAt) rowErrors.push({ row: row.row, column: "occurred_at", code: "invalid_date" });
    const eventName = scrubPII(values.event ?? "").text;
    if (!eventName) rowErrors.push({ row: row.row, column: "event", code: "missing_value" });
    if (!EVENT_KINDS.includes(values.kind as EventKind)) {
      rowErrors.push({ row: row.row, column: "kind", code: "invalid_enum" });
    }
    let attended = NaN;
    if (!/^\d+$/.test(values.attended ?? "")) {
      rowErrors.push({ row: row.row, column: "attended", code: "invalid_int" });
    } else {
      attended = Number(values.attended);
    }
    let invited: number | null = null;
    if (values.invited) {
      if (!/^[1-9]\d*$/.test(values.invited)) {
        rowErrors.push({ row: row.row, column: "invited", code: "invalid_int" });
      } else {
        invited = Number(values.invited);
      }
    }
    const groupId = groupIdFor(row, values.group ?? "", ctx, rowErrors);
    if (rowErrors.length) {
      errors.push(...rowErrors);
      continue;
    }
    const externalId = values.external_id?.trim() || null;
    const normalized = {
      occurred_at: values.occurred_at,
      event: eventName,
      kind: values.kind,
      attended,
      invited: invited ?? "",
      group: values.group ?? "",
    };
    items.push({
      kind: "attendance",
      churchId: ctx.churchId,
      groupId,
      occurredAt: occurredAt!,
      eventKind: values.kind as EventKind,
      eventName,
      attended,
      invited,
      ...sourceFor("attendance", ctx, externalId, normalized),
    });
  }
  return { items, errors };
}

function parseFollowUps(csv: string, ctx: ImportContext): ParsedImport {
  const { header, rows } = readCsv(csv);
  const errors: RowError[] = [];
  const items: NewEvidence[] = [];
  const requiredOk = ["title", "group", "due_at"].map((c) => checkRequired(header, c, errors)).every(Boolean);
  if (!requiredOk) return { items, errors };

  for (const row of rows) {
    const { values } = row;
    const rowErrors: RowError[] = [];
    const title = scrubPII(values.title ?? "").text;
    if (!title) rowErrors.push({ row: row.row, column: "title", code: "missing_value" });
    const groupId = groupIdFor(row, values.group, ctx, rowErrors);
    if (!values.group) rowErrors.push({ row: row.row, column: "group", code: "missing_value" });
    const dueAt = normalizeDate(values.due_at);
    if (!dueAt) rowErrors.push({ row: row.row, column: "due_at", code: "invalid_date" });
    let occurredAt = ctx.now;
    if (values.occurred_at) {
      const parsed = normalizeDate(values.occurred_at);
      if (!parsed) rowErrors.push({ row: row.row, column: "occurred_at", code: "invalid_date" });
      else occurredAt = parsed;
    }
    const status = values.status?.trim() || "open";
    if (!FOLLOW_UP_STATUSES.includes(status as FollowUpStatus)) {
      rowErrors.push({ row: row.row, column: "status", code: "invalid_enum" });
    }
    const shareWithPastor = parseBool(values.share_with_pastor ?? values.shared_with_pastor, true);
    if (shareWithPastor == null) rowErrors.push({ row: row.row, column: "share_with_pastor", code: "invalid_bool" });
    if (rowErrors.length) {
      errors.push(...rowErrors);
      continue;
    }
    const externalId = values.external_id?.trim() || null;
    const normalized = {
      title,
      group: values.group,
      subject: values.subject ?? "",
      due_at: values.due_at,
      status,
      share_with_pastor: shareWithPastor,
    };
    items.push({
      kind: "follow_up",
      churchId: ctx.churchId,
      groupId: groupId!,
      occurredAt,
      title,
      subject: values.subject?.trim() || null,
      dueAt: dueAt!,
      status: status as FollowUpStatus,
      contactedAt: null,
      completedAt: null,
      shareWithPastor: !!shareWithPastor,
      statusHistory: [],
      ...sourceFor("follow_ups", ctx, externalId, normalized),
    });
  }
  return { items, errors };
}

const CARE_NOTES_COLUMNS: ColumnSpec[] = [
  { name: "occurred_at", required: true, example: "2026-12-10" },
  { name: "group", required: true, example: "Tuesday Night Care Group" },
  { name: "title", required: true, example: "After group chat" },
  { name: "body", required: true, example: "Ka Yan shared that work is stressful." },
  { name: "subject", required: false, example: "Ka Yan" },
  { name: "share_with_pastor", required: false, example: "true" },
];

const EVENTS_COLUMNS: ColumnSpec[] = [
  { name: "occurred_at", required: true, example: "2026-12-12" },
  { name: "title", required: true, example: "Advent Prayer Workshop" },
  { name: "kind", required: true, example: "workshop" },
  { name: "group", required: false, example: "" },
  { name: "location", required: false, example: "Church hall" },
];

const ATTENDANCE_COLUMNS: ColumnSpec[] = [
  { name: "occurred_at", required: true, example: "2026-11-29" },
  { name: "event", required: true, example: "Sunday Service" },
  { name: "kind", required: true, example: "service" },
  { name: "attended", required: true, example: "14" },
  { name: "invited", required: false, example: "20" },
  { name: "group", required: false, example: "Tuesday Night Care Group" },
];

const FOLLOW_UPS_COLUMNS: ColumnSpec[] = [
  { name: "title", required: true, example: "Check in with Ka Yan about work" },
  { name: "group", required: true, example: "Tuesday Night Care Group" },
  { name: "due_at", required: true, example: "2026-12-08" },
  { name: "subject", required: false, example: "Ka Yan" },
  { name: "status", required: false, example: "open" },
  { name: "share_with_pastor", required: false, example: "false" },
  { name: "external_id", required: false, example: "fu-ka-yan-1" },
];

export const IMPORT_CONNECTORS: readonly ImportConnector[] = [
  {
    id: "care_notes",
    labelKey: "connectors.care_notes.label",
    hintKey: "connectors.care_notes.hint",
    columns: CARE_NOTES_COLUMNS,
    sample: [
      "occurred_at,group,title,body,subject,share_with_pastor",
      "2026-12-10,Tuesday Night Care Group,After group chat,Ka Yan shared that work is stressful.,Ka Yan,true",
    ].join("\n"),
    parse: parseCareNotes,
  },
  {
    id: "events",
    labelKey: "connectors.events.label",
    hintKey: "connectors.events.hint",
    columns: EVENTS_COLUMNS,
    sample: [
      "occurred_at,title,kind,group,location",
      "2026-12-12,Advent Prayer Workshop,workshop,,Church hall",
      "2026-12-09,Group meeting,group_meeting,Tuesday Night Care Group,Room 2",
    ].join("\n"),
    parse: parseEvents,
  },
  {
    id: "attendance",
    labelKey: "connectors.attendance.label",
    hintKey: "connectors.attendance.hint",
    columns: ATTENDANCE_COLUMNS,
    sample: [
      "occurred_at,event,kind,attended,invited,group",
      "2026-11-29,Sunday Service,service,14,20,Tuesday Night Care Group",
      "2026-12-06,Sunday Service,service,13,20,Tuesday Night Care Group",
      "2026-12-13,Sunday Service,service,9,20,Tuesday Night Care Group",
      "2026-12-20,Sunday Service,service,8,20,Tuesday Night Care Group",
    ].join("\n"),
    parse: parseAttendance,
  },
  {
    id: "follow_ups",
    labelKey: "connectors.follow_ups.label",
    hintKey: "connectors.follow_ups.hint",
    columns: FOLLOW_UPS_COLUMNS,
    sample: [
      "title,group,subject,due_at,status,external_id",
      "Check in with Ka Yan about work,Tuesday Night Care Group,Ka Yan,2026-12-08,open,fu-ka-yan-1",
    ].join("\n"),
    parse: parseFollowUps,
  },
];

export const PLANNED_CONNECTORS: readonly PlannedConnector[] = [
  { id: "google_sheets", labelKey: "connectors.google_sheets.label", hintKey: "connectors.google_sheets.hint", transport: "oauth", status: "planned" },
  {
    id: "church_management",
    labelKey: "connectors.church_management.label",
    hintKey: "connectors.church_management.hint",
    transport: "csv_api",
    status: "planned",
  },
];

export const WHATSAPP_INBOUND_CONNECTOR: InboundConnector = {
  id: "whatsapp",
  labelKey: "connectors.whatsapp.label",
  hintKey: "connectors.whatsapp.hint",
  transport: "webhook",
  status: "inbound_capture",
};

export { isWhatsAppConfigured } from "./whatsapp";

export const TEACHING_RESOURCES = {
  id: "teaching_resources" as const,
  labelKey: "connectors.teaching_resources.label",
  hintKey: "connectors.teaching_resources.hint",
};

export function getImportConnector(id: string): ImportConnector | undefined {
  return IMPORT_CONNECTORS.find((c) => c.id === id);
}

export function parseConnectorCsv(id: ImportConnectorId, csv: string, ctx: ImportContext): ParsedImport {
  const connector = getImportConnector(id);
  if (!connector) return { items: [], errors: [{ row: 1, code: "unknown_connector" }] };
  return connector.parse(csv, ctx);
}

import { describe, expect, it } from "vitest";
import {
  IMPORT_CONNECTORS,
  PLANNED_CONNECTORS,
  WHATSAPP_INBOUND_CONNECTOR,
  getImportConnector,
  isWhatsAppConfigured,
  parseConnectorCsv,
  type ImportContext,
} from "../connectors";
import { dedupeKeyFor, hashRow, mergeEvidence } from "../ingest";
import type { NewEvidence } from "../types";

const ctx: ImportContext = {
  churchId: "church-demo",
  importedBy: "user-pastor",
  now: "2026-12-18T12:00:00.000Z",
  groups: [{ id: "group-demo", name: "Tuesday Night Care Group" }],
  batchId: "run-1",
};

describe("connector registry", () => {
  it("keeps exactly the four CSV connectors and moves whatsapp out of planned connectors", () => {
    expect(IMPORT_CONNECTORS.map((c) => c.id)).toEqual(["care_notes", "events", "attendance", "follow_ups"]);
    expect(PLANNED_CONNECTORS.map((c) => c.id)).toEqual(["google_sheets", "church_management"]);
    for (const c of PLANNED_CONNECTORS) expect(c.status).toBe("planned");
    expect(WHATSAPP_INBOUND_CONNECTOR).toMatchObject({
      id: "whatsapp",
      transport: "webhook",
      status: "inbound_capture",
    });
    expect(IMPORT_CONNECTORS.some((c) => c.id === ("whatsapp" as never))).toBe(false);
    expect(getImportConnector("whatsapp")).toBeUndefined();
  });

  it("reports whatsapp configured only when all four webhook env vars are non-empty", () => {
    const env = {
      WHATSAPP_VERIFY_TOKEN: "vt",
      WHATSAPP_APP_SECRET: "as",
      WHATSAPP_ACCESS_TOKEN: "at",
      WHATSAPP_PHONE_NUMBER_ID: "pnid",
    };
    expect(isWhatsAppConfigured(env)).toBe(true);
    for (const key of Object.keys(env)) {
      expect(isWhatsAppConfigured({ ...env, [key]: "" })).toBe(false);
      const partial: Record<string, string | undefined> = { ...env };
      delete partial[key];
      expect(isWhatsAppConfigured(partial)).toBe(false);
    }
    expect(isWhatsAppConfigured({})).toBe(false);
  });

  it("parses each sample with zero errors and the expected kind", () => {
    const expected: Record<string, string> = {
      care_notes: "care_note",
      events: "event",
      attendance: "attendance",
      follow_ups: "follow_up",
    };
    for (const connector of IMPORT_CONNECTORS) {
      const parsed = connector.parse(connector.sample, ctx);
      expect(parsed.errors, connector.id).toEqual([]);
      expect(parsed.items.length, connector.id).toBeGreaterThan(0);
      for (const item of parsed.items) expect(item.kind).toBe(expected[connector.id]);
      expect(parsed.items[0].dedupeKey).toContain(connector.id);
    }
    expect(getImportConnector("care_notes")?.id).toBe("care_notes");
    expect(getImportConnector("nope")).toBeUndefined();
  });

  it("reports a missing required column", () => {
    const parsed = parseConnectorCsv("care_notes", "occurred_at,group,title\n2026-12-10,Tuesday Night Care Group,Hello", ctx);
    expect(parsed.items).toEqual([]);
    expect(parsed.errors).toEqual([{ row: 1, column: "body", code: "missing_column" }]);
  });

  it("reports bad date, int and enum rows with row numbers", () => {
    const badDate = parseConnectorCsv(
      "care_notes",
      "occurred_at,group,title,body\nnot-a-date,Tuesday Night Care Group,Hello,Body text",
      ctx,
    );
    expect(badDate.errors[0]).toMatchObject({ row: 2, column: "occurred_at", code: "invalid_date" });

    const badInt = parseConnectorCsv(
      "attendance",
      "occurred_at,event,kind,attended,invited,group\n2026-12-10,Service,service,abc,20,Tuesday Night Care Group",
      ctx,
    );
    expect(badInt.errors[0]).toMatchObject({ row: 2, column: "attended", code: "invalid_int" });

    const badEnum = parseConnectorCsv(
      "events",
      "occurred_at,title,kind,group\n2026-12-10,Party,party,Tuesday Night Care Group",
      ctx,
    );
    expect(badEnum.errors[0]).toMatchObject({ row: 2, column: "kind", code: "invalid_enum" });
  });

  it("rejects unknown groups and allows blank groups only on events and attendance", () => {
    const unknown = parseConnectorCsv(
      "care_notes",
      "occurred_at,group,title,body\n2026-12-10,Unknown Group,Hello,Body text",
      ctx,
    );
    expect(unknown.errors[0]).toMatchObject({ row: 2, column: "group", code: "unknown_group" });

    const blankCareNote = parseConnectorCsv("care_notes", "occurred_at,group,title,body\n2026-12-10,,Hello,Body", ctx);
    expect(blankCareNote.errors.some((e) => e.column === "group")).toBe(true);

    const blankFollowUp = parseConnectorCsv("follow_ups", "title,group,due_at\nCall Ben,,2026-12-20", ctx);
    expect(blankFollowUp.errors.some((e) => e.column === "group")).toBe(true);

    const churchEvent = parseConnectorCsv("events", "occurred_at,title,kind,group\n2026-12-10,Workshop,workshop,", ctx);
    expect(churchEvent.errors).toEqual([]);
    expect(churchEvent.items[0]).toMatchObject({ kind: "event", groupId: null });

    const churchAttendance = parseConnectorCsv(
      "attendance",
      "occurred_at,event,kind,attended,invited,group\n2026-12-10,Service,service,9,20,",
      ctx,
    );
    expect(churchAttendance.errors).toEqual([]);
    expect(churchAttendance.items[0]).toMatchObject({ kind: "attendance", groupId: null, attended: 9, invited: 20 });
  });

  it("validates follow-up status and dedupes by external_id", () => {
    const csv = "title,group,subject,due_at,status,external_id\nCall Ben,Tuesday Night Care Group,Ben,2026-12-20,done,fu-1";
    const parsed = parseConnectorCsv("follow_ups", csv, ctx);
    expect(parsed.errors).toEqual([]);
    expect(parsed.items[0]).toMatchObject({ kind: "follow_up", status: "done", dedupeKey: "follow_ups:fu-1" });

    const contacted = parseConnectorCsv(
      "follow_ups",
      "title,group,subject,due_at,status,external_id\nCall Ben,Tuesday Night Care Group,Ben,2026-12-20,contacted,fu-2",
      ctx,
    );
    expect(contacted.errors).toEqual([]);
    expect(contacted.items[0]).toMatchObject({
      kind: "follow_up",
      status: "contacted",
      contactedAt: null,
      completedAt: null,
      statusHistory: [],
      dedupeKey: "follow_ups:fu-2",
    });

    const invalid = parseConnectorCsv(
      "follow_ups",
      "title,group,due_at,status\nCall Ben,Tuesday Night Care Group,2026-12-20,waiting",
      ctx,
    );
    expect(invalid.errors[0]).toMatchObject({ row: 2, column: "status", code: "invalid_enum" });

    const defaultOpen = parseConnectorCsv("follow_ups", "title,group,due_at\nCall Ben,Tuesday Night Care Group,2026-12-20", ctx);
    expect(defaultOpen.items[0]).toMatchObject({ status: "open" });
  });

  it("has stable content hashes across key order and whitespace", () => {
    expect(hashRow({ a: "  hello   world ", b: "x" })).toBe(hashRow({ b: "x", a: "hello world" }));
    expect(dedupeKeyFor("care_notes", null, { a: "1" })).toBe(dedupeKeyFor("care_notes", null, { a: " 1 " }));
    expect(dedupeKeyFor("follow_ups", " ext-1 ", { a: "1" })).toBe("follow_ups:ext-1");
  });

  it("skips duplicate evidence on repeat merge", () => {
    const parsed = parseConnectorCsv(
      "care_notes",
      "occurred_at,group,title,body\n2026-12-10,Tuesday Night Care Group,Hello,Body text",
      ctx,
    );
    const first = mergeEvidence([], parsed.items);
    expect(first).toMatchObject({ inserted: 1, skipped: 0 });

    const stored = first.next.map((item, i) => ({ ...item, id: `ev-${i}`, createdAt: ctx.now })) as unknown as { dedupeKey: string }[];
    const second = mergeEvidence(stored, parsed.items);
    expect(second).toMatchObject({ inserted: 0, skipped: 1 });
    expect(second.next).toEqual([]);

    const repeated = mergeEvidence([], [...parsed.items, ...parsed.items] as NewEvidence[]);
    expect(repeated).toMatchObject({ inserted: 1, skipped: 1 });
  });

  it("scrubs PII from imported care note bodies", () => {
    const parsed = parseConnectorCsv(
      "care_notes",
      "occurred_at,group,title,body\n2026-12-10,Tuesday Night Care Group,Note,Call 9123 4567 or email a@b.com",
      ctx,
    );
    expect(parsed.items[0].kind).toBe("care_note");
    if (parsed.items[0].kind === "care_note") {
      expect(parsed.items[0].body).not.toMatch(/9123|a@b\.com/);
    }
  });
});

import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import { createTranslator } from "next-intl";
import enMessages from "../../../messages/en.json";
import { analyseCareFreeText, analyseFreeText, polishCareSummary } from "../ai";
import { parseCsv } from "../csv";
import { getRepo, type AppUser, type Church, type Group, type Repo, type Season } from "../data";
import { keywordCrisis, scrubPII } from "../engine/pii";
import { HELPLINES } from "../helplines";
import { PILOT_CONSENT_VERSION } from "../pilot/consent";
import { AccessError } from "../services";
import type { CareRepo } from "./repo";
import { getImportConnector, parseConnectorCsv, type RowError } from "./connectors";
import { buildWeeklyDigest, type WeeklyDigest } from "./digest";
import { analyzeCare, PRAYER_SEVERITY_DAYS, weeklyPulse } from "./engine";
import { buildGroupJourney, type GroupJourney } from "./journey";
import { visiblePrayerBoard, visibleTimeline, projectForViewer, type CareViewer, type ProjectedEvidence } from "./privacy";
import { keywordSeverity, maxPrayerSeverity } from "./severity";
import { defaultCareRecordTitle } from "./text";
import {
  constantTimeEquals,
  groupCodeForId,
  isWhatsAppConfigured,
  normalizePhoneE164,
  parseLeaderCommand,
  WHATSAPP_LINK_CODE_TTL_MS,
  whatsappBotPhoneDigits,
} from "./whatsapp";
import { buildAttentionQueue, type AttentionQueueItem, type TriageGroupInput } from "./triage";
import { FOLLOW_UP_STATUSES, prayerSeverityOf } from "./types";
import type {
  CareAnalysis,
  CareLink,
  CheckinEvidence,
  ConnectorRun,
  Evidence,
  FollowUpEvidence,
  FollowUpStatus,
  ImportConnectorId,
  NewEvidence,
  PrayerEvidence,
  PrayerSeverity,
  PulseAnswers,
  Rating,
  SupportRequestEvidence,
} from "./types";

const DAY_MS = 86_400_000;
const SEVERITY_BAND: Record<ReturnType<typeof prayerSeverityOf>, number> = {
  crisis: 0,
  concern: 1,
  watch: 2,
  none: 3,
};

function sortPrayerBoard(entries: ProjectedEvidence[]): ProjectedEvidence[] {
  return [...entries].sort((a, b) => {
    const sa = a.evidence.kind === "prayer" ? prayerSeverityOf(a.evidence) : "none";
    const sb = b.evidence.kind === "prayer" ? prayerSeverityOf(b.evidence) : "none";
    return (
      SEVERITY_BAND[sa] - SEVERITY_BAND[sb] ||
      b.evidence.occurredAt.localeCompare(a.evidence.occurredAt) ||
      a.evidence.id.localeCompare(b.evidence.id)
    );
  });
}

export class CareUnavailableError extends Error {
  constructor() {
    super("Care hub is unavailable");
  }
}

export function requireCareRepo(repo: Repo = getRepo()): CareRepo {
  if (!repo.care) throw new CareUnavailableError();
  return repo.care;
}
export const requireCare = requireCareRepo;

export interface SubmitResult {
  ok: boolean;
  crisis: boolean;
  error?: "invalid" | "unavailable";
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: RowError[];
  error?: "invalid_connector" | "teaching_resources" | "too_large" | "too_many_rows" | "empty";
}

export interface CareLinkPage {
  link: CareLink;
  group: Group;
  church: Church | null;
}

export interface MemberCarePage {
  link: CareLink;
  group: Group;
  prayers: ProjectedEvidence[];
}

export interface LeaderCareData {
  group: Group;
  church: Church | null;
  link: CareLink | null;
  latestSeason: Season | null;
  analysis: CareAnalysis;
  trend: ReturnType<typeof weeklyPulse>;
  timeline: ProjectedEvidence[];
  prayerBoard: ProjectedEvidence[];
  prayerAlerts: ProjectedEvidence[];
  journey: GroupJourney;
  ownCheckins: ProjectedEvidence[];
  sharedMemberCheckins: ProjectedEvidence[];
  followUps: ProjectedEvidence[];
  supportRequests: ProjectedEvidence[];
  hubRecords: ProjectedEvidence[];
  leaderName: string | null;
  resources: { id: string; title: string; title_zh: string | null; url: string; description: string }[];
}

export interface PastorGroupSummary {
  group: Group;
  leaderName: string | null;
  analysis: CareAnalysis;
  prayers: ProjectedEvidence[];
  supportRequests: ProjectedEvidence[];
  timelineCount: number;
}

export interface PastorOverview {
  church: Church | null;
  groups: PastorGroupSummary[];
  queue: AttentionQueueItem[];
  hub: { linkedRecords: number; connectorRuns: number };
}

export interface PastorGroupCareData {
  group: Group;
  church: Church | null;
  analysis: CareAnalysis;
  timeline: ProjectedEvidence[];
  trend: ReturnType<typeof weeklyPulse>;
  journey: GroupJourney;
  leaderName: string | null;
  latestSeason: Season | null;
  resourceStats: { total: number; allowed: number };
}

export interface HubPageData {
  church: Church | null;
  groups: Group[];
  timeline: ProjectedEvidence[];
  connectorRuns: ConnectorRun[];
  whatsappConfigured: boolean;
  stats: { linkedRecords: number; connectorRuns: number; openFollowUps: number; teachingResources: number };
}

interface ActiveLink {
  care: CareRepo;
  link: CareLink;
  group: Group;
}

const nowIso = () => new Date().toISOString();

function displayNameOf(user: AppUser): string {
  return user.display_name ?? user.email ?? "";
}

function rawText(input: unknown, key: string): string {
  if (!input || typeof input !== "object") return "";
  const v = (input as Record<string, unknown>)[key];
  return typeof v === "string" ? v : "";
}

const ratingSchema = z.number().int().min(1).max(5);
const optionalRatingSchema = z.number().int().min(1).max(5).optional();

const memberCheckinSchema = z.object({
  walk: ratingSchema,
  prayer: ratingSchema,
  fellowship: ratingSchema,
  peace: ratingSchema,
  note: z.string().max(1000).optional().default(""),
  shareWithLeader: z.boolean().optional().default(false),
  displayName: z.string().trim().max(60).optional().default(""),
  shareWithPastor: z.boolean().optional().default(false),
  wantsContact: z.boolean().optional().default(false),
  consentVersion: z.string().trim().min(1).max(64),
});

const leaderCheckinSchema = z.object({
  walk: ratingSchema,
  prayer: ratingSchema,
  fellowship: ratingSchema,
  peace: ratingSchema,
  capacity: optionalRatingSchema,
  note: z.string().max(1000).optional().default(""),
  shareWithPastor: z.boolean().optional().default(true),
});

const prayerSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  visibility: z.enum(["group", "leaders"]).optional().default("group"),
  shareWithPastor: z.boolean().optional().default(false),
  anonymous: z.boolean().optional().default(false),
  displayName: z.string().trim().max(60).optional().default(""),
  consentVersion: z.string().trim().max(64).optional().default(""),
});

const careRecordTitleSchema = z
  .string()
  .max(120)
  .optional()
  .refine((title) => title === undefined || title === "" || title.trim() !== "", { message: "title required" });

const careNoteSchema = z.object({
  title: careRecordTitleSchema,
  body: z.string().max(2000).optional().default(""),
  subject: z.string().trim().max(60).optional().default(""),
  shareWithPastor: z.boolean().optional().default(false),
});

const followUpSchema = z.object({
  title: careRecordTitleSchema,
  subject: z.string().trim().max(60).optional().default(""),
  dueAt: z.string().max(64).optional(),
  shareWithPastor: z.boolean().optional().default(false),
});

const followUpStatusSchema = z.enum(FOLLOW_UP_STATUSES);

const outreachEvidenceIdSchema = z.string().min(1).max(128);

export class OutreachNotConfirmableError extends Error {
  constructor() {
    super("Outreach confirmation is not allowed for this record");
  }
}

const ALLOWED_NEXT: Record<FollowUpStatus, readonly FollowUpStatus[]> = {
  open: ["contacted", "done"],
  contacted: ["done", "open"],
  done: ["open"],
};

const manualHubSchema = z.object({
  groupId: z.string().optional().default(""),
  kind: z.enum(["care_note", "follow_up", "event"]),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(2000).optional().default(""),
  subject: z.string().trim().max(60).optional().default(""),
  dueAt: z.string().optional().default(""),
  shareWithPastor: z.boolean().optional().default(false),
});

function parseDate(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00.000Z`) : new Date(v);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export interface CreateCareRecordOptions {
  defaultTitle?: string;
  defaultDueAt?: string;
  dedupeKey?: string;
}

async function appendCareEvidence(
  care: CareRepo,
  item: NewEvidence,
  deterministicKey: boolean,
): Promise<{ inserted: number; skipped: number }> {
  try {
    return await care.appendEvidence([item]);
  } catch (err) {
    if (deterministicKey && (err as { code?: string } | null)?.code === "23505") {
      return { inserted: 0, skipped: 1 };
    }
    throw err;
  }
}

async function activeLink(token: string, repo: Repo): Promise<ActiveLink | null> {
  const care = requireCareRepo(repo);
  const link = /^[A-Za-z0-9_-]{1,64}$/.test(token) ? await care.getCareLink(token) : null;
  if (!link || !link.active) return null;
  const group = (await repo.getGroup(link.groupId)) ?? (link.groupName && link.groupLocale
    ? { id: link.groupId, church_id: link.churchId, leader_id: "", name: link.groupName, locale: link.groupLocale, has_rightnow_access: false, created_at: "" }
    : null);
  if (!group || group.church_id !== link.churchId) return null;
  return { care, link, group };
}

async function ownedGroup(user: AppUser, groupId: string, repo: Repo): Promise<Group> {
  const group = await repo.getGroup(groupId);
  if (!group || group.leader_id !== user.id) throw new AccessError("Group not found");
  return group;
}

async function accessibleGroup(user: AppUser, groupId: string, repo: Repo): Promise<Group> {
  const group = await repo.getGroup(groupId);
  if (!group) throw new AccessError("Group not found");
  if (user.role === "pastor") {
    if (group.church_id !== user.church_id) throw new AccessError("Group not found");
  } else if (group.leader_id !== user.id) {
    throw new AccessError("Group not found");
  }
  return group;
}

function requirePastor(user: AppUser): void {
  if (user.role !== "pastor") throw new AccessError("Pastor role required");
}

function deriveLeaderName(evidence: readonly Evidence[]): string | null {
  const leaderCheckins = evidence
    .filter((e): e is CheckinEvidence => e.kind === "checkin" && e.author.role === "leader")
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  if (leaderCheckins.length && leaderCheckins[0].author.role === "leader") return leaderCheckins[0].author.displayName;
  const support = evidence
    .filter((e): e is SupportRequestEvidence => e.kind === "support_request")
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  if (support.length) return support[0].leaderName;
  return null;
}

async function polishAnalysis(analysis: CareAnalysis): Promise<CareAnalysis> {
  const summary = await polishCareSummary(
    { severity: analysis.severity, signals: analysis.signals.map((s) => s.code), summary: analysis.summary },
    analysis.summary,
  );
  return { ...analysis, summary };
}

function answersFrom(input: { walk: number; prayer: number; fellowship: number; peace: number; capacity?: number }): PulseAnswers {
  return {
    walk: input.walk as Rating,
    prayer: input.prayer as Rating,
    fellowship: input.fellowship as Rating,
    peace: input.peace as Rating,
    ...(input.capacity != null ? { capacity: input.capacity as Rating } : {}),
  };
}

async function analyseText(text: string): Promise<{ scrubbed: string; themes: Record<string, number>; crisis: boolean }> {
  const trimmed = text.trim();
  if (!trimmed) return { scrubbed: "", themes: {}, crisis: false };
  const scrubbed = scrubPII(trimmed).text;
  const analysis = await analyseFreeText(scrubbed);
  const crisis = analysis.crisis || keywordCrisis(trimmed);
  return { scrubbed, themes: analysis.needs, crisis };
}

async function analysePrayerText(text: string): Promise<{
  scrubbed: string;
  themes: Record<string, number>;
  severity: PrayerSeverity | null;
  crisis: boolean;
}> {
  const trimmed = text.trim();
  if (!trimmed) return { scrubbed: "", themes: {}, severity: null, crisis: false };
  const scrubbed = scrubPII(trimmed).text;
  const analysis = await analyseCareFreeText(scrubbed);
  const severity = maxPrayerSeverity(analysis.severity, keywordSeverity(trimmed));
  return {
    scrubbed,
    themes: analysis.needs,
    severity: severity === "none" ? null : severity,
    crisis: severity === "crisis",
  };
}

export async function getCareLinkPage(token: string, repo: Repo = getRepo()): Promise<CareLinkPage | null> {
  const active = await activeLink(token, repo);
  if (!active) return null;
  return { link: active.link, group: active.group, church: await repo.getChurch(active.link.churchId) };
}

export async function submitMemberCheckin(token: string, raw: unknown, repo: Repo = getRepo()): Promise<SubmitResult> {
  const fallbackCrisis = keywordCrisis(rawText(raw, "note"));
  let care: CareRepo;
  try {
    care = requireCareRepo(repo);
  } catch {
    return { ok: false, crisis: fallbackCrisis, error: "unavailable" };
  }
  const parsed = memberCheckinSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const input = parsed.data;
  if (input.consentVersion !== PILOT_CONSENT_VERSION) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const active = await activeLink(token, repo).catch(() => null);
  if (!active) return { ok: false, crisis: fallbackCrisis, error: "invalid" };

  const { scrubbed, themes, crisis } = await analyseText(input.note);
  const share = input.shareWithLeader && !!input.displayName.trim();
  const id = randomUUID();
  const item: NewEvidence = {
    kind: "checkin",
    dedupeKey: `checkin:${id}`,
    churchId: active.link.churchId,
    groupId: active.link.groupId,
    occurredAt: nowIso(),
    source: { kind: "native", channel: "checkin" },
    author: {
      role: "member",
      displayName: share ? input.displayName.trim() : null,
      shareWithLeader: share,
      shareWithPastor: input.shareWithPastor,
    },
    answers: answersFrom(input),
    note: scrubbed || null,
    themes,
    wantsContact: input.wantsContact,
    crisis,
    consentVersion: input.consentVersion,
  };
  await care.appendEvidence([item], { token });
  return { ok: true, crisis };
}

export async function submitLeaderCheckin(user: AppUser, groupId: string, raw: unknown, repo: Repo = getRepo()): Promise<SubmitResult> {
  const fallbackCrisis = keywordCrisis(rawText(raw, "note"));
  let care: CareRepo;
  try {
    care = requireCareRepo(repo);
  } catch {
    return { ok: false, crisis: fallbackCrisis, error: "unavailable" };
  }
  const parsed = leaderCheckinSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const group = await ownedGroup(user, groupId, repo).catch(() => null);
  if (!group) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const input = parsed.data;
  const { scrubbed, themes, crisis } = await analyseText(input.note);
  const id = randomUUID();
  const item: NewEvidence = {
    kind: "checkin",
    dedupeKey: `checkin:${id}`,
    churchId: group.church_id,
    groupId: group.id,
    occurredAt: nowIso(),
    source: { kind: "native", channel: "checkin" },
    author: {
      role: "leader",
      userId: user.id,
      displayName: displayNameOf(user),
      shareWithPastor: input.shareWithPastor,
    },
    answers: answersFrom(input),
    note: scrubbed || null,
    themes,
    wantsContact: false,
    crisis,
  };
  await care.appendEvidence([item]);
  return { ok: true, crisis };
}

export async function submitMemberPrayer(token: string, raw: unknown, repo: Repo = getRepo()): Promise<SubmitResult> {
  const fallbackCrisis = keywordCrisis(rawText(raw, "text"));
  let care: CareRepo;
  try {
    care = requireCareRepo(repo);
  } catch {
    return { ok: false, crisis: fallbackCrisis, error: "unavailable" };
  }
  const parsed = prayerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const input = parsed.data;
  if (input.consentVersion !== PILOT_CONSENT_VERSION) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const active = await activeLink(token, repo).catch(() => null);
  if (!active) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const { scrubbed, themes, severity, crisis } = await analysePrayerText(input.text);
  const id = randomUUID();
  const authorName = input.anonymous || !input.displayName.trim() ? null : input.displayName.trim();
  const item: NewEvidence = {
    kind: "prayer",
    dedupeKey: `prayer:${id}`,
    churchId: active.link.churchId,
    groupId: active.link.groupId,
    occurredAt: nowIso(),
    source: { kind: "native", channel: "prayer" },
    body: scrubbed,
    themes,
    author: { role: "member", displayName: authorName },
    visibility: input.visibility,
    shareWithPastor: input.shareWithPastor,
    status: "open",
    answeredAt: null,
    prayedCount: 0,
    crisis,
    ...(severity ? { severity } : {}),
    consentVersion: input.consentVersion,
  };
  await care.appendEvidence([item], { token });
  return { ok: true, crisis };
}

export async function submitLeaderPrayer(groupId: string, user: AppUser, raw: unknown, repo: Repo = getRepo()): Promise<SubmitResult> {
  const fallbackCrisis = keywordCrisis(rawText(raw, "text"));
  let care: CareRepo;
  try {
    care = requireCareRepo(repo);
  } catch {
    return { ok: false, crisis: fallbackCrisis, error: "unavailable" };
  }
  const parsed = prayerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const group = await ownedGroup(user, groupId, repo).catch(() => null);
  if (!group) return { ok: false, crisis: fallbackCrisis, error: "invalid" };
  const input = parsed.data;
  const { scrubbed, themes, severity, crisis } = await analysePrayerText(input.text);
  const id = randomUUID();
  const item: NewEvidence = {
    kind: "prayer",
    dedupeKey: `prayer:${id}`,
    churchId: group.church_id,
    groupId: group.id,
    occurredAt: nowIso(),
    source: { kind: "native", channel: "prayer" },
    body: scrubbed,
    themes,
    author: { role: "leader", userId: user.id, displayName: displayNameOf(user) },
    visibility: input.visibility,
    shareWithPastor: input.shareWithPastor,
    status: "open",
    answeredAt: null,
    prayedCount: 0,
    crisis,
    ...(severity ? { severity } : {}),
  };
  await care.appendEvidence([item]);
  return { ok: true, crisis };
}

export async function createCareNote(
  groupId: string,
  user: AppUser,
  raw: unknown,
  role: "leader" | "pastor",
  repo: Repo = getRepo(),
  opts: CreateCareRecordOptions = {},
): Promise<{ ok: boolean; error?: "invalid" }> {
  const care = requireCareRepo(repo);
  const parsed = careNoteSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const group = role === "pastor" ? await accessibleGroup(user, groupId, repo) : await ownedGroup(user, groupId, repo);
  const input = parsed.data;
  const now = nowIso();
  const id = randomUUID();
  const title =
    input.title && input.title.trim() !== ""
      ? input.title.trim()
      : (opts.defaultTitle ?? defaultCareRecordTitle("care_note", "en", now));
  const body = input.body.trim();
  const item: NewEvidence = {
    kind: "care_note",
    dedupeKey: opts.dedupeKey ?? `care_note:${id}`,
    churchId: group.church_id,
    groupId: group.id,
    occurredAt: now,
    source: { kind: "native", channel: "care_note" },
    title: scrubPII(title).text,
    body: body ? scrubPII(body).text : "",
    subject: input.subject.trim() || null,
    authorId: user.id,
    authorName: displayNameOf(user) || null,
    shareWithPastor: role === "pastor" ? true : input.shareWithPastor,
  };
  await appendCareEvidence(care, item, opts.dedupeKey !== undefined);
  return { ok: true };
}

export async function createFollowUp(
  groupId: string,
  user: AppUser,
  raw: unknown,
  role: "leader" | "pastor",
  repo: Repo = getRepo(),
  opts: CreateCareRecordOptions = {},
): Promise<{ ok: boolean; error?: "invalid" }> {
  const care = requireCareRepo(repo);
  const parsed = followUpSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const input = parsed.data;
  const now = nowIso();
  const dueRaw =
    input.dueAt && input.dueAt.trim() !== ""
      ? input.dueAt
      : (opts.defaultDueAt ?? new Date(Date.parse(now) + 48 * 3600 * 1000).toISOString());
  const dueAt = parseDate(dueRaw);
  if (!dueAt) return { ok: false, error: "invalid" };
  const group = role === "pastor" ? await accessibleGroup(user, groupId, repo) : await ownedGroup(user, groupId, repo);
  const id = randomUUID();
  const title =
    input.title && input.title.trim() !== ""
      ? input.title.trim()
      : (opts.defaultTitle ?? defaultCareRecordTitle("follow_up", "en", now));
  const item: NewEvidence = {
    kind: "follow_up",
    dedupeKey: opts.dedupeKey ?? `follow_up:${id}`,
    churchId: group.church_id,
    groupId: group.id,
    occurredAt: now,
    source: { kind: "native", channel: "follow_up" },
    title: scrubPII(title).text,
    subject: input.subject.trim() || null,
    dueAt,
    status: "open",
    contactedAt: null,
    completedAt: null,
    shareWithPastor: role === "pastor" ? true : input.shareWithPastor,
    statusHistory: [],
  };
  await appendCareEvidence(care, item, opts.dedupeKey !== undefined);
  return { ok: true };
}

export async function confirmOutreachForFlag(
  user: AppUser,
  evidenceId: string,
  repo: Repo = getRepo(),
): Promise<{ outreachConfirmedAt: string }> {
  const id = outreachEvidenceIdSchema.parse(evidenceId);
  const care = requireCareRepo(repo);
  if (user.role !== "leader" || !user.church_id) throw new AccessError("Leader role required");
  const row = (await care.listChurchEvidence(user.church_id)).find((e) => e.id === id);
  if (!row || row.churchId !== user.church_id || !row.groupId) throw new AccessError("Evidence not found");
  const group = await ownedGroup(user, row.groupId, repo);
  if (group.church_id !== user.church_id) throw new AccessError("Group not found");
  const p = projectForViewer({ role: "leader", userId: user.id, groupId: row.groupId }, row);
  if (
    !p ||
    p.redacted !== false ||
    !(p.evidence.kind === "follow_up" || (p.evidence.kind === "checkin" && p.evidence.author.role === "member"))
  ) {
    throw new OutreachNotConfirmableError();
  }
  const stored = await care.updateOutreachConfirmation(row.id, nowIso());
  return { outreachConfirmedAt: stored };
}

export async function setFollowUpStatus(
  followUpId: string,
  status: FollowUpStatus,
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<{ groupId: string }> {
  const parsed = followUpStatusSchema.safeParse(status);
  if (!parsed.success) throw new AccessError("Invalid status");
  const care = requireCareRepo(repo);
  const evidence = await care.listChurchEvidence(user.church_id);
  const item = evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === followUpId);
  if (!item) throw new AccessError("Follow-up not found");
  if (user.role === "pastor") {
    if (item.churchId !== user.church_id || !item.shareWithPastor) throw new AccessError("Follow-up not found");
  } else if (user.role === "leader") {
    const group = await repo.getGroup(item.groupId);
    if (!group || group.leader_id !== user.id) throw new AccessError("Follow-up not found");
  } else {
    throw new AccessError("Follow-up not found");
  }
  if (!ALLOWED_NEXT[item.status]?.includes(parsed.data)) throw new Error("Invalid follow-up transition");
  const at = nowIso();
  const next = parsed.data;
  let contactedAt = item.contactedAt ?? null;
  let completedAt = item.completedAt ?? null;
  if (next === "contacted") contactedAt = at;
  if (next === "done") completedAt = at;
  if (next === "open") {
    contactedAt = null;
    completedAt = null;
  }
  const statusHistory = [
    ...(item.statusHistory ?? []),
    { status: next, byId: user.id, byName: user.display_name?.trim() || null, byRole: user.role, at },
  ];
  await care.updateFollowUp(followUpId, { status: next, contactedAt, completedAt, statusHistory });
  return { groupId: item.groupId };
}

export async function setPrayerStatus(
  groupId: string,
  prayerId: string,
  status: "open" | "answered",
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<void> {
  const care = requireCareRepo(repo);
  const group = await ownedGroup(user, groupId, repo);
  const evidence = await care.listGroupEvidence(group.id);
  const prayer = evidence.find((e): e is PrayerEvidence => e.kind === "prayer" && e.id === prayerId);
  if (!prayer) throw new AccessError("Prayer not found");
  await care.updatePrayerStatus(prayerId, status, status === "answered" ? nowIso() : null);
}

export interface PrayerSupportResult {
  ok: boolean;
  count?: number;
}

function isCrisisPrayer(prayer: PrayerEvidence): boolean {
  return prayer.crisis || prayerSeverityOf(prayer) === "crisis";
}

export async function incrementMemberPrayerSupport(
  token: string,
  prayerId: string,
  repo: Repo = getRepo(),
): Promise<PrayerSupportResult> {
  const care = requireCareRepo(repo);
  const active = await activeLink(token, repo).catch(() => null);
  if (!active) return { ok: false };
  const evidence = active.care.listMemberPrayers
    ? await active.care.listMemberPrayers(token)
    : await active.care.listGroupEvidence(active.group.id);
  const viewer: CareViewer = { role: "member", groupId: active.group.id };
  const visible = visiblePrayerBoard(viewer, evidence).some((p) => p.evidence.id === prayerId);
  if (!visible) return { ok: false };
  const count = await care.incrementPrayerSupport(prayerId);
  return { ok: true, count };
}

export async function incrementLeaderPrayerSupport(
  groupId: string,
  prayerId: string,
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<PrayerSupportResult> {
  const care = requireCareRepo(repo);
  const group = await ownedGroup(user, groupId, repo);
  const evidence = await care.listGroupEvidence(group.id);
  const viewer: CareViewer = { role: "leader", userId: user.id, groupId: group.id };
  const target = visiblePrayerBoard(viewer, evidence).find((p) => p.evidence.id === prayerId);
  if (!target || target.evidence.kind !== "prayer" || isCrisisPrayer(target.evidence)) return { ok: false };
  const count = await care.incrementPrayerSupport(prayerId);
  return { ok: true, count };
}

export async function createPrayerReachOut(
  groupId: string,
  user: AppUser,
  prayerId: string,
  raw: unknown,
  repo: Repo = getRepo(),
): Promise<{ ok: boolean; error?: "invalid" }> {
  const care = requireCareRepo(repo);
  const parsed = z
    .object({
      dueAt: z.string().trim().min(1),
      title: z.string().trim().min(1).max(120),
    })
    .safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const group = await ownedGroup(user, groupId, repo);
  const evidence = await care.listGroupEvidence(group.id);
  const prayer = evidence.find(
    (e): e is PrayerEvidence => e.kind === "prayer" && e.id === prayerId && e.groupId === group.id,
  );
  if (!prayer) return { ok: false, error: "invalid" };
  const subject = prayer.author.displayName?.trim() || "";
  return createFollowUp(
    group.id,
    user,
    { title: parsed.data.title, subject, dueAt: parsed.data.dueAt, shareWithPastor: false },
    "leader",
    repo,
  );
}

export async function requestSupport(
  groupId: string,
  user: AppUser,
  messageRaw: unknown,
  repo: Repo = getRepo(),
): Promise<{ ok: boolean }> {
  const care = requireCareRepo(repo);
  const group = await ownedGroup(user, groupId, repo);
  const rawMessage = String(typeof messageRaw === "string" ? messageRaw : rawText(messageRaw, "message")).trim();
  const message = scrubPII(rawMessage).text.slice(0, 1000);
  const id = randomUUID();
  const item: NewEvidence = {
    kind: "support_request",
    dedupeKey: `support_request:${id}`,
    churchId: group.church_id,
    groupId: group.id,
    occurredAt: nowIso(),
    source: { kind: "native", channel: "support_request" },
    leaderId: user.id,
    leaderName: displayNameOf(user),
    message: message || null,
    status: "open",
    resolvedAt: null,
  };
  await care.appendEvidence([item]);
  return { ok: true };
}

export async function resolveSupportRequest(supportRequestId: string, user: AppUser, repo: Repo = getRepo()): Promise<void> {
  const care = requireCareRepo(repo);
  const evidence = await care.listChurchEvidence(user.church_id);
  const item = evidence.find((e): e is SupportRequestEvidence => e.kind === "support_request" && e.id === supportRequestId);
  if (!item) throw new AccessError("Support request not found");
  if (user.role === "pastor") {
    if (item.churchId !== user.church_id) throw new AccessError("Support request not found");
  } else {
    const group = await repo.getGroup(item.groupId);
    if (!group || group.leader_id !== user.id) throw new AccessError("Support request not found");
  }
  await care.resolveSupportRequest(supportRequestId, nowIso());
}

export async function importConnectorCsv(
  pastorUser: AppUser,
  connectorId: ImportConnectorId,
  csv: string,
  repo: Repo = getRepo(),
): Promise<ImportResult> {
  requirePastor(pastorUser);
  const care = requireCareRepo(repo);
  if (connectorId === "teaching_resources") {
    return { imported: 0, skipped: 0, errors: [], error: "teaching_resources" };
  }
  const connector = getImportConnector(connectorId);
  if (!connector) return { imported: 0, skipped: 0, errors: [], error: "invalid_connector" };
  if (!csv.trim()) return { imported: 0, skipped: 0, errors: [], error: "empty" };
  if (Buffer.byteLength(csv, "utf8") > 512 * 1024) return { imported: 0, skipped: 0, errors: [], error: "too_large" };
  if (parseCsv(csv).length - 1 > 1000) return { imported: 0, skipped: 0, errors: [], error: "too_many_rows" };

  const groups = await repo.listGroups(pastorUser);
  const runId = randomUUID();
  const now = nowIso();
  const parsed = parseConnectorCsv(connectorId, csv, {
    churchId: pastorUser.church_id,
    importedBy: pastorUser.id,
    now,
    groups: groups.map((g) => ({ id: g.id, name: g.name })),
    batchId: runId,
  });
  if (parsed.errors.length) {
    await care.recordConnectorRun({
      id: runId,
      churchId: pastorUser.church_id,
      connectorId,
      importedBy: pastorUser.id,
      importedAt: now,
      inserted: 0,
      skipped: 0,
      errors: parsed.errors.length,
    });
    return { imported: 0, skipped: 0, errors: parsed.errors };
  }
  const appended = await care.appendEvidence(parsed.items);
  await care.recordConnectorRun({
    id: runId,
    churchId: pastorUser.church_id,
    connectorId,
    importedBy: pastorUser.id,
    importedAt: now,
    inserted: appended.inserted,
    skipped: appended.skipped,
    errors: 0,
  });
  return { imported: appended.inserted, skipped: appended.skipped, errors: [] };
}

export async function recordTeachingResourcesRun(
  user: AppUser,
  inserted: number,
  errorCount: number,
  repo: Repo = getRepo(),
): Promise<void> {
  if (!repo.care) return;
  requirePastor(user);
  await repo.care.recordConnectorRun({
    id: randomUUID(),
    churchId: user.church_id,
    connectorId: "teaching_resources",
    importedBy: user.id,
    importedAt: nowIso(),
    inserted,
    skipped: 0,
    errors: errorCount,
  });
}

export async function getMemberCarePage(
  token: string,
  repo: Repo = getRepo(),
): Promise<MemberCarePage | null> {
  const active = await activeLink(token, repo);
  if (!active) return null;
  const evidence = active.care.listMemberPrayers
    ? await active.care.listMemberPrayers(token)
    : await active.care.listGroupEvidence(active.group.id);
  const viewer: CareViewer = { role: "member", groupId: active.group.id };
  const prayers = visiblePrayerBoard(viewer, evidence);
  return { link: active.link, group: active.group, prayers };
}

export async function getLeaderGroupCare(user: AppUser, groupId: string, repo: Repo = getRepo()): Promise<LeaderCareData> {
  const care = requireCareRepo(repo);
  const group = await repo.getGroup(groupId);
  if (!group || group.leader_id !== user.id) throw new AccessError("Group not found");
  const evidence = await care.listGroupEvidence(group.id);
  const now = nowIso();
  const viewer: CareViewer = { role: "leader", userId: user.id, groupId: group.id };
  const timeline = visibleTimeline(viewer, evidence);
  const projected = timeline.map((p) => p.evidence);
  const analysis = await polishAnalysis(analyzeCare(projected, { now, scope: "leader" }));
  const prayerBoard = sortPrayerBoard(visiblePrayerBoard(viewer, evidence));
  const nowMs = Date.parse(now);
  const prayerAlerts = prayerBoard.filter((p) => {
    if (p.evidence.kind !== "prayer") return false;
    const tier = prayerSeverityOf(p.evidence);
    if (tier !== "crisis" && tier !== "concern") return false;
    const t = Date.parse(p.evidence.occurredAt);
    return !Number.isNaN(t) && t <= nowMs && nowMs - t <= PRAYER_SEVERITY_DAYS * DAY_MS;
  });
  const checkins = timeline.filter((p) => p.evidence.kind === "checkin");
  const ownCheckins = checkins.filter(
    (p) =>
      p.evidence.kind === "checkin" &&
      p.evidence.author.role === "leader" &&
      p.evidence.author.userId === user.id,
  );
  const sharedMemberCheckins = checkins.filter(
    (p) => p.evidence.kind === "checkin" && p.evidence.author.role === "member" && !p.redacted,
  );
  const followUps = timeline.filter((p) => p.evidence.kind === "follow_up");
  const supportRequests = timeline.filter((p) => p.evidence.kind === "support_request");
  const hubRecords = timeline.filter((p) =>
    ["care_note", "follow_up", "event", "attendance", "support_request"].includes(p.evidence.kind),
  );
  const [link, seasons, resources, catalog, church] = await Promise.all([
    care.getCareLinkForGroup(group.id),
    repo.listSeasons(group.id),
    repo.listResources(group.church_id),
    repo.listCatalog(group.church_id),
    repo.getChurch(group.church_id),
  ]);
  const journey = buildGroupJourney({ groupId: group.id, projected: timeline, now });
  const allowed = new Set(catalog.filter((c) => c.status === "allowed").map((c) => c.resource_id));
  const allowedResources = resources
    .filter((r) => allowed.has(r.id))
    .slice(0, 3)
    .map((r) => ({ id: r.id, title: r.title, title_zh: r.title_zh ?? null, url: r.url, description: r.description }));
  return {
    group,
    church,
    link,
    latestSeason: seasons[0] ?? null,
    analysis,
    trend: weeklyPulse(projected, { now }),
    timeline,
    prayerBoard,
    prayerAlerts,
    journey,
    ownCheckins,
    sharedMemberCheckins,
    followUps,
    supportRequests,
    hubRecords,
    leaderName: deriveLeaderName(projected) ?? user.display_name ?? null,
    resources: allowedResources,
  };
}

export async function getLeaderGroupSnapshots(
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<{ groupId: string; analysis: CareAnalysis; digest: WeeklyDigest }[]> {
  if (!repo.care) return [];
  const care = repo.care;
  const groups = await repo.listGroups(user);
  const now = nowIso();
  const out: { groupId: string; analysis: CareAnalysis; digest: WeeklyDigest }[] = [];
  for (const group of groups) {
    if (group.leader_id !== user.id) continue;
    const evidence = await care.listGroupEvidence(group.id);
    const timeline = visibleTimeline({ role: "leader", userId: user.id, groupId: group.id }, evidence);
    const projected = timeline.map((p) => p.evidence);
    const analysis = await polishAnalysis(analyzeCare(projected, { now, scope: "leader" }));
    const digest = buildWeeklyDigest(group.id, timeline, analysis, now);
    out.push({ groupId: group.id, analysis, digest });
  }
  return out;
}

export async function getPastorCareOverview(user: AppUser, repo: Repo = getRepo()): Promise<PastorOverview> {
  requirePastor(user);
  const care = requireCareRepo(repo);
  const [church, groups, churchEvidence, runs] = await Promise.all([
    repo.getChurch(user.church_id),
    repo.listGroups(user),
    care.listChurchEvidence(user.church_id),
    care.listConnectorRuns(user.church_id),
  ]);
  const rank = { crisis: 3, concern: 2, watch: 1, ok: 0 } as const;
  const evidenceByGroup = new Map<string, Evidence[]>();
  for (const evidence of churchEvidence) {
    if (!evidence.groupId) continue;
    const rows = evidenceByGroup.get(evidence.groupId) ?? [];
    rows.push(evidence);
    evidenceByGroup.set(evidence.groupId, rows);
  }
  const now = nowIso();
  const summaries: PastorGroupSummary[] = [];
  const queueInputs: TriageGroupInput[] = [];
  const churchGroupIds = new Set(groups.filter((g) => g.church_id === user.church_id).map((g) => g.id));
  let linkedRecords = 0;
  for (const group of groups) {
    if (group.church_id !== user.church_id) continue;
    const evidence = evidenceByGroup.get(group.id) ?? [];
    const viewer: CareViewer = { role: "pastor", userId: user.id, groupId: group.id };
    const timeline = visibleTimeline(viewer, evidence);
    const projected = timeline.map((p) => p.evidence);
    linkedRecords += timeline.length;
    const analysis = await polishAnalysis(analyzeCare(projected, { now, scope: "pastor" }));
    const prayers = timeline.filter((p) => p.evidence.kind === "prayer");
    const supportRequests = timeline.filter(
      (p) => p.evidence.kind === "support_request" && p.evidence.status === "open",
    );
    const followUps = timeline.flatMap((p) =>
      p.evidence.kind === "follow_up" && !p.redacted
        ? [{ id: p.evidence.id, title: p.evidence.title, status: p.evidence.status, dueAt: p.evidence.dueAt }]
        : [],
    );
    summaries.push({
      group,
      leaderName: deriveLeaderName(projected),
      analysis,
      prayers,
      supportRequests,
      timelineCount: timeline.length,
    });
    queueInputs.push({
      groupId: group.id,
      groupName: group.name,
      analysis,
      openSupportRequests: supportRequests.length,
      followUps,
    });
  }
  const churchWideViewer: CareViewer = { role: "pastor", userId: user.id, groupId: "" };
  linkedRecords += churchEvidence
    .filter((e) => !e.groupId || !churchGroupIds.has(e.groupId))
    .filter((e) => projectForViewer(churchWideViewer, e) !== null).length;
  summaries.sort((a, b) => rank[b.analysis.severity] - rank[a.analysis.severity] || a.group.name.localeCompare(b.group.name));
  return {
    church,
    groups: summaries,
    queue: buildAttentionQueue(queueInputs, now),
    hub: { linkedRecords, connectorRuns: runs.length },
  };
}

export async function getPastorGroupCare(user: AppUser, groupId: string, repo: Repo = getRepo()): Promise<PastorGroupCareData> {
  requirePastor(user);
  const care = requireCareRepo(repo);
  const group = await accessibleGroup(user, groupId, repo);
  const evidence = await care.listGroupEvidence(group.id);
  const now = nowIso();
  const viewer: CareViewer = { role: "pastor", userId: user.id, groupId: group.id };
  const timeline = visibleTimeline(viewer, evidence);
  const projected = timeline.map((p) => p.evidence);
  const analysis = await polishAnalysis(analyzeCare(projected, { now, scope: "pastor" }));
  const [seasons, resources, catalog, church] = await Promise.all([
    repo.listSeasons(group.id),
    repo.listResources(group.church_id),
    repo.listCatalog(group.church_id),
    repo.getChurch(group.church_id),
  ]);
  const journey = buildGroupJourney({ groupId: group.id, projected: timeline, now });
  const allowed = catalog.filter((c) => c.status === "allowed").length;
  return {
    group,
    church,
    analysis,
    timeline,
    trend: weeklyPulse(projected, { now }),
    journey,
    leaderName: deriveLeaderName(projected),
    latestSeason: seasons[0] ?? null,
    resourceStats: { total: resources.length, allowed },
  };
}

export async function getHubPageData(user: AppUser, repo: Repo = getRepo()): Promise<HubPageData> {
  requirePastor(user);
  const care = requireCareRepo(repo);
  const [church, groups, evidence, runs, catalog] = await Promise.all([
    repo.getChurch(user.church_id),
    repo.listGroups(user),
    care.listChurchEvidence(user.church_id),
    care.listConnectorRuns(user.church_id),
    repo.listCatalog(user.church_id),
  ]);
  const timeline = evidence
    .map((e) => projectForViewer({ role: "pastor", userId: user.id, groupId: e.groupId ?? "" }, e))
    .filter((p): p is ProjectedEvidence => p !== null)
    .sort((a, b) => b.evidence.occurredAt.localeCompare(a.evidence.occurredAt));
  return {
    church,
    groups,
    timeline,
    connectorRuns: runs,
    whatsappConfigured: isWhatsAppConfigured(),
    stats: {
      linkedRecords: timeline.length,
      connectorRuns: runs.length,
      openFollowUps: timeline.filter(
        (p) =>
          p.evidence.kind === "follow_up" &&
          !p.redacted &&
          (p.evidence.status === "open" || p.evidence.status === "contacted"),
      ).length,
      teachingResources: catalog.filter((c) => c.status === "allowed").length,
    },
  };
}

export async function createManualHubRecord(
  user: AppUser,
  raw: unknown,
  repo: Repo = getRepo(),
): Promise<{ ok: boolean; error?: "invalid" | "group_required" | "access" }> {
  requirePastor(user);
  const care = requireCareRepo(repo);
  const parsed = manualHubSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const input = parsed.data;
  const groupId = input.groupId.trim();
  if (input.kind === "event") {
    let gid: string | null = null;
    let churchId = user.church_id;
    if (groupId) {
      const group = await accessibleGroup(user, groupId, repo).catch(() => null);
      if (!group) return { ok: false, error: "access" };
      gid = group.id;
      churchId = group.church_id;
    }
    const id = randomUUID();
    const item: NewEvidence = {
      kind: "event",
      dedupeKey: `event:${id}`,
      churchId,
      groupId: gid,
      occurredAt: nowIso(),
      source: { kind: "native", channel: "event" },
      title: scrubPII(input.title).text,
      eventKind: "care_event",
      location: null,
    };
    await care.appendEvidence([item]);
    return { ok: true };
  }
  if (!groupId) return { ok: false, error: "group_required" };
  if (input.kind === "care_note") {
    const result = await createCareNote(groupId, user, input, "pastor", repo);
    return result.ok ? { ok: true } : { ok: false, error: "invalid" };
  }
  const result = await createFollowUp(
    groupId,
    user,
    { title: input.title, subject: input.subject, dueAt: input.dueAt, shareWithPastor: input.shareWithPastor },
    "pastor",
    repo,
  );
  return result.ok ? { ok: true } : { ok: false, error: "invalid" };
}

const LINK_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const whatsappInboundSchema = z.object({
  messageId: z.string().trim().min(1).max(200),
  fromPhoneE164: z.string().min(1).max(32),
  text: z.string().min(1).max(10_000),
});

export interface WhatsAppLinkCode {
  code: string;
  expiresAt: string;
}

export interface WhatsAppLinkPanelData {
  groupCode: string;
  configured: boolean;
  botPhoneDigits: string | null;
  activePhone: string | null;
  pending: WhatsAppLinkCode | null;
}

export type WhatsAppIngestOutcome = "linked" | "unlinked" | "note" | "flag" | "crisis" | "duplicate" | "refused";

export interface WhatsAppIngestResult {
  accepted: boolean;
  outcome: WhatsAppIngestOutcome;
  reply: string;
}

function whatsappTranslator() {
  return createTranslator({ locale: "en", messages: enMessages, namespace: "whatsapp" });
}

async function hasStaffConsent(user: AppUser, repo: Repo): Promise<boolean> {
  if (!repo.getStaffConsent) return true;
  return repo.getStaffConsent(user, PILOT_CONSENT_VERSION);
}

function generateLinkCode(): string {
  let code = "";
  for (let i = 0; i < 8; i++) code += LINK_CODE_ALPHABET[randomInt(LINK_CODE_ALPHABET.length)];
  return code;
}

export async function issueWhatsAppLinkCode(
  user: AppUser,
  groupId: string,
  repo: Repo = getRepo(),
  opts: { now?: string } = {},
): Promise<WhatsAppLinkCode> {
  if (user.role !== "leader") throw new AccessError("Leader role required");
  const group = await ownedGroup(user, groupId, repo);
  if (group.church_id !== user.church_id) throw new AccessError("Group not found");
  if (!(await hasStaffConsent(user, repo))) throw new AccessError("Staff consent required");
  const care = requireCareRepo(repo);
  const now = opts.now ?? nowIso();
  const code = generateLinkCode();
  const expiresAt = new Date(Date.parse(now) + WHATSAPP_LINK_CODE_TTL_MS).toISOString();
  await care.savePendingWhatsAppCode({ userId: user.id, churchId: group.church_id, code, expiresAt, now });
  return { code, expiresAt };
}

export async function getWhatsAppLinkPanelData(
  user: AppUser,
  groupId: string,
  repo: Repo = getRepo(),
  opts: { now?: string } = {},
): Promise<WhatsAppLinkPanelData> {
  if (user.role !== "leader") throw new AccessError("Leader role required");
  const group = await ownedGroup(user, groupId, repo);
  const care = requireCareRepo(repo);
  const state = await care.getWhatsAppBindingStateForUser(user.id, opts.now ?? nowIso());
  return {
    groupCode: groupCodeForId(group.id),
    configured: isWhatsAppConfigured(),
    botPhoneDigits: whatsappBotPhoneDigits(),
    activePhone: state.active?.phoneE164 ?? null,
    pending: state.pending,
  };
}

export async function revokeWhatsAppLink(
  user: AppUser,
  groupId: string,
  repo: Repo = getRepo(),
): Promise<void> {
  if (user.role !== "leader") throw new AccessError("Leader role required");
  await ownedGroup(user, groupId, repo);
  await requireCareRepo(repo).revokeWhatsAppBindingsForUser(user.id, nowIso());
}

function crisisReplyLines(confirmation: string, guidance: string, reviewUrl: string, header: string): string {
  return [
    header,
    ...HELPLINES.map((h) => `${h.name_en}: ${h.phone}`),
    confirmation,
    guidance,
    reviewUrl,
  ].join("\n");
}

function whatsappReviewUrl(groupId: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  const origin = configured || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");
  return `${origin}/leader/care/${groupId}`;
}

export async function ingestWhatsAppLeaderMessage(
  raw: unknown,
  repo: Repo = getRepo(),
  opts: { now?: string } = {},
): Promise<WhatsAppIngestResult> {
  const t = whatsappTranslator();
  const parsed = whatsappInboundSchema.safeParse(raw);
  if (!parsed.success) return { accepted: false, outcome: "refused", reply: t("formatHint") };
  const phone = normalizePhoneE164(parsed.data.fromPhoneE164);
  if (!phone) return { accepted: false, outcome: "refused", reply: t("formatHint") };
  const care = requireCareRepo(repo);
  const now = opts.now ?? nowIso();
  const cmd = parseLeaderCommand(parsed.data.text);

  if (cmd?.kind === "link") {
    const linked = await care.completeWhatsAppLink({ code: cmd.code, phoneE164: phone, now });
    return linked
      ? { accepted: true, outcome: "linked", reply: t("linkSuccess") }
      : { accepted: false, outcome: "refused", reply: t("linkInvalid") };
  }

  const binding = await care.getActiveWhatsAppBindingByPhone(phone);
  if (!binding) return { accepted: false, outcome: "refused", reply: t("unbound") };

  if (cmd?.kind === "unlink") {
    await care.revokeWhatsAppBindingsForUser(binding.userId, now);
    return { accepted: true, outcome: "unlinked", reply: t("unlinkSuccess") };
  }

  if (!cmd || (cmd.kind !== "note" && cmd.kind !== "flag")) {
    return { accepted: false, outcome: "refused", reply: t("formatHint") };
  }

  const user = repo.getUserById ? await repo.getUserById(binding.userId) : null;
  if (!user || user.role !== "leader" || user.church_id !== binding.churchId || !(await hasStaffConsent(user, repo))) {
    return { accepted: false, outcome: "refused", reply: t("unbound") };
  }

  const owned = (await repo.listGroups(user)).filter((g) => g.leader_id === user.id && g.church_id === user.church_id);
  const matched = owned.find((g) => constantTimeEquals(groupCodeForId(g.id), cmd.groupCode));
  if (!matched) return { accepted: false, outcome: "refused", reply: t("groupRefused") };
  const group = await ownedGroup(user, matched.id, repo).catch(() => null);
  if (!group || group.church_id !== binding.churchId) {
    return { accepted: false, outcome: "refused", reply: t("groupRefused") };
  }

  const isCrisis = keywordCrisis(cmd.text);
  const scrubbed = scrubPII(cmd.text).text.slice(0, 1000);
  const dedupeKey = `whatsapp:${parsed.data.messageId}`;

  let item: NewEvidence;
  if (isCrisis || cmd.kind === "flag") {
    item = {
      kind: "support_request",
      dedupeKey,
      churchId: group.church_id,
      groupId: group.id,
      occurredAt: now,
      source: { kind: "native", channel: "support_request" },
      leaderId: user.id,
      leaderName: displayNameOf(user),
      message: scrubbed || null,
      status: "open",
      resolvedAt: null,
      consentVersion: PILOT_CONSENT_VERSION,
    };
  } else {
    item = {
      kind: "care_note",
      dedupeKey,
      churchId: group.church_id,
      groupId: group.id,
      occurredAt: now,
      source: { kind: "native", channel: "care_note" },
      title: defaultCareRecordTitle("care_note", user.locale, now),
      body: scrubbed,
      subject: null,
      authorId: user.id,
      authorName: displayNameOf(user) || null,
      shareWithPastor: false,
      consentVersion: PILOT_CONSENT_VERSION,
    };
  }

  const res = await appendCareEvidence(care, item, true);
  const reviewUrl = whatsappReviewUrl(group.id);

  if (isCrisis) {
    const header = t("crisisHeader");
    const guidance = t("crisisGuidance");
    if (res.inserted === 1) {
      return { accepted: true, outcome: "crisis", reply: crisisReplyLines(t("crisisSaved"), guidance, reviewUrl, header) };
    }
    return { accepted: false, outcome: "duplicate", reply: crisisReplyLines(t("crisisAlreadyRecorded"), guidance, reviewUrl, header) };
  }

  if (res.inserted !== 1) {
    return { accepted: false, outcome: "duplicate", reply: t("alreadyRecorded", { url: reviewUrl }) };
  }
  return {
    accepted: true,
    outcome: cmd.kind === "flag" ? "flag" : "note",
    reply: t("saved", { url: reviewUrl }),
  };
}

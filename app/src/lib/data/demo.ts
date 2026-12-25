import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { CatalogEntry, ResourceTag } from "../engine/recommend";
import { cosine } from "../engine/recommend";
import { mockEmbedding } from "../engine/text";
import { keywordCrisis, scrubPII } from "../engine/pii";
import { keywordTags } from "../engine/text";
import { syntheticAnswers } from "../engine/synthetic";
import { loadCatalogSeeds } from "../catalog/load";
import { offlineTags, resourceEmbeddingText } from "../catalog/parse";
import type { GroupNeedProfile } from "../engine/needs";
import { mergeEvidence } from "../care/ingest";
import { upsertLeaderSurveyRow, type LeaderSurveyDraft, type LeaderSurveyResponse, type SurveyPhase } from "../pilot/survey";
import { buildPilotScorecard } from "../pilot/scorecard";
import type { CareRepo, FollowUpStatusUpdate } from "../care/repo";
import {
  scoreCbiPersonal,
  WELLBEING_CONSENT_VERSION,
  type WellbeingAssessment,
  type WellbeingConsent,
  type WellbeingConsentInput,
  type WellbeingRepo,
} from "../care/wellbeing";
import { CONNECTOR_ADAPTERS, getConnectorAdapter } from "../connectors/adapters";
import { countSnapshot } from "../connectors/canonical";
import { diffSnapshot } from "../connectors/merge";
import { loadSampleFiles } from "../connectors/samples";
import type {
  ConnectorImportResult,
  ConnectorPreview,
  ConnectorRepo,
  ConnectorSourceState,
  ConnectorSourceStatus,
  ConnectorStoreSnapshot,
  SourceGroup,
  SourceId,
  SourceMembership,
  SourcePerson,
  SourceSignup,
} from "../connectors/types";
import type {
  AttendanceEvidence,
  CareLink,
  CareNoteEvidence,
  CheckinEvidence,
  ConnectorRun,
  EventEvidence,
  Evidence,
  FollowUpEvidence,
  FollowUpStatus,
  NewEvidence,
  PrayerEvidence,
  Rating,
  SupportRequestEvidence,
} from "../care/types";
import type {
  AppUser,
  CatalogResource,
  Church,
  Group,
  Locale,
  NeedProfileRow,
  NewResource,
  NewResponse,
  RecommendationRow,
  Repo,
  Season,
  SessionPlanRow,
  SurveyResponse,
} from "./types";

export const DEMO_COOKIE = "demo_user";
export const DEMO_TOKEN = "demo";

interface DemoDb {
  version: number;
  churches: Church[];
  users: AppUser[];
  groups: Group[];
  seasons: Season[];
  responses: SurveyResponse[];
  observations: { season_id: string; tag_key: string; value: number }[];
  profiles: NeedProfileRow[];
  resources: (Omit<CatalogResource, "embedding"> & { tag_sources: Record<string, "ai" | "pastor"> })[];
  catalog: (CatalogEntry & { church_id: string })[];
  recommendations: RecommendationRow[];
  plans: SessionPlanRow[];
  evidence: Evidence[];
  connectorRuns: ConnectorRun[];
  connectorPeople: SourcePerson[];
  connectorGroups: SourceGroup[];
  connectorMemberships: SourceMembership[];
  connectorSignups: SourceSignup[];
  connectorSourceStatus: ConnectorSourceState[];
  connectorImportRuns: ConnectorImportResult[];
  careLinks: CareLink[];
  pilotConsents: { user_id: string; church_id: string; role: string; consent_version: string; accepted_at: string }[];
  leaderSurveys: LeaderSurveyResponse[];
  wellbeingConsents: WellbeingConsent[];
  wellbeingAssessments: WellbeingAssessment[];
}

const DB_VERSION = 8;
const PREVIEW_SAMPLE_LIMIT = 5;
const now = () => new Date().toISOString();

function dbFile(): string {
  if (process.env.DEMO_DATA_FILE) return process.env.DEMO_DATA_FILE;
  const base = process.env.VERCEL ? os.tmpdir() : path.join(process.cwd(), ".data");
  return path.join(base, "demo-db.json");
}

export function buildDemoDb(): DemoDb {
  const nowMs = Date.now();
  const pilotStartedAt = new Date(nowMs - 21 * 86_400_000).toISOString();
  const afterSurveyAt = new Date(nowMs + 7 * 86_400_000).toISOString();
  const cycleKey = pilotStartedAt.slice(0, 10);
  const church: Church = {
    id: "church-demo",
    name: "Grace Community Church (demo)",
    locale: "en",
    invite_code: "DEMO-INVITE",
    pilot_key: "demo",
    pilot_started_at: pilotStartedAt,
    after_survey_at: afterSurveyAt,
    pilot_active: true,
  };
  const users: AppUser[] = [
    { id: "user-pastor", email: "pastor@example.org", role: "pastor", church_id: church.id, display_name: "Pastor Demo", locale: "en" },
    { id: "user-leader", email: "leader@example.org", role: "leader", church_id: church.id, display_name: "Leader Demo", locale: "en" },
    { id: "user-leader-2", email: "leader2@example.org", role: "leader", church_id: church.id, display_name: "May Chan", locale: "en" },
  ];
  const group: Group = {
    id: "group-demo",
    church_id: church.id,
    leader_id: "user-leader",
    name: "Tuesday Night Care Group",
    locale: "en",
    has_rightnow_access: true,
    created_at: now(),
  };
  const group2: Group = {
    id: "group-demo-2",
    church_id: church.id,
    leader_id: "user-leader-2",
    name: "Friday Women's Group",
    locale: "en",
    has_rightnow_access: true,
    created_at: now(),
  };
  const careLinks: CareLink[] = [
    { token: "demo-care", groupId: group.id, churchId: church.id, active: true },
    { token: "demo-care-2", groupId: group2.id, churchId: church.id, active: true },
  ];
  const season: Season = {
    id: "season-demo",
    group_id: group.id,
    name: "Spring term",
    status: "open",
    survey_token: DEMO_TOKEN,
    target_weeks: 6,
    opened_at: now(),
    created_at: now(),
  };
  const responses: SurveyResponse[] = syntheticAnswers(8, { seed: 2027, knowledge: 0.4, themes: ["anxiety", "rest", "ot_narrative"] }).map(
    (s, i) => {
      const scrubbed = s.freeText ? scrubPII(s.freeText).text : null;
      return {
        id: `resp-${i}`,
        season_id: season.id,
        created_at: now(),
        locale: s.locale as Locale,
        answers: s.answers,
        free_text_scrubbed: scrubbed,
        free_text_tags: Object.fromEntries(keywordTags(scrubbed ?? "").map((t) => [t.tag, 0.6])),
        share_with_leader: i % 3 === 0,
        display_name: i % 3 === 0 ? ["Ka Yan", "Ben", "Grace"][i / 3] ?? null : null,
        crisis_flag: keywordCrisis(scrubbed ?? ""),
      };
    },
  );
  const base = Date.now();
  const ago = (days: number) => new Date(base - days * 86_400_000).toISOString();
  const native = { kind: "native" as const };
  const score = (n: number) => n as Rating;
  const evidence: Evidence[] = [];

  const priorScores: [number, number, number, number][] = [
    [5, 5, 4, 5],
    [4, 4, 4, 4],
    [5, 4, 5, 4],
    [4, 5, 4, 5],
    [4, 4, 5, 4],
    [5, 4, 5, 4],
  ];
  [27, 25, 23, 21, 19, 17].forEach((days, i) => {
    const [walk, prayer, fellowship, peace] = priorScores[i];
    const item: CheckinEvidence = {
      id: `ev-checkin-prior-${i}`,
      dedupeKey: `checkin:seed-prior-${i}`,
      churchId: church.id,
      groupId: group.id,
      occurredAt: ago(days),
      createdAt: ago(days),
      source: { ...native, channel: "checkin" },
      kind: "checkin",
      author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
      answers: { walk: score(walk), prayer: score(prayer), fellowship: score(fellowship), peace: score(peace) },
      note: null,
      themes: {},
      wantsContact: false,
      crisis: false,
    };
    evidence.push(item);
  });

  const checkin = (
    id: string,
    groupId: string,
    author: CheckinEvidence["author"],
    days: number,
    answers: Record<string, number>,
    extra: Partial<Pick<CheckinEvidence, "note" | "themes" | "wantsContact" | "crisis">> = {},
  ): CheckinEvidence => ({
    id,
    dedupeKey: `checkin:${id}`,
    churchId: church.id,
    groupId,
    occurredAt: ago(days),
    createdAt: ago(days),
    source: { ...native, channel: "checkin" },
    kind: "checkin",
    author,
    answers: {
      walk: score(answers.walk),
      prayer: score(answers.prayer),
      fellowship: score(answers.fellowship),
      peace: score(answers.peace),
      ...(answers.capacity != null ? { capacity: score(answers.capacity) } : {}),
    },
    note: extra.note ?? null,
    themes: extra.themes ?? {},
    wantsContact: extra.wantsContact ?? false,
    crisis: extra.crisis ?? false,
  });

  evidence.push(
    checkin("ev-checkin-leader-12", group.id, { role: "leader", userId: "user-leader", displayName: "Leader Demo", shareWithPastor: true }, 12, { walk: 4, prayer: 4, fellowship: 4, peace: 4, capacity: 3 }),
    checkin("ev-checkin-leader-6", group.id, { role: "leader", userId: "user-leader", displayName: "Leader Demo", shareWithPastor: true }, 6, { walk: 4, prayer: 4, fellowship: 4, peace: 2, capacity: 2 }),
    checkin("ev-checkin-leader-2", group.id, { role: "leader", userId: "user-leader", displayName: "Leader Demo", shareWithPastor: true }, 2, { walk: 2, prayer: 2, fellowship: 3, peace: 2, capacity: 2 }, {
      note: "Carrying a lot and feeling under-equipped to shepherd through grief.",
      themes: { rest: 1, grief: 2, anxiety: 1 },
    }),
    checkin("ev-checkin-kayan", group.id, { role: "member", displayName: "Ka Yan", shareWithLeader: true, shareWithPastor: true }, 5, { walk: 3, prayer: 3, fellowship: 4, peace: 3 }),
    checkin("ev-checkin-ben", group.id, { role: "member", displayName: "Ben", shareWithLeader: true, shareWithPastor: true }, 4, { walk: 4, prayer: 4, fellowship: 4, peace: 4 }, {
      note: "Work has been stressful, but prayer is helping.",
      themes: { anxiety: 1, work_purpose: 1 },
    }),
    checkin("ev-checkin-anon-3", group.id, { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false }, 3, { walk: 2, prayer: 2, fellowship: 2, peace: 2 }, {
      note: "Feeling lonely since moving here; I want to pray more.",
      themes: { loneliness: 2, prayer: 2 },
    }),
    checkin("ev-checkin-anon-1", group.id, { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false }, 1, { walk: 1, prayer: 2, fellowship: 2, peace: 1 }, {
      note: "Some days I feel hopeless and don't want to go on.",
      themes: { hope: 2, loneliness: 1 },
      wantsContact: true,
      crisis: true,
    }),
    checkin("ev-checkin-g2-may-12", group2.id, { role: "leader", userId: "user-leader-2", displayName: "May Chan", shareWithPastor: true }, 12, { walk: 5, prayer: 5, fellowship: 5, peace: 5, capacity: 4 }),
    checkin("ev-checkin-g2-may-5", group2.id, { role: "leader", userId: "user-leader-2", displayName: "May Chan", shareWithPastor: true }, 5, { walk: 4, prayer: 4, fellowship: 4, peace: 4, capacity: 4 }),
    checkin("ev-checkin-g2-grace", group2.id, { role: "member", displayName: "Grace", shareWithLeader: true, shareWithPastor: true }, 4, { walk: 4, prayer: 4, fellowship: 4, peace: 4 }),
    checkin("ev-checkin-g2-anon", group2.id, { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: true }, 3, { walk: 4, prayer: 4, fellowship: 4, peace: 4 }),
  );

  const prayer = (
    id: string,
    groupId: string,
    author: PrayerEvidence["author"],
    days: number,
    body: string,
    extra: Partial<Pick<PrayerEvidence, "visibility" | "shareWithPastor" | "status" | "answeredAt" | "prayedCount" | "themes" | "crisis">> = {},
  ): PrayerEvidence => ({
    id,
    dedupeKey: `prayer:${id}`,
    churchId: church.id,
    groupId,
    occurredAt: ago(days),
    createdAt: ago(days),
    source: { ...native, channel: "prayer" },
    kind: "prayer",
    body,
    themes: extra.themes ?? {},
    author,
    visibility: extra.visibility ?? "group",
    shareWithPastor: extra.shareWithPastor ?? false,
    status: extra.status ?? "open",
    answeredAt: extra.answeredAt ?? null,
    prayedCount: extra.prayedCount ?? 0,
    crisis: extra.crisis ?? false,
  });

  evidence.push(
    prayer("ev-prayer-1", group.id, { role: "member", displayName: null }, 3, "Please pray for my mother who is in hospital. I feel alone in this.", {
      visibility: "group",
      shareWithPastor: true,
      prayedCount: 4,
      themes: { loneliness: 2, grief: 1 },
    }),
    prayer("ev-prayer-2", group.id, { role: "member", displayName: "Ka Yan" }, 8, "Thank you - my job interview went well!", {
      visibility: "group",
      shareWithPastor: false,
      status: "answered",
      answeredAt: ago(4),
      prayedCount: 7,
      themes: { work_purpose: 1 },
    }),
    prayer("ev-prayer-3", group.id, { role: "member", displayName: null }, 2, "I'm wrestling with doubt and finding it hard to pray.", {
      visibility: "leaders",
      shareWithPastor: false,
      prayedCount: 1,
      themes: { doubt: 1, prayer: 1 },
    }),
    prayer("ev-prayer-4", group.id, { role: "leader", userId: "user-leader", displayName: "Leader Demo" }, 4, "Pray for wisdom and rest as I shepherd this group.", {
      visibility: "group",
      shareWithPastor: true,
      prayedCount: 5,
      themes: { rest: 1 },
    }),
    prayer("ev-prayer-5", group.id, { role: "member", displayName: null }, 6, "Please pray for my family relationships.", {
      visibility: "group",
      shareWithPastor: false,
      prayedCount: 2,
      themes: { relationships: 1 },
    }),
    prayer("ev-prayer-g2-1", group2.id, { role: "leader", userId: "user-leader-2", displayName: "May Chan" }, 3, "Pray for our group to grow in trust.", {
      visibility: "group",
      shareWithPastor: true,
      prayedCount: 3,
      themes: { community: 1 },
    }),
    prayer("ev-prayer-g2-2", group2.id, { role: "member", displayName: null }, 2, "Please pray for my studies.", {
      visibility: "group",
      shareWithPastor: true,
      prayedCount: 1,
      themes: { anxiety: 1 },
    }),
  );

  const hubBase = (id: string, groupId: string | null, days: number, source: Evidence["source"]) => ({
    id,
    dedupeKey: `seed:${id}`,
    churchId: church.id,
    groupId,
    occurredAt: ago(days),
    createdAt: ago(days),
    source,
  });

  const note = (
    id: string,
    groupId: string,
    days: number,
    title: string,
    body: string,
    subject: string | null,
    authorId: string,
    authorName: string,
    shareWithPastor: boolean,
  ): CareNoteEvidence => ({
    ...hubBase(id, groupId, days, { ...native, channel: "care_note" }),
    groupId,
    kind: "care_note",
    title,
    body,
    subject,
    authorId,
    authorName,
    shareWithPastor,
  });

  const followUp = (
    id: string,
    groupId: string,
    days: number,
    title: string,
    subject: string | null,
    dueDays: number,
    status: FollowUpStatus,
    shareWithPastor: boolean,
  ): FollowUpEvidence => ({
    ...hubBase(id, groupId, days, { ...native, channel: "follow_up" }),
    groupId,
    kind: "follow_up",
    title,
    subject,
    dueAt: ago(dueDays),
    status,
    contactedAt: null,
    completedAt: status === "done" ? ago(dueDays - 1) : null,
    shareWithPastor,
    statusHistory: [],
  });

  const event = (id: string, groupId: string | null, days: number, title: string, eventKind: EventEvidence["eventKind"], location: string | null): EventEvidence => ({
    ...hubBase(id, groupId, days, { ...native, channel: "event" }),
    kind: "event",
    title,
    eventKind,
    location,
  });

  const attendance = (id: string, groupId: string | null, days: number, eventName: string, eventKind: AttendanceEvidence["eventKind"], attended: number, invited: number | null): AttendanceEvidence => ({
    ...hubBase(id, groupId, days, { ...native, channel: "attendance" }),
    kind: "attendance",
    eventKind,
    eventName,
    attended,
    invited,
  });

  const support: SupportRequestEvidence = {
    ...hubBase("ev-support-1", group.id, 1, { ...native, channel: "support_request" }),
    groupId: group.id,
    kind: "support_request",
    leaderId: "user-leader",
    leaderName: "Leader Demo",
    message: "I feel under-equipped to support a member walking through grief.",
    status: "open",
    resolvedAt: null,
  };

  evidence.push(
    note("ev-note-1", group.id, 2, "Hospital visit follow-up", "Called Ka Yan about her mother's hospital stay; she sounded exhausted but grateful for prayer.", "Ka Yan", "user-leader", "Leader Demo", true),
    note("ev-note-2", group.id, 5, "After-group note", "Several members stayed to talk about work stress.", null, "user-leader", "Leader Demo", false),
    followUp("ev-followup-1", group.id, 9, "Check in with Ben after two missed meetings", "Ben", 8, "open", true),
    followUp("ev-followup-2", group.id, 10, "Send study guide to Grace", "Grace", 9, "done", false),
    support,
    event("ev-event-1", group.id, 7, "Sunday service", "service", "Main hall"),
    event("ev-event-2", null, 3, "Advent Prayer Workshop", "workshop", "Church hall"),
    attendance("ev-att-1", group.id, 21, "Sunday Service", "service", 14, 20),
    attendance("ev-att-2", group.id, 14, "Sunday Service", "service", 13, 20),
    attendance("ev-att-3", group.id, 7, "Sunday Service", "service", 9, 20),
    attendance("ev-att-4", group.id, 1, "Sunday Service", "service", 8, 20),
    attendance("ev-att-5", group.id, 5, "Alpha course - week 3", "class", 3, 5),
    note("ev-note-g2-1", group2.id, 3, "Prayer walk follow-up", "Walked and prayed with two members after the workshop; both said they felt encouraged.", null, "user-leader-2", "May Chan", true),
    attendance("ev-att-g2-1", group2.id, 14, "Sunday Service", "service", 6, 6),
    attendance("ev-att-g2-2", group2.id, 7, "Sunday Service", "service", 6, 6),
    followUp("ev-followup-g2-1", group2.id, 11, "Welcome call to new member", null, 10, "done", true),
  );

  const connectorRuns: ConnectorRun[] = [
    { id: "run-seed-1", churchId: church.id, connectorId: "care_notes", importedBy: "user-pastor", importedAt: ago(2), inserted: 2, skipped: 0, errors: 0 },
    { id: "run-seed-2", churchId: church.id, connectorId: "attendance", importedBy: "user-pastor", importedAt: ago(1), inserted: 5, skipped: 0, errors: 0 },
    { id: "run-seed-3", churchId: church.id, connectorId: "follow_ups", importedBy: "user-pastor", importedAt: ago(3), inserted: 2, skipped: 0, errors: 0 },
    { id: "run-seed-4", churchId: church.id, connectorId: "teaching_resources", importedBy: "user-pastor", importedAt: ago(4), inserted: 10, skipped: 0, errors: 0 },
  ];

  const resources = loadCatalogSeeds().map(({ hint_tags, ...seed }) => {
    const tags = offlineTags({ ...seed, hint_tags });
    return {
      ...seed,
      id: seed.external_id,
      church_id: null,
      tags,
      tag_status: "ai" as const,
      tag_sources: Object.fromEntries(tags.map((t) => [t.tag, "ai" as const])),
    };
  });
  const leaderSurveys: LeaderSurveyResponse[] = [
    {
      id: "survey-demo-before",
      churchId: church.id,
      groupId: group.id,
      leaderId: "user-leader",
      phase: "before",
      cycleKey,
      answers: { confidence_support: 3, awareness_wellbeing: 3, crisis_clarity: 2, church_support: 3, prep_burden: 3, overall_satisfaction: 3 },
      comment: null,
      submittedAt: ago(20),
    },
    {
      id: "survey-demo-after",
      churchId: church.id,
      groupId: group.id,
      leaderId: "user-leader",
      phase: "after",
      cycleKey,
      answers: { confidence_support: 4, awareness_wellbeing: 4, crisis_clarity: 4, church_support: 4, prep_burden: 4, overall_satisfaction: 4 },
      comment: null,
      submittedAt: ago(6),
    },
  ];
  const wellbeingConsents: WellbeingConsent[] = [
    {
      leaderId: "user-leader",
      churchId: church.id,
      consentVersion: WELLBEING_CONSENT_VERSION,
      acceptedAt: ago(61),
      withdrawnAt: null,
    },
  ];
  const olderWellbeingAnswers = {
    tired: 75,
    physically_exhausted: 75,
    emotionally_exhausted: 75,
    cant_take_it: 50,
    worn_out: 100,
    weak_illness: 75,
  } as const;
  const newerWellbeingAnswers = {
    tired: 50,
    physically_exhausted: 50,
    emotionally_exhausted: 75,
    cant_take_it: 25,
    worn_out: 50,
    weak_illness: 50,
  } as const;
  const wellbeingAssessments: WellbeingAssessment[] = [
    {
      id: "wellbeing-demo-1",
      churchId: church.id,
      groupId: group.id,
      leaderId: "user-leader",
      answers: { ...olderWellbeingAnswers },
      score: scoreCbiPersonal(olderWellbeingAnswers)!.score,
      submittedAt: ago(60),
      shareWithPastor: false,
      consentVersion: WELLBEING_CONSENT_VERSION,
    },
    {
      id: "wellbeing-demo-2",
      churchId: church.id,
      groupId: group.id,
      leaderId: "user-leader",
      answers: { ...newerWellbeingAnswers },
      score: scoreCbiPersonal(newerWellbeingAnswers)!.score,
      submittedAt: ago(30),
      shareWithPastor: true,
      consentVersion: WELLBEING_CONSENT_VERSION,
    },
  ];
  return {
    version: DB_VERSION,
    churches: [church],
    users,
    groups: [group, group2],
    seasons: [season],
    responses,
    observations: [],
    profiles: [],
    resources,
    catalog: resources.map((r) => ({ church_id: church.id, resource_id: r.id, status: "allowed", priority: 0.5, notes: null })),
    recommendations: [],
    plans: [],
    evidence,
    connectorRuns,
    connectorPeople: [],
    connectorGroups: [],
    connectorMemberships: [],
    connectorSignups: [],
    connectorSourceStatus: [],
    connectorImportRuns: [],
    careLinks,
    pilotConsents: [],
    leaderSurveys,
    wellbeingConsents,
    wellbeingAssessments,
  };
}

let cache: DemoDb | null = null;
const embeddingCache = new Map<string, number[]>();

function load(): DemoDb {
  if (cache) return cache;
  const file = dbFile();
  try {
    const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as DemoDb;
    if (parsed.version === DB_VERSION) {
      cache = parsed;
      return parsed;
    }
  } catch {
    // fall through to seeding
  }
  cache = buildDemoDb();
  save();
  return cache;
}

function save() {
  if (!cache) return;
  const file = dbFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cache));
}

export function resetDemoDb() {
  cache = buildDemoDb();
  save();
}

function embeddingFor(r: Pick<CatalogResource, "id" | "title" | "description" | "tags">): number[] {
  const key = `${r.id}:${r.tags.map((t) => t.tag).join(",")}`;
  let e = embeddingCache.get(key);
  if (!e) {
    e = mockEmbedding(resourceEmbeddingText(r));
    embeddingCache.set(key, e);
  }
  return e;
}

export class DemoRepo implements Repo, CareRepo, ConnectorRepo, WellbeingRepo {
  readonly kind = "demo" as const;
  readonly care = this;
  readonly connectors = this;
  readonly wellbeing = this;

  async getCurrentUser(): Promise<AppUser | null> {
    const id = (await cookies()).get(DEMO_COOKIE)?.value;
    if (!id) return null;
    return load().users.find((u) => u.id === id) ?? null;
  }

  async getChurch(id: string) {
    return load().churches.find((c) => c.id === id) ?? null;
  }

  async listGroups(user: AppUser) {
    return load().groups.filter((g) => (user.role === "pastor" ? g.church_id === user.church_id : g.leader_id === user.id));
  }
  async getGroup(id: string) {
    return load().groups.find((g) => g.id === id) ?? null;
  }
  async createGroup(user: AppUser, input: { name: string; locale: Locale; has_rightnow_access: boolean }) {
    const g: Group = { id: randomUUID(), church_id: user.church_id, leader_id: user.id, created_at: now(), ...input };
    load().groups.push(g);
    save();
    return g;
  }
  async updateGroup(id: string, patch: Partial<Pick<Group, "name" | "locale" | "has_rightnow_access">>) {
    const g = load().groups.find((x) => x.id === id);
    if (g) Object.assign(g, patch);
    save();
  }

  async listSeasons(groupId: string) {
    return load()
      .seasons.filter((s) => s.group_id === groupId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async getSeason(id: string) {
    return load().seasons.find((s) => s.id === id) ?? null;
  }
  async createSeason(input: { group_id: string; name: string; target_weeks: number }) {
    const s: Season = {
      id: randomUUID(),
      status: "draft",
      survey_token: randomUUID().replace(/-/g, ""),
      opened_at: null,
      created_at: now(),
      ...input,
    };
    load().seasons.push(s);
    save();
    return s;
  }
  async updateSeason(id: string, patch: Partial<Pick<Season, "name" | "status" | "target_weeks" | "opened_at">>) {
    const s = load().seasons.find((x) => x.id === id);
    if (s) Object.assign(s, patch);
    save();
  }

  async getSurveyByToken(token: string) {
    const db = load();
    const s = db.seasons.find((x) => x.survey_token === token);
    if (!s) return null;
    const g = db.groups.find((x) => x.id === s.group_id)!;
    return { season_id: s.id, season_name: s.name, group_name: g.name, group_locale: g.locale, status: s.status };
  }
  async submitResponse(token: string, r: NewResponse) {
    const db = load();
    const s = db.seasons.find((x) => x.survey_token === token && x.status === "open");
    if (!s) throw new Error("survey not open");
    db.responses.push({
      ...r,
      display_name: r.share_with_leader ? r.display_name : null,
      id: randomUUID(),
      season_id: s.id,
      created_at: now(),
    });
    save();
  }
  async listResponses(seasonId: string) {
    return load().responses.filter((r) => r.season_id === seasonId);
  }

  async getObservations(seasonId: string) {
    return Object.fromEntries(load().observations.filter((o) => o.season_id === seasonId).map((o) => [o.tag_key, o.value]));
  }
  async setObservations(seasonId: string, values: Record<string, number | null>) {
    const db = load();
    db.observations = db.observations.filter((o) => !(o.season_id === seasonId && o.tag_key in values));
    for (const [tag_key, value] of Object.entries(values)) if (value != null) db.observations.push({ season_id: seasonId, tag_key, value });
    save();
  }

  async getNeedProfile(seasonId: string) {
    return load().profiles.find((p) => p.season_id === seasonId) ?? null;
  }
  async saveNeedProfile(seasonId: string, profile: GroupNeedProfile) {
    const db = load();
    db.profiles = db.profiles.filter((p) => p.season_id !== seasonId);
    db.profiles.push({ season_id: seasonId, profile, computed_at: now() });
    save();
  }

  async listResources(churchId: string): Promise<CatalogResource[]> {
    return load().resources.filter((r) => r.church_id == null || r.church_id === churchId);
  }
  async getResource(id: string) {
    return load().resources.find((r) => r.id === id) ?? null;
  }
  async createResources(churchId: string, items: NewResource[]) {
    const db = load();
    let n = 0;
    for (const item of items) {
      const existing = db.resources.find((r) => r.external_id && r.external_id === item.external_id && r.church_id === churchId);
      const id = existing?.id ?? randomUUID();
      const row = {
        ...item,
        id,
        church_id: churchId,
        tag_status: "ai" as const,
        tag_sources: Object.fromEntries(item.tags.map((t) => [t.tag, "ai" as const])),
      };
      if (existing) Object.assign(existing, row);
      else {
        db.resources.push(row);
        db.catalog.push({ church_id: churchId, resource_id: id, status: "allowed", priority: 0.5, notes: null });
      }
      n++;
    }
    save();
    return n;
  }
  async setResourceTags(resourceId: string, tags: ResourceTag[], source: "ai" | "pastor") {
    const r = load().resources.find((x) => x.id === resourceId);
    if (!r) return;
    r.tags = tags;
    r.tag_sources = Object.fromEntries(tags.map((t) => [t.tag, source]));
    r.tag_status = source === "pastor" ? "reviewed" : "ai";
    save();
  }
  async vectorRank(queryText: string, candidateIds: string[], n: number) {
    const q = mockEmbedding(queryText);
    const ids = new Set(candidateIds);
    return load()
      .resources.filter((r) => ids.has(r.id))
      .map((r) => ({ id: r.id, s: cosine(q, embeddingFor(r)) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, n)
      .map((x) => x.id);
  }

  async listCatalog(churchId: string): Promise<CatalogEntry[]> {
    return load()
      .catalog.filter((c) => c.church_id === churchId)
      .map(({ church_id: _c, ...e }) => e);
  }
  async upsertCatalogEntry(churchId: string, entry: CatalogEntry) {
    const db = load();
    const existing = db.catalog.find((c) => c.church_id === churchId && c.resource_id === entry.resource_id);
    if (existing) Object.assign(existing, entry);
    else db.catalog.push({ church_id: churchId, ...entry });
    save();
  }

  async listRecommendations(seasonId: string) {
    return load()
      .recommendations.filter((r) => r.season_id === seasonId)
      .sort((a, b) => a.rank - b.rank);
  }
  async replaceRecommendations(seasonId: string, rows: Omit<RecommendationRow, "id" | "season_id" | "created_at" | "feedback">[]) {
    const db = load();
    db.recommendations = db.recommendations.filter((r) => r.season_id !== seasonId);
    for (const row of rows) db.recommendations.push({ ...row, id: randomUUID(), season_id: seasonId, created_at: now(), feedback: null });
    save();
  }
  async getRecommendation(id: string) {
    return load().recommendations.find((r) => r.id === id) ?? null;
  }
  async addFeedback(id: string, fb: { action: "picked" | "dismissed"; rating?: number | null; comment?: string | null }) {
    const r = load().recommendations.find((x) => x.id === id);
    if (!r) return;
    r.feedback = { action: fb.action, rating: fb.rating ?? r.feedback?.rating ?? null, comment: fb.comment ?? r.feedback?.comment ?? null };
    save();
  }
  async pickedResourceIds(groupId: string, excludeSeasonId: string) {
    const db = load();
    const seasonIds = new Set(db.seasons.filter((s) => s.group_id === groupId && s.id !== excludeSeasonId).map((s) => s.id));
    return db.recommendations.filter((r) => seasonIds.has(r.season_id) && r.feedback?.action === "picked").map((r) => r.resource_id);
  }

  async listSessionPlans(seasonId: string) {
    return load()
      .plans.filter((p) => p.season_id === seasonId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async saveSessionPlan(input: Omit<SessionPlanRow, "id" | "created_at">) {
    const row: SessionPlanRow = { ...input, id: randomUUID(), created_at: now() };
    load().plans.push(row);
    save();
    return row;
  }

  async getCareLink(token: string) {
    return load().careLinks.find((l) => l.token === token) ?? null;
  }
  async getCareLinkForGroup(groupId: string) {
    const links = load().careLinks.filter((l) => l.groupId === groupId);
    return links.find((l) => l.active) ?? links[0] ?? null;
  }
  async listGroupEvidence(groupId: string) {
    return load().evidence.filter((e) => e.groupId === groupId);
  }
  async listChurchEvidence(churchId: string) {
    return load().evidence.filter((e) => e.churchId === churchId);
  }
  async appendEvidence(items: NewEvidence[]) {
    const db = load();
    const { next, inserted, skipped } = mergeEvidence(db.evidence, items);
    const createdAt = now();
    for (const item of next) db.evidence.push({ ...item, consentVersion: item.consentVersion ?? null, id: randomUUID(), createdAt } as Evidence);
    if (next.length) save();
    return { inserted, skipped };
  }
  async updateFollowUp(id: string, update: FollowUpStatusUpdate) {
    const item = load().evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === id);
    if (!item) return;
    item.status = update.status;
    item.contactedAt = update.contactedAt;
    item.completedAt = update.completedAt;
    item.statusHistory = [...update.statusHistory];
    save();
  }
  async updatePrayerStatus(id: string, status: PrayerEvidence["status"], answeredAt: string | null) {
    const item = load().evidence.find((e): e is PrayerEvidence => e.kind === "prayer" && e.id === id);
    if (!item) return;
    item.status = status;
    item.answeredAt = answeredAt;
    save();
  }
  async incrementPrayed(id: string) {
    const item = load().evidence.find((e): e is PrayerEvidence => e.kind === "prayer" && e.id === id);
    if (!item) return;
    item.prayedCount += 1;
    save();
  }
  async resolveSupportRequest(id: string, resolvedAt: string) {
    const item = load().evidence.find((e): e is SupportRequestEvidence => e.kind === "support_request" && e.id === id);
    if (!item) return;
    item.status = "resolved";
    item.resolvedAt = resolvedAt;
    save();
  }
  async listConnectorRuns(churchId: string) {
    return load()
      .connectorRuns.filter((r) => r.churchId === churchId)
      .sort((a, b) => b.importedAt.localeCompare(a.importedAt));
  }
  async recordConnectorRun(run: ConnectorRun) {
    load().connectorRuns.push(run);
    save();
  }
  async getStaffConsent(user: AppUser, version: string) {
    return load().pilotConsents.some((c) => c.user_id === user.id && c.consent_version === version);
  }
  async acceptStaffConsent(user: AppUser, version: string) {
    const db = load();
    const existing = db.pilotConsents.find((c) => c.user_id === user.id && c.consent_version === version);
    if (existing) existing.accepted_at = now();
    else db.pilotConsents.push({ user_id: user.id, church_id: user.church_id, role: user.role, consent_version: version, accepted_at: now() });
    save();
  }
  async getLeaderSurvey(leaderId: string, phase: SurveyPhase, cycleKey: string) {
    return load().leaderSurveys.find((s) => s.leaderId === leaderId && s.phase === phase && s.cycleKey === cycleKey) ?? null;
  }
  async upsertLeaderSurvey(draft: LeaderSurveyDraft) {
    const db = load();
    const { rows, response } = upsertLeaderSurveyRow(db.leaderSurveys, draft);
    db.leaderSurveys = rows;
    save();
    return response;
  }
  async listLeaderSurveys(churchId: string) {
    return load().leaderSurveys.filter((s) => s.churchId === churchId);
  }
  async listGroupNames(churchId: string) {
    return Object.fromEntries(load().groups.filter((g) => g.church_id === churchId).map((g) => [g.id, g.name]));
  }
  async listPilotChurches() {
    return load()
      .churches.filter((c) => c.pilot_active)
      .map((c) => ({ id: c.id, name: c.name, pilotKey: c.pilot_key ?? null }));
  }
  async getPilotScorecard(churchId: string, period: { start: string; end: string }) {
    const db = load();
    return buildPilotScorecard({
      churchId,
      periodStart: period.start,
      periodEnd: period.end,
      evidence: db.evidence.filter((e) => e.churchId === churchId),
      leaders: db.users.filter((u) => u.church_id === churchId).map((u) => ({ userId: u.id, role: u.role })),
      groups: db.groups.filter((g) => g.church_id === churchId).map((g) => ({ id: g.id })),
      surveys: db.leaderSurveys.filter((s) => s.churchId === churchId),
    });
  }

  async listSources(): Promise<ConnectorSourceStatus[]> {
    const db = load();
    return CONNECTOR_ADAPTERS.map((adapter) => {
      const state = db.connectorSourceStatus.find((s) => s.source === adapter.id);
      const lastResult = db.connectorImportRuns.filter((r) => r.source === adapter.id).at(-1) ?? null;
      return {
        source: adapter.id,
        connectedAt: state?.connectedAt ?? null,
        lastRunAt: state?.lastRunAt ?? null,
        lastResult,
      };
    });
  }

  async preview(source: SourceId): Promise<ConnectorPreview> {
    const adapter = getConnectorAdapter(source);
    const { snapshot, warnings } = adapter.parseWithWarnings(loadSampleFiles(source));
    const db = load();
    const diff = diffSnapshot(
      {
        people: db.connectorPeople,
        groups: db.connectorGroups,
        memberships: db.connectorMemberships,
        signups: db.connectorSignups,
      },
      snapshot,
    );
    return {
      source,
      labelKey: adapter.labelKey,
      counts: countSnapshot(snapshot),
      newCounts: diff.newCounts,
      duplicateCounts: diff.duplicateCounts,
      sample: {
        people: snapshot.people.slice(0, PREVIEW_SAMPLE_LIMIT),
        groups: snapshot.groups.slice(0, PREVIEW_SAMPLE_LIMIT),
        signups: snapshot.signups.slice(0, PREVIEW_SAMPLE_LIMIT),
      },
      warnings,
    };
  }

  async importSample(source: SourceId): Promise<ConnectorImportResult> {
    const adapter = getConnectorAdapter(source);
    const { snapshot } = adapter.parseWithWarnings(loadSampleFiles(source));
    const db = load();
    const diff = diffSnapshot(
      {
        people: db.connectorPeople,
        groups: db.connectorGroups,
        memberships: db.connectorMemberships,
        signups: db.connectorSignups,
      },
      snapshot,
    );
    db.connectorPeople.push(...diff.additions.people);
    db.connectorGroups.push(...diff.additions.groups);
    db.connectorMemberships.push(...diff.additions.memberships);
    db.connectorSignups.push(...diff.additions.signups);

    const at = now();
    const result: ConnectorImportResult = {
      source,
      at,
      runId: randomUUID(),
      imported: diff.newCounts,
      skippedDuplicates: diff.duplicateCounts,
    };
    db.connectorImportRuns.push(result);
    const state = db.connectorSourceStatus.find((s) => s.source === source);
    if (state) {
      state.connectedAt ??= at;
      state.lastRunAt = at;
    } else {
      db.connectorSourceStatus.push({ source, connectedAt: at, lastRunAt: at });
    }
    save();
    return result;
  }

  async snapshot(): Promise<ConnectorStoreSnapshot> {
    const db = load();
    return {
      sources: await this.listSources(),
      people: db.connectorPeople.map((p) => ({ ...p })),
      groups: db.connectorGroups.map((g) => ({ ...g })),
      memberships: db.connectorMemberships.map((m) => ({ ...m })),
      signups: db.connectorSignups.map((s) => ({ ...s })),
      runs: db.connectorImportRuns.map((r) => ({
        ...r,
        imported: { ...r.imported },
        skippedDuplicates: { ...r.skippedDuplicates },
      })),
    };
  }

  async getWellbeingConsent(leaderId: string) {
    const rows = load()
      .wellbeingConsents.filter((c) => c.leaderId === leaderId)
      .sort((a, b) => b.acceptedAt.localeCompare(a.acceptedAt));
    return rows[0] ? { ...rows[0] } : null;
  }

  async listWellbeingConsents(churchId: string) {
    return load()
      .wellbeingConsents.filter((c) => c.churchId === churchId)
      .map((c) => ({ ...c }));
  }

  async acceptWellbeingConsent(input: WellbeingConsentInput) {
    const db = load();
    const existing = db.wellbeingConsents.find(
      (c) => c.leaderId === input.leaderId && c.consentVersion === input.consentVersion,
    );
    if (existing) {
      existing.churchId = input.churchId;
      existing.acceptedAt = input.acceptedAt;
      existing.withdrawnAt = null;
      save();
      return { ...existing };
    }
    const consent: WellbeingConsent = { ...input, withdrawnAt: null };
    db.wellbeingConsents.push(consent);
    save();
    return { ...consent };
  }

  async withdrawWellbeingConsent(leaderId: string, withdrawnAt: string) {
    const db = load();
    const existing = db.wellbeingConsents
      .filter((c) => c.leaderId === leaderId)
      .sort((a, b) => b.acceptedAt.localeCompare(a.acceptedAt))[0];
    if (existing && !existing.withdrawnAt) {
      existing.withdrawnAt = withdrawnAt;
      save();
    }
  }

  private cloneAssessment(a: WellbeingAssessment): WellbeingAssessment {
    return { ...a, answers: { ...a.answers } };
  }

  async listWellbeingAssessments(churchId: string) {
    return load()
      .wellbeingAssessments.filter((a) => a.churchId === churchId)
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
      .map((a) => this.cloneAssessment(a));
  }

  async listLeaderWellbeingAssessments(leaderId: string) {
    return load()
      .wellbeingAssessments.filter((a) => a.leaderId === leaderId)
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
      .map((a) => this.cloneAssessment(a));
  }

  async saveWellbeingAssessment(assessment: WellbeingAssessment) {
    const db = load();
    const row = this.cloneAssessment(assessment);
    const index = db.wellbeingAssessments.findIndex((a) => a.id === assessment.id);
    if (index >= 0) db.wellbeingAssessments[index] = row;
    else db.wellbeingAssessments.push(row);
    save();
    return this.cloneAssessment(row);
  }
}

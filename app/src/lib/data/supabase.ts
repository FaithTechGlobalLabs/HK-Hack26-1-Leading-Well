import type { SupabaseClient } from "@supabase/supabase-js";
import type { CareRepo, FollowUpStatusUpdate } from "../care/repo";
import type { CareLink, ConnectorRun, Evidence, NewEvidence, WhatsAppLeaderBinding } from "../care/types";
import { scrubSurveyComment, type LeaderSurveyDraft, type LeaderSurveyResponse, type SurveyPhase } from "../pilot/survey";
import { buildPilotScorecard, type PilotScorecard } from "../pilot/scorecard";
import type { CatalogEntry, ResourceTag } from "../engine/recommend";
import type { GroupNeedProfile } from "../engine/needs";
import { embed } from "../ai";
import { resourceEmbeddingText } from "../catalog/parse";
import { createSupabaseServerClient } from "../supabase/server";
import { createSupabaseServiceClient } from "../supabase/admin";
import type {
  AppUser,
  CatalogResource,
  Group,
  Locale,
  NewResource,
  NewResponse,
  RecommendationRow,
  Repo,
  Season,
  SessionPlanRow,
  SurveyInfo,
  SurveyResponse,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

const RESOURCE_COLUMNS =
  "id, external_id, church_id, source, title, title_zh, description, description_zh, url, url_verified, attribution, language, units, minutes_per_unit, depth, format, has_guide, access, tag_status, resource_tags(tag_key, relevance, source)";

function check<T>(res: { data: T; error: any }): T {
  if (res.error) throw new Error(res.error.message ?? String(res.error));
  return res.data;
}

function toResource(row: any): CatalogResource {
  const tags: ResourceTag[] = (row.resource_tags ?? [])
    .map((t: any) => ({ tag: t.tag_key, relevance: Number(t.relevance) }))
    .sort((a: ResourceTag, b: ResourceTag) => b.relevance - a.relevance);
  const { resource_tags, ...rest } = row;
  return {
    ...rest,
    tags,
    tag_sources: Object.fromEntries((resource_tags ?? []).map((t: any) => [t.tag_key, t.source])),
    embedding: null,
  };
}

function toRecommendation(row: any): RecommendationRow {
  const fb = [...(row.feedback ?? [])].sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at)))[0];
  const { feedback: _f, ...rest } = row;
  return { ...rest, feedback: fb ? { action: fb.action, rating: fb.rating, comment: fb.comment } : null };
}


/* eslint-disable @typescript-eslint/no-explicit-any */

function carePayload(e: NewEvidence): Record<string, unknown> {
  const { dedupeKey: _d, churchId: _c, kind: _k, occurredAt: _o, source: _s, groupId: _g, consentVersion: _cv, ...payload } = e as any;
  return payload;
}

function toCareRow(e: NewEvidence) {
  const authorRole = e.kind === "checkin" || e.kind === "prayer" ? e.author.role : e.kind === "event" || e.kind === "attendance" ? null : "leader";
  let shareWithPastor = false;
  if (e.kind === "checkin") shareWithPastor = e.author.shareWithPastor;
  else if (e.kind === "prayer") shareWithPastor = e.shareWithPastor;
  else if (e.kind === "care_note" || e.kind === "follow_up") shareWithPastor = e.shareWithPastor;
  return {
    dedupe_key: e.dedupeKey,
    church_id: e.churchId,
    group_id: e.groupId ?? null,
    kind: e.kind,
    occurred_at: e.occurredAt,
    source: e.source,
    payload: carePayload(e),
    author_role: authorRole,
    crisis: e.kind === "checkin" || e.kind === "prayer" ? e.crisis : false,
    visibility: e.kind === "prayer" ? e.visibility : null,
    share_with_leader: e.kind === "checkin" && e.author.role === "member" ? e.author.shareWithLeader : false,
    share_with_pastor: shareWithPastor,
    status: e.kind === "prayer" || e.kind === "follow_up" || e.kind === "support_request" ? e.status : null,
    completed_at: e.kind === "follow_up" ? e.completedAt : null,
    resolved_at: e.kind === "support_request" ? e.resolvedAt : null,
    prayed_count: e.kind === "prayer" ? e.prayedCount : 0,
    consent_version: e.consentVersion ?? null,
  };
}

function toEvidence(row: any): Evidence {
  const payload = row.payload ?? {};
  const evidence: any = {
    ...payload,
    id: row.id,
    dedupeKey: row.dedupe_key,
    churchId: row.church_id,
    groupId: row.group_id,
    kind: row.kind,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    source: row.source,
    consentVersion: row.consent_version ?? null,
  };
  if (row.kind === "checkin" || row.kind === "prayer") {
    if (row.crisis != null) evidence.crisis = Boolean(row.crisis);
  }
  if (row.kind === "prayer") {
    evidence.prayedCount = Number(row.prayed_count ?? evidence.prayedCount ?? 0);
    evidence.status = row.status ?? evidence.status ?? "open";
    const severity = payload.severity ?? row.severity;
    if (severity === "watch" || severity === "concern" || severity === "crisis") evidence.severity = severity;
    else delete evidence.severity;
  }
  if (row.kind === "checkin" || row.kind === "follow_up") {
    if (typeof payload.outreachConfirmedAt === "string") evidence.outreachConfirmedAt = payload.outreachConfirmedAt;
    else delete evidence.outreachConfirmedAt;
  }
  if (row.kind === "follow_up") {
    evidence.status = row.status ?? evidence.status ?? "open";
    evidence.completedAt = row.completed_at ?? evidence.completedAt ?? null;
    evidence.contactedAt = payload.contactedAt ?? null;
    evidence.statusHistory = Array.isArray(payload.statusHistory) ? payload.statusHistory : [];
  }
  if (row.kind === "support_request") {
    evidence.status = row.status ?? evidence.status ?? "open";
    evidence.resolvedAt = row.resolved_at ?? evidence.resolvedAt ?? null;
  }
  return evidence as Evidence;
}

function toCareLink(row: any): CareLink {
  return {
    token: row.token,
    groupId: row.group_id,
    churchId: row.church_id,
    active: Boolean(row.active),
    ...(row.group_name ? { groupName: String(row.group_name) } : {}),
    ...(row.group_locale === "zh-Hant" || row.group_locale === "en" ? { groupLocale: row.group_locale } : {}),
  };
}

function toConnectorRun(row: any): ConnectorRun {
  return {
    id: row.id,
    churchId: row.church_id,
    connectorId: row.connector_id,
    importedBy: row.imported_by,
    importedAt: row.imported_at,
    inserted: row.inserted,
    skipped: row.skipped,
    errors: row.errors,
  };
}

function toLeaderSurvey(row: any): LeaderSurveyResponse {
  return {
    id: row.id,
    churchId: row.church_id,
    groupId: row.group_id,
    leaderId: row.leader_id,
    phase: row.phase,
    cycleKey: row.cycle_key,
    answers: row.answers,
    comment: row.comment ?? null,
    submittedAt: row.submitted_at,
  };
}

function toWhatsAppBinding(row: any): WhatsAppLeaderBinding {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    churchId: String(row.church_id),
    phoneE164: row.phone_e164 ?? null,
    verifiedAt: row.verified_at ?? null,
    revokedAt: row.revoked_at ?? null,
    pendingCode: row.pending_code ?? null,
    pendingExpiresAt: row.pending_expires_at ?? null,
  };
}

const WHATSAPP_BINDINGS_TABLE = "whatsapp_leader_bindings";

export class SupabaseCareRepo implements CareRepo {
  constructor(
    private client: () => Promise<SupabaseClient>,
    private getUser: () => Promise<AppUser | null>,
  ) {}

  async getCareLink(token: string): Promise<CareLink | null> {
    const sb = await this.client();
    const rows = check(await sb.rpc("get_care_link", { p_token: token })) as any[];
    return rows?.[0] ? toCareLink(rows[0]) : null;
  }

  async getCareLinkForGroup(groupId: string): Promise<CareLink | null> {
    const sb = await this.client();
    const row = check(
      await sb
        .from("care_links")
        .select("*")
        .eq("group_id", groupId)
        .order("active", { ascending: false })
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
    );
    return row ? toCareLink(row) : null;
  }

  async listMemberPrayers(token: string): Promise<Evidence[]> {
    const sb = await this.client();
    const rows = check(await sb.rpc("list_group_prayers", { p_token: token })) as any[];
    return (rows ?? []).map(toEvidence);
  }

  async listGroupEvidence(groupId: string): Promise<Evidence[]> {
    const sb = await this.client();
    const user = await this.getUser();
    if (!user) return [];
    if (user.role === "pastor") {
      const rows = check(await sb.rpc("evidence_for_pastor", { p_church_id: user.church_id })) as any[];
      return (rows ?? []).filter((r) => r.group_id === groupId).map(toEvidence);
    }
    const rows = check(await sb.rpc("evidence_for_leader", { p_group_id: groupId })) as any[];
    return (rows ?? []).map(toEvidence);
  }

  async listChurchEvidence(churchId: string): Promise<Evidence[]> {
    const sb = await this.client();
    const user = await this.getUser();
    if (!user) return [];
    if (user.role === "pastor") {
      const rows = check(await sb.rpc("evidence_for_pastor", { p_church_id: churchId })) as any[];
      return (rows ?? []).map(toEvidence);
    }
    const groups = check(await sb.from("groups").select("id").eq("leader_id", user.id)) as any[];
    const out: Evidence[] = [];
    for (const g of groups ?? []) {
      const rows = check(await sb.rpc("evidence_for_leader", { p_group_id: g.id })) as any[];
      out.push(...(rows ?? []).map(toEvidence));
    }
    return out;
  }

  async appendEvidence(items: NewEvidence[], opts?: { token?: string }): Promise<{ inserted: number; skipped: number }> {
    const svc = createSupabaseServiceClient();
    let inserted = 0;
    let skipped = 0;
    const rows: any[] = [];
    for (const item of items) {
      if (opts?.token && item.kind === "prayer" && item.author.role === "member") {
        const res = await svc.rpc("submit_care_prayer", { p_token: opts.token, p_payload: item as any });
        if (res.error) {
          if ((res.error as any).code === "23505") skipped++;
          else throw new Error(res.error.message ?? String(res.error));
        } else {
          inserted++;
          if (item.severity && res.data) {
            await this.mutatePayload(String(res.data), {}, { severity: item.severity });
          }
        }
      } else if (opts?.token && item.kind === "checkin" && item.author.role === "member") {
        const res = await svc.rpc("submit_care_checkin", { p_token: opts.token, p_payload: item as any });
        if (res.error) {
          if ((res.error as any).code === "23505") skipped++;
          else throw new Error(res.error.message ?? String(res.error));
        } else inserted++;
      } else {
        rows.push(toCareRow(item));
      }
    }
    if (rows.length) {
      const res = await svc
        .from("care_evidence")
        .upsert(rows, { onConflict: "church_id,dedupe_key", ignoreDuplicates: true })
        .select("id");
      if (res.error) throw new Error(res.error.message ?? String(res.error));
      inserted += res.data?.length ?? 0;
      skipped += rows.length - (res.data?.length ?? 0);
    }
    return { inserted, skipped };
  }

  private async mutatePayload(id: string, patchRow: Record<string, unknown>, patchPayload: Record<string, unknown>) {
    const svc = createSupabaseServiceClient();
    const row = check(await svc.from("care_evidence").select("payload").eq("id", id).maybeSingle()) as any;
    if (!row) return;
    check(await svc.from("care_evidence").update({ ...patchRow, payload: { ...(row.payload ?? {}), ...patchPayload } }).eq("id", id));
  }

  async updateFollowUp(id: string, update: FollowUpStatusUpdate): Promise<void> {
    await this.mutatePayload(
      id,
      { status: update.status, completed_at: update.completedAt },
      {
        status: update.status,
        contactedAt: update.contactedAt,
        completedAt: update.completedAt,
        statusHistory: update.statusHistory,
      },
    );
  }

  async updateOutreachConfirmation(id: string, outreachConfirmedAt: string): Promise<string> {
    const svc = createSupabaseServiceClient();
    const row = check(await svc.from("care_evidence").select("payload").eq("id", id).maybeSingle()) as any;
    if (!row) throw new Error("Care evidence not found");
    if (typeof row.payload?.outreachConfirmedAt === "string") return row.payload.outreachConfirmedAt;
    // Payload-only write keeps SQL status and completed_at independent of confirmation.
    check(await svc.from("care_evidence").update({ payload: { ...(row.payload ?? {}), outreachConfirmedAt } }).eq("id", id));
    return outreachConfirmedAt;
  }

  async updatePrayerStatus(id: string, status: "open" | "answered", answeredAt: string | null): Promise<void> {
    await this.mutatePayload(id, { status }, { status, answeredAt });
  }

  async incrementPrayerSupport(prayerId: string): Promise<number> {
    const svc = createSupabaseServiceClient();
    const row = check(
      await svc.from("care_evidence").select("kind, payload, prayed_count").eq("id", prayerId).maybeSingle(),
    ) as any;
    if (!row || row.kind !== "prayer") throw new Error("Prayer not found");
    const next = Number(row.prayed_count ?? row.payload?.prayedCount ?? 0) + 1;
    check(
      await svc
        .from("care_evidence")
        .update({ prayed_count: next, payload: { ...(row.payload ?? {}), prayedCount: next } })
        .eq("id", prayerId),
    );
    return next;
  }

  async resolveSupportRequest(id: string, resolvedAt: string): Promise<void> {
    await this.mutatePayload(id, { status: "resolved", resolved_at: resolvedAt }, { status: "resolved", resolvedAt });
  }

  async listConnectorRuns(churchId: string): Promise<ConnectorRun[]> {
    const sb = await this.client();
    const rows = check(await sb.from("connector_runs").select("*").eq("church_id", churchId).order("imported_at", { ascending: false })) as any[];
    return (rows ?? []).map(toConnectorRun);
  }

  async recordConnectorRun(run: ConnectorRun): Promise<void> {
    const svc = createSupabaseServiceClient();
    check(
      await svc.from("connector_runs").insert({
        id: run.id,
        church_id: run.churchId,
        connector_id: run.connectorId,
        imported_by: run.importedBy,
        imported_at: run.importedAt,
        inserted: run.inserted,
        skipped: run.skipped,
        errors: run.errors,
      }),
    );
  }

  async getActiveWhatsAppBindingByPhone(phoneE164: string): Promise<WhatsAppLeaderBinding | null> {
    const svc = createSupabaseServiceClient();
    const row = check(
      await svc.from(WHATSAPP_BINDINGS_TABLE).select("*").eq("phone_e164", phoneE164).is("revoked_at", null).maybeSingle(),
    );
    return row && row.verified_at ? toWhatsAppBinding(row) : null;
  }

  async getWhatsAppBindingStateForUser(userId: string, now: string = new Date().toISOString()) {
    const svc = createSupabaseServiceClient();
    const rows = (check(
      await svc.from(WHATSAPP_BINDINGS_TABLE).select("*").eq("user_id", userId).is("revoked_at", null),
    ) ?? []) as any[];
    const active = rows.find((r) => r.phone_e164 && r.verified_at) ?? null;
    const pending =
      rows
        .filter((r) => r.pending_code && r.pending_expires_at && Date.parse(r.pending_expires_at) > Date.parse(now))
        .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))[0] ?? null;
    return {
      active: active ? toWhatsAppBinding(active) : null,
      pending: pending ? { code: String(pending.pending_code), expiresAt: String(pending.pending_expires_at) } : null,
    };
  }

  async savePendingWhatsAppCode(input: { userId: string; churchId: string; code: string; expiresAt: string; now: string }): Promise<void> {
    const svc = createSupabaseServiceClient();
    check(
      await svc.from(WHATSAPP_BINDINGS_TABLE).update({ revoked_at: input.now }).eq("user_id", input.userId).is("revoked_at", null).is("phone_e164", null),
    );
    check(
      await svc.from(WHATSAPP_BINDINGS_TABLE).insert({
        user_id: input.userId,
        church_id: input.churchId,
        phone_e164: null,
        verified_at: null,
        revoked_at: null,
        pending_code: input.code,
        pending_expires_at: input.expiresAt,
      }),
    );
  }

  async completeWhatsAppLink(input: { code: string; phoneE164: string; now: string }): Promise<boolean> {
    const svc = createSupabaseServiceClient();
    const row = check(
      await svc.from(WHATSAPP_BINDINGS_TABLE).select("*").eq("pending_code", input.code).is("revoked_at", null).maybeSingle(),
    );
    if (!row || row.phone_e164 || row.verified_at || !row.pending_expires_at || Date.parse(row.pending_expires_at) <= Date.parse(input.now)) {
      return false;
    }
    check(await svc.from(WHATSAPP_BINDINGS_TABLE).update({ revoked_at: input.now }).eq("user_id", row.user_id).is("revoked_at", null));
    check(await svc.from(WHATSAPP_BINDINGS_TABLE).update({ revoked_at: input.now }).eq("phone_e164", input.phoneE164).is("revoked_at", null));
    const updated = check(
      await svc
        .from(WHATSAPP_BINDINGS_TABLE)
        .update({
          phone_e164: input.phoneE164,
          verified_at: input.now,
          pending_code: null,
          pending_expires_at: null,
          revoked_at: null,
        })
        .eq("id", row.id)
        .eq("pending_code", input.code)
        .select("id"),
    ) as any[];
    return (updated?.length ?? 0) === 1;
  }

  async revokeWhatsAppBindingsForUser(userId: string, now: string): Promise<void> {
    const svc = createSupabaseServiceClient();
    check(await svc.from(WHATSAPP_BINDINGS_TABLE).update({ revoked_at: now }).eq("user_id", userId).is("revoked_at", null));
  }
}

export class SupabaseRepo implements Repo {
  readonly kind = "supabase" as const;
  readonly care: CareRepo;
  private clientPromise: Promise<SupabaseClient> | null = null;

  /** Pass a client (e.g. the service-role client in scripts) to bypass the cookie-based server client. */
  constructor(client?: SupabaseClient) {
    if (client) this.clientPromise = Promise.resolve(client);
    this.care = new SupabaseCareRepo(() => this.db(), () => this.getCurrentUser());
  }

  private db(): Promise<SupabaseClient> {
    this.clientPromise ??= createSupabaseServerClient();
    return this.clientPromise;
  }

  async getCurrentUser(): Promise<AppUser | null> {
    const sb = await this.db();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    const { data: profile } = await sb.from("profiles").select("*").eq("user_id", data.user.id).maybeSingle();
    if (!profile) return null;
    return {
      id: data.user.id,
      email: data.user.email ?? null,
      role: profile.role,
      church_id: profile.church_id,
      display_name: profile.display_name,
      locale: profile.locale,
    };
  }

  async getChurch(id: string) {
    const sb = await this.db();
    return check(await sb.from("churches").select("*").eq("id", id).maybeSingle());
  }

  async listGroups(user: AppUser): Promise<Group[]> {
    const sb = await this.db();
    let q = sb.from("groups").select("*").order("created_at");
    q = user.role === "pastor" ? q.eq("church_id", user.church_id) : q.eq("leader_id", user.id);
    return check(await q) ?? [];
  }
  async getGroup(id: string) {
    const sb = await this.db();
    return check(await sb.from("groups").select("*").eq("id", id).maybeSingle());
  }
  async createGroup(user: AppUser, input: { name: string; locale: Locale; has_rightnow_access: boolean }) {
    const sb = await this.db();
    return check(await sb.from("groups").insert({ ...input, church_id: user.church_id, leader_id: user.id }).select().single());
  }
  async updateGroup(id: string, patch: Partial<Pick<Group, "name" | "locale" | "has_rightnow_access">>) {
    const sb = await this.db();
    check(await sb.from("groups").update(patch).eq("id", id));
  }

  async listSeasons(groupId: string): Promise<Season[]> {
    const sb = await this.db();
    return check(await sb.from("seasons").select("*").eq("group_id", groupId).order("created_at", { ascending: false })) ?? [];
  }
  async getSeason(id: string) {
    const sb = await this.db();
    return check(await sb.from("seasons").select("*").eq("id", id).maybeSingle());
  }
  async createSeason(input: { group_id: string; name: string; target_weeks: number }) {
    const sb = await this.db();
    return check(await sb.from("seasons").insert(input).select().single());
  }
  async updateSeason(id: string, patch: Partial<Pick<Season, "name" | "status" | "target_weeks" | "opened_at">>) {
    const sb = await this.db();
    check(await sb.from("seasons").update(patch).eq("id", id));
  }

  async getSurveyByToken(token: string): Promise<SurveyInfo | null> {
    const sb = await this.db();
    const rows = check(await sb.rpc("get_survey", { token })) as any[];
    return rows?.[0] ?? null;
  }
  /** Called only from the server after PII scrubbing; the RPC is executable by the service role only. */
  async submitResponse(token: string, r: NewResponse) {
    const sb = createSupabaseServiceClient();
    check(
      await sb.rpc("submit_survey_response", {
        token,
        p_locale: r.locale,
        p_answers: r.answers,
        p_free_text_scrubbed: r.free_text_scrubbed,
        p_free_text_tags: r.free_text_tags,
        p_share_with_leader: r.share_with_leader,
        p_display_name: r.display_name,
        p_crisis_flag: r.crisis_flag,
      }),
    );
  }
  async listResponses(seasonId: string): Promise<SurveyResponse[]> {
    const sb = await this.db();
    return check(await sb.from("survey_responses").select("*").eq("season_id", seasonId).order("created_at")) ?? [];
  }

  async getObservations(seasonId: string) {
    const sb = await this.db();
    const rows = check(await sb.from("leader_observations").select("tag_key, value").eq("season_id", seasonId)) ?? [];
    return Object.fromEntries(rows.map((r: any) => [r.tag_key, Number(r.value)]));
  }
  async setObservations(seasonId: string, values: Record<string, number | null>) {
    const sb = await this.db();
    const upserts = Object.entries(values)
      .filter(([, v]) => v != null)
      .map(([tag_key, value]) => ({ season_id: seasonId, tag_key, value, updated_at: new Date().toISOString() }));
    const deletes = Object.entries(values)
      .filter(([, v]) => v == null)
      .map(([k]) => k);
    if (upserts.length) check(await sb.from("leader_observations").upsert(upserts));
    if (deletes.length) check(await sb.from("leader_observations").delete().eq("season_id", seasonId).in("tag_key", deletes));
  }

  async getNeedProfile(seasonId: string) {
    const sb = await this.db();
    const row = check(await sb.from("group_need_profiles").select("*").eq("season_id", seasonId).maybeSingle()) as any;
    if (!row) return null;
    const profile: GroupNeedProfile = {
      n: row.n,
      needs: row.needs,
      hiddenNeeds: row.hidden_needs,
      depthTarget: row.depth_target,
      tieredQuestions: row.tiered_questions,
      formatShare: row.format_share,
      masterySpread: row.meta?.masterySpread ?? 0,
      medianPrepMinutes: row.meta?.medianPrepMinutes ?? null,
    };
    return { season_id: seasonId, profile, computed_at: row.computed_at };
  }
  async saveNeedProfile(seasonId: string, p: GroupNeedProfile) {
    const sb = await this.db();
    check(
      await sb.from("group_need_profiles").upsert({
        season_id: seasonId,
        needs: p.needs,
        depth_target: p.depthTarget,
        hidden_needs: p.hiddenNeeds,
        tiered_questions: p.tieredQuestions,
        format_share: p.formatShare,
        meta: { masterySpread: p.masterySpread, medianPrepMinutes: p.medianPrepMinutes },
        n: p.n,
        computed_at: new Date().toISOString(),
      }),
    );
  }

  async listResources(): Promise<CatalogResource[]> {
    const sb = await this.db();
    const out: CatalogResource[] = [];
    for (let from = 0; ; from += 1000) {
      const rows = check(await sb.from("resources").select(RESOURCE_COLUMNS).order("title").range(from, from + 999)) ?? [];
      out.push(...rows.map(toResource));
      if (rows.length < 1000) break;
    }
    return out;
  }
  async getResource(id: string) {
    const sb = await this.db();
    const row = check(await sb.from("resources").select(RESOURCE_COLUMNS).eq("id", id).maybeSingle());
    return row ? toResource(row) : null;
  }
  async createResources(churchId: string, items: NewResource[]) {
    const sb = await this.db();
    const embeddings = await embed(items.map((i) => resourceEmbeddingText(i)));
    let n = 0;
    for (const [i, item] of items.entries()) {
      const { tags, tag_sources: _ts, ...fields } = item;
      const row = check(
        await sb
          .from("resources")
          .upsert(
            { ...fields, church_id: churchId, external_id: `${churchId}:${item.external_id}`, embedding: JSON.stringify(embeddings[i]), tag_status: "ai" },
            { onConflict: "external_id" },
          )
          .select("id")
          .single(),
      ) as any;
      await this.setResourceTags(row.id, tags, "ai");
      check(await sb.from("church_catalog").upsert({ church_id: churchId, resource_id: row.id }, { onConflict: "church_id,resource_id", ignoreDuplicates: true }));
      n++;
    }
    return n;
  }
  async setResourceTags(resourceId: string, tags: ResourceTag[], source: "ai" | "pastor") {
    const sb = await this.db();
    check(await sb.from("resource_tags").delete().eq("resource_id", resourceId));
    if (tags.length) {
      check(await sb.from("resource_tags").insert(tags.map((t) => ({ resource_id: resourceId, tag_key: t.tag, relevance: t.relevance, source }))));
    }
    check(await sb.from("resources").update({ tag_status: source === "pastor" ? "reviewed" : "ai" }).eq("id", resourceId));
  }
  async vectorRank(queryText: string, candidateIds: string[], n: number) {
    const sb = await this.db();
    const [q] = await embed([queryText]);
    const rows = check(
      await sb.rpc("match_resources", { query_embedding: JSON.stringify(q), match_count: n, candidate_ids: candidateIds }),
    ) as any[];
    return (rows ?? []).map((r) => r.id);
  }

  async listCatalog(churchId: string): Promise<CatalogEntry[]> {
    const sb = await this.db();
    const rows = check(await sb.from("church_catalog").select("resource_id, status, priority, notes").eq("church_id", churchId)) ?? [];
    return rows.map((r: any) => ({ ...r, priority: Number(r.priority) }));
  }
  async upsertCatalogEntry(churchId: string, entry: CatalogEntry) {
    const sb = await this.db();
    check(await sb.from("church_catalog").upsert({ church_id: churchId, ...entry, updated_at: new Date().toISOString() }));
  }

  async listRecommendations(seasonId: string) {
    const sb = await this.db();
    const rows = check(await sb.from("recommendations").select("*, feedback(action, rating, comment, created_at)").eq("season_id", seasonId).order("rank")) ?? [];
    return rows.map(toRecommendation);
  }
  async replaceRecommendations(seasonId: string, rows: Omit<RecommendationRow, "id" | "season_id" | "created_at" | "feedback">[]) {
    const sb = await this.db();
    check(await sb.from("recommendations").delete().eq("season_id", seasonId));
    if (rows.length) check(await sb.from("recommendations").insert(rows.map((r) => ({ ...r, season_id: seasonId }))));
  }
  async getRecommendation(id: string) {
    const sb = await this.db();
    const row = check(await sb.from("recommendations").select("*, feedback(action, rating, comment, created_at)").eq("id", id).maybeSingle());
    return row ? toRecommendation(row) : null;
  }
  async addFeedback(id: string, fb: { action: "picked" | "dismissed"; rating?: number | null; comment?: string | null }) {
    const sb = await this.db();
    check(await sb.from("feedback").insert({ recommendation_id: id, action: fb.action, rating: fb.rating ?? null, comment: fb.comment ?? null }));
  }
  async pickedResourceIds(groupId: string, excludeSeasonId: string) {
    const sb = await this.db();
    const seasons = (check(await sb.from("seasons").select("id").eq("group_id", groupId).neq("id", excludeSeasonId)) ?? []).map((s: any) => s.id);
    if (!seasons.length) return [];
    const rows = check(await sb.from("recommendations").select("resource_id, feedback!inner(action)").in("season_id", seasons).eq("feedback.action", "picked")) ?? [];
    return rows.map((r: any) => r.resource_id);
  }

  async listSessionPlans(seasonId: string): Promise<SessionPlanRow[]> {
    const sb = await this.db();
    return check(await sb.from("session_plans").select("*").eq("season_id", seasonId).order("created_at", { ascending: false })) ?? [];
  }
  async saveSessionPlan(input: Omit<SessionPlanRow, "id" | "created_at">) {
    const sb = await this.db();
    return check(await sb.from("session_plans").insert(input).select().single());
  }

  async getStaffConsent(user: AppUser, version: string): Promise<boolean> {
    const sb = await this.db();
    const row = check(await sb.from("pilot_consents").select("id").eq("user_id", user.id).eq("consent_version", version).maybeSingle());
    return !!row;
  }

  async getUserById(userId: string): Promise<AppUser | null> {
    const svc = createSupabaseServiceClient();
    const profile = check(await svc.from("profiles").select("*").eq("user_id", userId).maybeSingle()) as any;
    if (!profile || (profile.role !== "pastor" && profile.role !== "leader")) return null;
    return {
      id: String(profile.user_id),
      email: null,
      role: profile.role,
      church_id: profile.church_id,
      display_name: profile.display_name ?? null,
      locale: profile.locale === "zh-Hant" ? "zh-Hant" : "en",
    };
  }

  async acceptStaffConsent(user: AppUser, version: string): Promise<void> {
    const sb = await this.db();
    check(
      await sb.from("pilot_consents").upsert(
        { user_id: user.id, church_id: user.church_id, role: user.role, consent_version: version, accepted_at: new Date().toISOString() },
        { onConflict: "user_id,consent_version" },
      ),
    );
  }

  async getLeaderSurvey(leaderId: string, phase: SurveyPhase, cycleKey: string): Promise<LeaderSurveyResponse | null> {
    const sb = await this.db();
    const row = check(
      await sb
        .from("pilot_leader_surveys")
        .select("*")
        .eq("leader_id", leaderId)
        .eq("phase", phase)
        .eq("cycle_key", cycleKey)
        .maybeSingle(),
    );
    return row ? toLeaderSurvey(row) : null;
  }

  async upsertLeaderSurvey(draft: LeaderSurveyDraft): Promise<LeaderSurveyResponse> {
    const sb = await this.db();
    const row = check(
      await sb
        .from("pilot_leader_surveys")
        .upsert(
          {
            church_id: draft.churchId,
            group_id: draft.groupId,
            leader_id: draft.leaderId,
            phase: draft.phase,
            cycle_key: draft.cycleKey,
            answers: draft.answers,
            comment: scrubSurveyComment(draft.comment ?? null),
            submitted_at: draft.submittedAt ?? new Date().toISOString(),
          },
          { onConflict: "leader_id,phase,cycle_key" },
        )
        .select("*")
        .single(),
    );
    return toLeaderSurvey(row);
  }

  async listLeaderSurveys(churchId: string): Promise<LeaderSurveyResponse[]> {
    const sb = await this.db();
    const rows = check(
      await sb.from("pilot_leader_surveys").select("*").eq("church_id", churchId).order("submitted_at"),
    ) as any[];
    return (rows ?? []).map(toLeaderSurvey);
  }

  async getPilotScorecard(churchId: string, period: { start: string; end: string }): Promise<PilotScorecard> {
    const user = await this.getCurrentUser();
    if (!user || user.role !== "pastor" || user.church_id !== churchId) throw new Error("Access denied");
    const svc = createSupabaseServiceClient();
    const [evidenceRes, profilesRes, groupsRes, surveysRes] = await Promise.all([
      svc.from("care_evidence").select("*").eq("church_id", churchId),
      svc.from("profiles").select("user_id, role").eq("church_id", churchId),
      svc.from("groups").select("id").eq("church_id", churchId),
      svc.from("pilot_leader_surveys").select("*").eq("church_id", churchId).order("submitted_at"),
    ]);
    for (const res of [evidenceRes, profilesRes, groupsRes, surveysRes]) {
      if (res.error) throw new Error(res.error.message ?? String(res.error));
    }
    return buildPilotScorecard({
      churchId,
      periodStart: period.start,
      periodEnd: period.end,
      evidence: ((evidenceRes.data ?? []) as any[]).map(toEvidence),
      leaders: ((profilesRes.data ?? []) as any[]).map((p) => ({ userId: p.user_id, role: p.role })),
      groups: ((groupsRes.data ?? []) as any[]).map((g) => ({ id: g.id })),
      surveys: ((surveysRes.data ?? []) as any[]).map(toLeaderSurvey),
    });
  }
}

import type OpenAI from "openai";
import { z } from "zod";
import type { AppUser, Repo } from "../data";
import { AccessError } from "../services";
import type { ProjectedEvidence } from "./privacy";
import {
  CareUnavailableError,
  getLeaderGroupCare,
  getLeaderGroupSnapshots,
  getPastorCareOverview,
  getPastorGroupCare,
} from "./service";
import { localized } from "./text";
import { prayerSeverityOf, type CareAnalysis, type PulseWeek, type Signal } from "./types";

const RECENT_EVIDENCE_LIMIT = 40;

export const ASSISTANT_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "list_care_groups",
      description:
        "List the care groups the signed-in user can access, with each group's early-warning severity, summary, signals, suggestions and stats; for pastors also the church attention queue. Call this first for any question about groups, who needs attention, or church-wide care.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_group_care",
      description:
        "Get the visible care details for one group the signed-in user can access: early-warning analysis, weekly pulse trend, recent check-ins, prayers, follow-ups and support requests, plus prayer alerts and resources for leaders. Use a groupId returned by list_care_groups.",
      parameters: {
        type: "object",
        properties: {
          groupId: { type: "string", description: "The groupId returned by list_care_groups." },
        },
        required: ["groupId"],
        additionalProperties: false,
      },
    },
  },
];

function signalsForModel(signals: Signal[]) {
  return signals.map(({ evidenceIds: _evidenceIds, ...signal }) => signal);
}

function analysisForModel(analysis: CareAnalysis, locale: AppUser["locale"]) {
  return {
    severity: analysis.severity,
    summary: localized(analysis.summary, locale),
    signals: signalsForModel(analysis.signals),
    suggestions: analysis.suggestions,
    themes: analysis.themes,
    stats: analysis.stats,
  };
}

function trendForModel(trend: PulseWeek[]) {
  return trend.map((week) => ({ weekStart: week.start, checkins: week.count, avgComposite: week.avg }));
}

function evidenceForModel(entry: ProjectedEvidence) {
  const evidence = entry.evidence;
  const base = {
    kind: evidence.kind,
    occurredAt: evidence.occurredAt,
    redacted: entry.redacted,
    displayName: entry.displayName,
    body: entry.body,
  };
  switch (evidence.kind) {
    case "checkin":
      return {
        ...base,
        fromLeader: evidence.author.role === "leader",
        answers: entry.redacted ? null : evidence.answers,
        wantsContact: evidence.wantsContact,
      };
    case "prayer":
      return {
        ...base,
        severity: prayerSeverityOf(evidence),
        status: evidence.status,
        prayedCount: evidence.prayedCount,
      };
    case "care_note":
      return { ...base, title: evidence.title, subject: evidence.subject };
    case "follow_up":
      return { ...base, title: evidence.title, subject: evidence.subject, status: evidence.status, dueAt: evidence.dueAt };
    case "support_request":
      return { ...base, leaderName: evidence.leaderName, status: evidence.status };
    case "attendance":
      return { ...base, eventName: evidence.eventName, attended: evidence.attended, invited: evidence.invited };
    case "event":
      return { ...base, title: evidence.title, location: evidence.location, eventKind: evidence.eventKind };
  }
}

async function listGroups(user: AppUser, repo: Repo, locale: AppUser["locale"]) {
  if (user.role === "pastor") {
    const overview = await getPastorCareOverview(user, repo);
    return {
      role: "pastor",
      church: overview.church?.name ?? null,
      groups: overview.groups.map((item) => ({
        groupId: item.group.id,
        name: item.group.name,
        leaderName: item.leaderName,
        ...analysisForModel(item.analysis, locale),
        openPrayers: item.prayers.length,
        openSupportRequests: item.supportRequests.length,
        timelineCount: item.timelineCount,
      })),
      attentionQueue: overview.queue,
      hub: overview.hub,
    };
  }
  const [groups, snapshots] = await Promise.all([repo.listGroups(user), getLeaderGroupSnapshots(user, repo)]);
  const groupName = new Map(groups.map((group) => [group.id, group.name]));
  return {
    role: "leader",
    groups: snapshots.map((item) => ({
      groupId: item.groupId,
      name: groupName.get(item.groupId) ?? item.groupId,
      ...analysisForModel(item.analysis, locale),
      digest: item.digest,
    })),
  };
}

async function groupCare(user: AppUser, groupId: string, repo: Repo, locale: AppUser["locale"]) {
  if (user.role === "pastor") {
    const data = await getPastorGroupCare(user, groupId, repo);
    return {
      groupId: data.group.id,
      name: data.group.name,
      leaderName: data.leaderName,
      ...analysisForModel(data.analysis, locale),
      pulseTrend: trendForModel(data.trend),
      recentEvidence: data.timeline.slice(0, RECENT_EVIDENCE_LIMIT).map(evidenceForModel),
      resourceStats: data.resourceStats,
    };
  }
  const data = await getLeaderGroupCare(user, groupId, repo);
  return {
    groupId: data.group.id,
    name: data.group.name,
    leaderName: data.leaderName,
    ...analysisForModel(data.analysis, locale),
    pulseTrend: trendForModel(data.trend),
    recentEvidence: data.timeline.slice(0, RECENT_EVIDENCE_LIMIT).map(evidenceForModel),
    prayerAlerts: data.prayerAlerts.map(evidenceForModel),
    resources: data.resources.map((resource) => ({
      title: resource.title,
      url: resource.url,
      description: resource.description,
    })),
  };
}

const groupCareArgs = z.object({ groupId: z.string().min(1).max(128) });

/** Runs one read-only assistant tool as the signed-in user. Care access goes through the service layer. */
export async function runAssistantTool(
  name: string,
  rawArguments: string,
  user: AppUser,
  repo: Repo,
  locale: AppUser["locale"] = user.locale,
): Promise<unknown> {
  try {
    if (name === "list_care_groups") return await listGroups(user, repo, locale);
    if (name === "get_group_care") {
      let raw: unknown;
      try {
        raw = JSON.parse(rawArguments || "{}");
      } catch {
        return { error: "invalid_arguments" };
      }
      const parsed = groupCareArgs.safeParse(raw);
      if (!parsed.success) return { error: "invalid_arguments" };
      return await groupCare(user, parsed.data.groupId, repo, locale);
    }
    return { error: "unknown_tool" };
  } catch (error) {
    if (error instanceof AccessError) return { error: "not_found" };
    if (error instanceof CareUnavailableError) return { error: "care_unavailable" };
    throw error;
  }
}

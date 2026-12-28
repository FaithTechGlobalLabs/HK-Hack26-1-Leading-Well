import { prayerSeverityOf, type Evidence, type FollowUpEvidence, type PrayerEvidence } from "./types";

export type CareViewer =
  | { role: "leader"; userId: string; groupId: string }
  | { role: "pastor"; userId: string; groupId: string }
  | { role: "member"; groupId: string };

export interface ProjectedEvidence {
  evidence: Evidence;
  displayName: string | null;
  body: string | null;
  redacted: boolean;
}

function redacted(evidence: Evidence): ProjectedEvidence {
  if (evidence.kind === "checkin") {
    return {
      evidence: {
        ...evidence,
        author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
        answers: { walk: 3, prayer: 3, fellowship: 3, peace: 3 },
        note: null,
        themes: {},
        wantsContact: false,
      },
      displayName: null,
      body: null,
      redacted: true,
    };
  }
  if (evidence.kind === "prayer") {
    return {
      evidence: {
        ...evidence,
        author: { role: "member", displayName: null },
        body: "",
        themes: {},
        shareWithPastor: false,
        visibility: "leaders",
      },
      displayName: null,
      body: null,
      redacted: true,
    };
  }
  return { evidence, displayName: null, body: null, redacted: true };
}

function full(evidence: Evidence, displayName: string | null, body: string | null): ProjectedEvidence {
  return { evidence, displayName, body, redacted: false };
}

function fingerprint(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** Contentless placeholder so pastor analysis and journey counts include unshared watch/concern prayers. */
function aggregatePrayer(e: PrayerEvidence): ProjectedEvidence {
  const tier = prayerSeverityOf(e);
  const id = `aggregate:${fingerprint(`${e.churchId}:${e.groupId}:${e.id}`)}`;
  return {
    evidence: {
      id,
      dedupeKey: `aggregate:${id}`,
      churchId: e.churchId,
      groupId: e.groupId,
      kind: "prayer",
      occurredAt: e.occurredAt,
      createdAt: e.createdAt,
      source: { kind: "native", channel: "prayer" },
      body: "",
      themes: {},
      author: { role: "member", displayName: null },
      visibility: "leaders",
      shareWithPastor: false,
      status: e.status,
      answeredAt: e.answeredAt,
      prayedCount: 0,
      crisis: false,
      severity: tier === "concern" ? "concern" : "watch",
      aggregateOnly: true,
    },
    displayName: null,
    body: null,
    redacted: false,
  };
}

export function projectForViewer(viewer: CareViewer, e: Evidence): ProjectedEvidence | null {
  if (viewer.role === "member") {
    if (e.kind !== "prayer") return null;
    if (e.groupId !== viewer.groupId) return null;
    if (e.visibility !== "group" || e.crisis || e.severity === "crisis") return null;
    const { severity: _severity, aggregateOnly: _aggregateOnly, ...sanitized } = e;
    return full(sanitized as PrayerEvidence, e.author.displayName, e.body);
  }

  const churchWide = e.kind === "event" || e.kind === "attendance";
  if (churchWide) {
    if (e.groupId !== null && e.groupId !== viewer.groupId) return null;
  } else if (e.groupId !== viewer.groupId) {
    return null;
  }

  if (viewer.role === "leader") {
    switch (e.kind) {
      case "checkin": {
        if (e.author.role === "leader") {
          if (e.author.userId !== viewer.userId) return null;
          return full(e, e.author.displayName, e.note);
        }
        if (e.author.shareWithLeader) return full(e, e.author.displayName, e.note);
        if (e.crisis || e.wantsContact) return redacted(e);
        return null;
      }
      case "prayer":
        return full(e, e.author.displayName, e.body);
      case "care_note":
        return full(e, e.subject, e.body);
      case "support_request":
        return full(e, e.leaderName, e.message);
      case "follow_up":
        return full(e, e.subject, null);
      case "event":
      case "attendance":
        return e.groupId === viewer.groupId ? full(e, null, null) : null;
    }
  }

  switch (e.kind) {
    case "checkin":
      if (e.author.shareWithPastor) {
        return full(e, e.author.displayName, e.note);
      }
      if (e.crisis) return redacted(e);
      return null;
    case "prayer":
      if (e.shareWithPastor) return full(e, e.author.displayName, e.body);
      if (e.crisis) return redacted(e);
      return null;
    case "care_note":
      return e.shareWithPastor ? full(e, e.subject, e.body) : null;
    case "support_request":
      return full(e, e.leaderName, e.message);
    case "follow_up":
      return e.shareWithPastor ? full(e, e.subject, null) : null;
    case "event":
    case "attendance":
      return full(e, null, null);
  }
}

function isAggregateOnly(e: Evidence): boolean {
  return e.kind === "prayer" && e.aggregateOnly === true;
}

export function visibleTimeline(viewer: CareViewer, all: readonly Evidence[]): ProjectedEvidence[] {
  return all
    .map((e) => projectForViewer(viewer, e))
    .filter((p): p is ProjectedEvidence => p !== null && !isAggregateOnly(p.evidence))
    .sort((a, b) => b.evidence.occurredAt.localeCompare(a.evidence.occurredAt));
}

/**
 * Evidence for deterministic analysis and journey counts only: display projections plus contentless
 * aggregate-only pastor placeholders for unshared non-crisis watch/concern prayers.
 * Never use this for display lists, page props or copied text.
 */
export function visibleAnalysisEvidence(viewer: CareViewer, all: readonly Evidence[]): ProjectedEvidence[] {
  const display = visibleTimeline(viewer, all);
  if (viewer.role !== "pastor") return display;
  const placeholders = all
    .filter((e): e is PrayerEvidence => e.kind === "prayer")
    .filter((e) => e.groupId === viewer.groupId && !e.shareWithPastor && !e.crisis)
    .filter((e) => {
      const tier = prayerSeverityOf(e);
      return tier === "watch" || tier === "concern";
    })
    .map((e) => aggregatePrayer(e));
  return [...display, ...placeholders].sort((a, b) => b.evidence.occurredAt.localeCompare(a.evidence.occurredAt));
}

export function visiblePrayerBoard(viewer: CareViewer, all: readonly Evidence[]): ProjectedEvidence[] {
  return visibleTimeline(viewer, all).filter((p) => p.evidence.kind === "prayer" && !isAggregateOnly(p.evidence));
}

export function visibleFollowUps(viewer: CareViewer, all: readonly Evidence[]): ProjectedEvidence[] {
  return visibleTimeline(viewer, all).filter((p) => p.evidence.kind === "follow_up");
}

export function isPrayerEvidence(e: Evidence): e is PrayerEvidence {
  return e.kind === "prayer";
}

export function isFollowUpEvidence(e: Evidence): e is FollowUpEvidence {
  return e.kind === "follow_up";
}

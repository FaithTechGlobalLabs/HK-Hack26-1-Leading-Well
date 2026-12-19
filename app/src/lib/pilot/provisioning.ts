import { randomBytes } from "node:crypto";

export type PilotLocale = "en" | "zh-Hant";

export interface PilotGroupSpec {
  name: string;
  leaderEmails: string[];
}

export interface PilotChurchSpec {
  pilotKey: string;
  name: string;
  locale: PilotLocale;
  pastorEmail: string;
  groups: PilotGroupSpec[];
}

export interface ExistingPilotState {
  churchId?: string;
  inviteCode?: string;
  pastorUserId?: string;
  groupIds?: Record<string, string>;
  careTokens?: Record<string, string>;
  userIds?: Record<string, string>;
}

export interface PlannedGroup {
  name: string;
  leaderEmails: string[];
  careToken: string;
  groupId?: string;
  careUrl: string;
}

export interface PlannedChurch {
  pilotKey: string;
  name: string;
  locale: PilotLocale;
  pastorEmail: string;
  churchId?: string;
  inviteCode?: string;
  groups: PlannedGroup[];
  reusesExisting: boolean;
}

export interface ProvisionPlan {
  churches: PlannedChurch[];
  errors: string[];
  totals: { churches: number; pastors: number; groups: number; leaders: number; careLinks: number };
}

export interface ParsedProvisionArgs {
  dryRun: boolean;
  configPath?: string;
  specs: PilotChurchSpec[];
  errors: string[];
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function slug(value: string): string {
  const out = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return out || "item";
}

export function careTokenFor(): string {
  return `care-${randomBytes(18).toString("base64url")}`;
}

const PILOT_KEY_RE = /^[a-z0-9][a-z0-9-]{11,47}$/;

export function parseGroupFlag(value: string): { group?: PilotGroupSpec; error?: string } {
  const idx = value.indexOf(":");
  if (idx <= 0) return { error: `group must be "Name:leader@example.org": ${value}` };
  const name = value.slice(0, idx).trim();
  const emails = value
    .slice(idx + 1)
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  if (!name) return { error: `group name is required: ${value}` };
  if (!emails.length) return { error: `group "${name}" needs at least one leader email` };
  const bad = emails.find((e) => !isValidEmail(e));
  if (bad) return { error: `invalid leader email "${bad}" in group "${name}"` };
  return { group: { name, leaderEmails: emails } };
}

export function validateSpecs(specs: PilotChurchSpec[]): string[] {
  const errors: string[] = [];
  if (!specs.length) errors.push("at least one church config is required");
  const keys = new Set<string>();
  const leaderOwners = new Map<string, string>();
  for (const spec of specs) {
    if (!spec.pilotKey.trim()) errors.push("pilot-key is required");
    else if (!PILOT_KEY_RE.test(spec.pilotKey)) errors.push(`pilot-key "${spec.pilotKey}" must be at least 12 lowercase letters, digits or hyphens`);
    else if (keys.has(spec.pilotKey)) errors.push(`duplicate pilot-key "${spec.pilotKey}"`);
    keys.add(spec.pilotKey);
    if (!spec.name.trim()) errors.push(`church name is required for ${spec.pilotKey || "config"}`);
    if (!isValidEmail(spec.pastorEmail)) errors.push(`invalid pastor email "${spec.pastorEmail}" for ${spec.pilotKey || "config"}`);
    if (!spec.groups.length) errors.push(`church ${spec.pilotKey || spec.name} needs at least one group`);
    for (const group of spec.groups) {
      if (!group.name.trim()) errors.push(`group name is required for ${spec.pilotKey || spec.name}`);
      if (!group.leaderEmails.length) errors.push(`group "${group.name}" needs a leader email`);
      for (const email of group.leaderEmails) {
        const normalized = email.trim().toLowerCase();
        if (!isValidEmail(normalized)) {
          errors.push(`invalid leader email "${email}" in group "${group.name}"`);
          continue;
        }
        const owner = leaderOwners.get(normalized);
        if (owner && owner !== spec.pilotKey) {
          errors.push(`duplicate leader email "${normalized}" across churches (${owner} and ${spec.pilotKey})`);
        } else if (owner && owner === spec.pilotKey) {
          errors.push(`duplicate leader email "${normalized}" in church ${spec.pilotKey}`);
        } else {
          leaderOwners.set(normalized, spec.pilotKey);
        }
      }
    }
  }
  return errors;
}

export function parsePilotConfig(raw: unknown): { specs: PilotChurchSpec[]; errors: string[] } {
  const errors: string[] = [];
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" && Array.isArray((raw as { churches?: unknown }).churches) ? (raw as { churches: unknown[] }).churches : null;
  if (!list) return { specs: [], errors: ["config must be an array or { churches: [...] }"] };
  const specs: PilotChurchSpec[] = [];
  for (const [i, item] of list.entries()) {
    if (!item || typeof item !== "object") {
      errors.push(`church config ${i + 1} must be an object`);
      continue;
    }
    const c = item as Record<string, unknown>;
    const locale = c.locale === "zh-Hant" ? "zh-Hant" : c.locale === "en" || c.locale == null ? "en" : null;
    if (!locale) {
      errors.push(`invalid locale "${String(c.locale)}" for church ${i + 1}`);
      continue;
    }
    const groupsRaw = Array.isArray(c.groups) ? c.groups : [];
    const groups: PilotGroupSpec[] = [];
    for (const g of groupsRaw) {
      if (!g || typeof g !== "object") continue;
      const gr = g as Record<string, unknown>;
      const emails = Array.isArray(gr.leaderEmails)
        ? gr.leaderEmails.map((e) => String(e).trim()).filter(Boolean)
        : typeof gr.leaderEmail === "string"
          ? [gr.leaderEmail.trim()]
          : [];
      groups.push({ name: String(gr.name ?? "").trim(), leaderEmails: emails });
    }
    specs.push({
      pilotKey: String(c.pilotKey ?? c.pilot_key ?? "").trim(),
      name: String(c.name ?? "").trim(),
      locale,
      pastorEmail: String(c.pastorEmail ?? c.pastor_email ?? "").trim(),
      groups,
    });
  }
  return { specs, errors: [...errors, ...validateSpecs(specs)] };
}

export function parseProvisionArgs(argv: string[]): ParsedProvisionArgs {
  const out: ParsedProvisionArgs = { dryRun: false, specs: [], errors: [] };
  let pilotKey = "";
  let name = "";
  let locale: PilotLocale = "en";
  let pastorEmail = "";
  const groups: PilotGroupSpec[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") out.dryRun = true;
    else if (arg === "--config") out.configPath = argv[++i];
    else if (arg === "--pilot-key") pilotKey = argv[++i] ?? "";
    else if (arg === "--name") name = argv[++i] ?? "";
    else if (arg === "--pastor-email") pastorEmail = argv[++i] ?? "";
    else if (arg === "--locale") {
      const v = argv[++i] ?? "";
      if (v === "en" || v === "zh-Hant") locale = v;
      else out.errors.push(`invalid locale "${v}"`);
    } else if (arg === "--group") {
      const parsed = parseGroupFlag(argv[++i] ?? "");
      if (parsed.group) groups.push(parsed.group);
      else if (parsed.error) out.errors.push(parsed.error);
    } else {
      out.errors.push(`unknown argument: ${arg}`);
    }
  }
  if (!out.configPath) {
    out.specs = [{ pilotKey, name, locale, pastorEmail, groups }];
    out.errors.push(...validateSpecs(out.specs));
  }
  return out;
}

export function buildPlan(
  specs: PilotChurchSpec[],
  existing: Record<string, ExistingPilotState> = {},
  baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
): ProvisionPlan {
  const errors = validateSpecs(specs);
  if (errors.length) return { churches: [], errors, totals: { churches: 0, pastors: 0, groups: 0, leaders: 0, careLinks: 0 } };
  const base = baseUrl.replace(/\/$/, "");
  const leaders = new Set<string>();
  const churches: PlannedChurch[] = specs.map((spec) => {
    const state = existing[spec.pilotKey];
    const groups = spec.groups.map((group) => {
      for (const email of group.leaderEmails) leaders.add(email.trim().toLowerCase());
      const careToken = state?.careTokens?.[group.name] ?? careTokenFor();
      return {
        name: group.name,
        leaderEmails: group.leaderEmails,
        careToken,
        groupId: state?.groupIds?.[group.name],
        careUrl: `${base}/care/${careToken}`,
      };
    });
    return {
      pilotKey: spec.pilotKey,
      name: spec.name,
      locale: spec.locale,
      pastorEmail: spec.pastorEmail,
      churchId: state?.churchId,
      inviteCode: state?.inviteCode,
      groups,
      reusesExisting: !!state,
    };
  });
  const groupCount = churches.reduce((n, c) => n + c.groups.length, 0);
  return {
    churches,
    errors: [],
    totals: { churches: churches.length, pastors: churches.length, groups: groupCount, leaders: leaders.size, careLinks: groupCount },
  };
}

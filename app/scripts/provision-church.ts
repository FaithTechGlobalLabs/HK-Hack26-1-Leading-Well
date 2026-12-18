/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  buildPlan,
  parsePilotConfig,
  parseProvisionArgs,
  type ExistingPilotState,
  type PilotChurchSpec,
} from "../src/lib/pilot/provisioning";

const url = process.env.STAGING_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

function printPlan(specs: PilotChurchSpec[], existing: Record<string, ExistingPilotState> = {}) {
  const plan = buildPlan(specs, existing, siteUrl);
  if (plan.errors.length) {
    for (const e of plan.errors) console.error(`error: ${e}`);
    process.exit(1);
  }
  console.log(`Plan: ${plan.totals.churches} churches, ${plan.totals.pastors} pastors, ${plan.totals.groups} groups, ${plan.totals.leaders} leaders, ${plan.totals.careLinks} care links`);
  for (const c of plan.churches) {
    console.log(`- ${c.name} [${c.pilotKey}] (${c.locale})${c.reusesExisting ? " existing" : ""}`);
    console.log(`  pastor: ${c.pastorEmail}${c.churchId ? ` (${c.churchId})` : ""}`);
    if (c.inviteCode) console.log(`  invite code: ${c.inviteCode}`);
    for (const g of c.groups) {
      console.log(`  group "${g.name}": leaders ${g.leaderEmails.join(", ")} -> ${g.careUrl}${g.groupId ? ` (${g.groupId})` : ""}`);
    }
  }
  return plan;
}

async function listAuthUsers(admin: SupabaseClient) {
  const out = new Map<string, string>();
  for (let page = 1; page < 100; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users ?? []) if (u.email) out.set(u.email.toLowerCase(), u.id);
    if ((data.users ?? []).length < 1000) break;
  }
  return out;
}

async function main() {
  const args = parseProvisionArgs(process.argv.slice(2));
  if (args.errors.length) {
    for (const e of args.errors) console.error(`error: ${e}`);
    process.exit(1);
  }
  let specs = args.specs;
  if (args.configPath) {
    const raw = JSON.parse(fs.readFileSync(args.configPath, "utf8"));
    const parsed = parsePilotConfig(raw);
    if (parsed.errors.length) {
      for (const e of parsed.errors) console.error(`error: ${e}`);
      process.exit(1);
    }
    specs = parsed.specs;
  }

  if (args.dryRun) {
    printPlan(specs);
    return;
  }
  if (!url || !serviceKey) {
    console.error("error: set STAGING_SUPABASE_URL and STAGING_SUPABASE_SERVICE_ROLE_KEY for a real run, or use --dry-run");
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const authUsers = await listAuthUsers(admin);

  // Resolve existing pilot churches and preflight email ownership before any write.
  const existing: Record<string, ExistingPilotState> = {};
  for (const spec of specs) {
    const church = await admin.from("churches").select("id, invite_code, pilot_key").eq("pilot_key", spec.pilotKey).maybeSingle();
    if (church.error) throw church.error;
    if (!church.data) continue;
    const cid = (church.data as any).id as string;
    const [groups, links, profiles] = await Promise.all([
      admin.from("groups").select("id, name").eq("church_id", cid),
      admin.from("care_links").select("token, group_id, active").eq("church_id", cid),
      admin.from("profiles").select("user_id, role").eq("church_id", cid),
    ]);
    const state: ExistingPilotState = { churchId: cid, inviteCode: (church.data as any).invite_code, groupIds: {}, careTokens: {}, userIds: {} };
    for (const g of groups.data ?? []) state.groupIds![(g as any).name] = (g as any).id;
    for (const l of links.data ?? []) if ((l as any).active) state.careTokens![(groups.data ?? []).find((g: any) => g.id === (l as any).group_id)?.name ?? ""] = (l as any).token;
    const pastorProfile = (profiles.data ?? []).find((p: any) => p.role === "pastor") as any;
    if (pastorProfile) state.pastorUserId = pastorProfile.user_id;
    existing[spec.pilotKey] = state;

    const emails = [spec.pastorEmail, ...spec.groups.flatMap((g) => g.leaderEmails)];
    for (const email of emails) {
      const uid = authUsers.get(email.toLowerCase());
      if (!uid) continue;
      const profile = await admin.from("profiles").select("church_id").eq("user_id", uid).maybeSingle();
      if (profile.data && (profile.data as any).church_id !== cid) {
        console.error(`error: email "${email}" already belongs to another church`);
        process.exit(1);
      }
    }
  }

  for (const spec of specs) {
    let state = existing[spec.pilotKey];
    if (!state) {
      const now = new Date();
      const after = new Date(now.getTime() + 14 * 86_400_000);
      const inserted = await admin
        .from("churches")
        .insert({
          name: spec.name,
          locale: spec.locale,
          pilot_key: spec.pilotKey,
          pilot_active: true,
          pilot_started_at: now.toISOString(),
          after_survey_at: after.toISOString(),
        })
        .select("id, invite_code")
        .single();
      if (inserted.error) throw inserted.error;
      state = { churchId: (inserted.data as any).id, inviteCode: (inserted.data as any).invite_code, groupIds: {}, careTokens: {}, userIds: {} };
      existing[spec.pilotKey] = state;
    }
    const churchId = state.churchId!;
    const userIds: Record<string, string> = { ...(state.userIds ?? {}) };
    const ensureUser = async (email: string, role: "pastor" | "leader") => {
      const normalized = email.trim().toLowerCase();
      let uid = authUsers.get(normalized) ?? userIds[normalized];
      if (!uid) {
        const invited = await admin.auth.admin.inviteUserByEmail(email.trim(), { redirectTo: `${siteUrl}/auth/callback` });
        if (invited.error || !invited.data.user) throw invited.error ?? new Error(`invite failed for ${email}`);
        uid = invited.data.user.id;
        authUsers.set(normalized, uid);
      }
      userIds[normalized] = uid;
      const existingProfile = await admin.from("profiles").select("user_id").eq("user_id", uid).maybeSingle();
      if (!existingProfile.data) {
        const display = email.split("@")[0];
        const { error } = await admin.from("profiles").insert({ user_id: uid, church_id: churchId, role, display_name: display, locale: spec.locale });
        if (error) throw error;
      }
      return uid;
    };
    const pastorId = await ensureUser(spec.pastorEmail, "pastor");
    state.pastorUserId = pastorId;

    for (const group of spec.groups) {
      const leaderIds: string[] = [];
      for (const email of group.leaderEmails) leaderIds.push(await ensureUser(email, "leader"));
      let groupId = state.groupIds?.[group.name];
      if (!groupId) {
        const inserted = await admin
          .from("groups")
          .insert({ church_id: churchId, leader_id: leaderIds[0], name: group.name, locale: spec.locale })
          .select("id")
          .single();
        if (inserted.error) throw inserted.error;
        groupId = (inserted.data as any).id as string;
        state.groupIds = { ...(state.groupIds ?? {}), [group.name]: groupId };
      }
      let token = state.careTokens?.[group.name];
      if (!token) {
        const found = await admin.from("care_links").select("token").eq("group_id", groupId).eq("active", true).maybeSingle();
        if (found.data) token = (found.data as any).token;
        else {
          token = `care-${spec.pilotKey}-${group.name}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 64) || `care-${randomBytes(8).toString("hex")}`;
          const inserted = await admin.from("care_links").insert({ token, church_id: churchId, group_id: groupId, active: true });
          if (inserted.error) throw inserted.error;
        }
        if (!token) throw new Error(`care token missing for group ${group.name}`);
        state.careTokens = { ...(state.careTokens ?? {}), [group.name]: token };
      }
    }
    state.userIds = userIds;
    existing[spec.pilotKey] = state;
  }

  const plan = printPlan(specs, existing);
  for (const spec of specs) {
    const emails = [spec.pastorEmail, ...spec.groups.flatMap((g) => g.leaderEmails)];
    for (const email of emails) {
      const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: email.trim() });
      if (error) console.error(`warning: could not generate magic link for ${email}: ${error.message}`);
      else console.log(`magic link ${email}: ${(data as any).properties?.action_link ?? ""}`);
    }
  }
  if (plan.errors.length) process.exit(1);
}

main().catch((e) => {
  console.error("provision failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});

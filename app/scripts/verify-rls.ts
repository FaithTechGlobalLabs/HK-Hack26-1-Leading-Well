/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { checkStagingEnv, printStagingChecks, stagingEnvOk } from "./check-staging-env";

const url = process.env.STAGING_SUPABASE_URL;
const anonKey = process.env.STAGING_SUPABASE_ANON_KEY;
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY;

let failures = 0;
function report(name: string, ok: boolean, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
}

async function signIn(client: SupabaseClient, email: string, password: string) {
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

async function main() {
  const envChecks = checkStagingEnv(process.env);
  if (!stagingEnvOk(envChecks)) {
    printStagingChecks(envChecks);
    process.exit(1);
  }
  if (!url || !anonKey || !serviceKey) {
    report("env", false, "set STAGING_SUPABASE_URL, STAGING_SUPABASE_ANON_KEY and STAGING_SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
  const password = `Pilot-test-${suffix}`;
  const users: string[] = [];
  const churches: string[] = [];

  async function makeUser(label: string) {
    const email = `rls-${label}-${suffix}@example.org`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw error ?? new Error(`createUser failed for ${label}`);
    users.push(data.user.id);
    return { id: data.user.id, email };
  }

  try {
    const pastorA = await makeUser("pastor-a");
    const leaderA = await makeUser("leader-a");
    const pastorB = await makeUser("pastor-b");
    const leaderB = await makeUser("leader-b");

    async function makeChurch(label: string) {
      const { data, error } = await admin
        .from("churches")
        .insert({ name: `RLS Test ${label} ${suffix}`, invite_code: `rls-${label}-${suffix}` })
        .select("id")
        .single();
      if (error || !data) throw error ?? new Error("church insert failed");
      churches.push((data as any).id);
      return (data as any).id as string;
    }
    const churchA = await makeChurch("a");
    const churchB = await makeChurch("b");

    for (const [id, church, role] of [
      [pastorA.id, churchA, "pastor"],
      [leaderA.id, churchA, "leader"],
      [pastorB.id, churchB, "pastor"],
      [leaderB.id, churchB, "leader"],
    ] as const) {
      const { error } = await admin.from("profiles").insert({ user_id: id, church_id: church, role, display_name: role });
      if (error) throw error;
    }

    const groupA = await admin.from("groups").insert({ church_id: churchA, leader_id: leaderA.id, name: `Group A ${suffix}` }).select("id").single();
    const groupB = await admin.from("groups").insert({ church_id: churchB, leader_id: leaderB.id, name: `Group B ${suffix}` }).select("id").single();
    if (groupA.error || groupB.error) throw groupA.error ?? groupB.error;
    const gidA = (groupA.data as any).id as string;
    const gidB = (groupB.data as any).id as string;

    await admin.from("care_links").insert([
      { token: `rls-a-${suffix}`, church_id: churchA, group_id: gidA, active: true },
      { token: `rls-b-${suffix}`, church_id: churchB, group_id: gidB, active: true },
    ]);
    await admin.from("care_evidence").insert([
      {
        dedupe_key: `rls-a-${suffix}`,
        church_id: churchA,
        group_id: gidA,
        kind: "prayer",
        occurred_at: new Date().toISOString(),
        payload: { body: "A", visibility: "group", author: { role: "member", displayName: null }, shareWithPastor: true },
        author_role: "member",
        visibility: "group",
        share_with_pastor: true,
      },
      {
        dedupe_key: `rls-b-${suffix}`,
        church_id: churchB,
        group_id: gidB,
        kind: "prayer",
        occurred_at: new Date().toISOString(),
        payload: { body: "B", visibility: "group", author: { role: "member", displayName: null }, shareWithPastor: true },
        author_role: "member",
        visibility: "group",
        share_with_pastor: true,
      },
      {
        dedupe_key: `rls-a-unshared-leader-${suffix}`,
        church_id: churchA,
        group_id: gidA,
        kind: "prayer",
        occurred_at: new Date().toISOString(),
        payload: { body: "Unshared leader prayer", visibility: "group", author: { role: "leader", userId: leaderA.id, displayName: "Leader A" }, shareWithPastor: false },
        author_role: "leader",
        visibility: "group",
        share_with_pastor: false,
      },
    ]);

    const leaderAClient = await signIn(createClient(url, anonKey, { auth: { persistSession: false } }), leaderA.email, password);
    const pastorAClient = await signIn(createClient(url, anonKey, { auth: { persistSession: false } }), pastorA.email, password);

    const anonRead = await anon.from("care_evidence").select("id");
    report("anon cannot read care_evidence", !!anonRead.error || (anonRead.data?.length ?? 0) === 0);

    const leaderTable = await leaderAClient.from("care_evidence").select("id").eq("church_id", churchA);
    report("leader A cannot read care_evidence base table", !!leaderTable.error || (leaderTable.data?.length ?? 0) === 0);

    const leaderRpc = await leaderAClient.rpc("evidence_for_leader", { p_group_id: gidA });
    report("leader A reads own group evidence via RPC", !leaderRpc.error && ((leaderRpc.data as any[])?.length ?? 0) > 0);

    const leaderCrossRpc = await leaderAClient.rpc("evidence_for_leader", { p_group_id: gidB });
    report("leader A cannot read group B evidence via RPC", !leaderCrossRpc.error && ((leaderCrossRpc.data as any[])?.length ?? 0) === 0);

    const pastorTable = await pastorAClient.from("care_evidence").select("id").eq("church_id", churchA);
    report("pastor A cannot read care_evidence base table", !!pastorTable.error || (pastorTable.data?.length ?? 0) === 0);

    const pastorRpc = await pastorAClient.rpc("evidence_for_pastor", { p_church_id: churchA });
    const pastorRows = ((pastorRpc.data ?? []) as any[]);
    report("pastor A reads own church evidence via RPC", !pastorRpc.error && pastorRows.length > 0);
    report(
      "pastor A does not receive an unshared leader prayer",
      !pastorRows.some((row) => row.payload?.body === "Unshared leader prayer"),
    );

    const pastorCrossRpc = await pastorAClient.rpc("evidence_for_pastor", { p_church_id: churchB });
    report("pastor A cannot read church B evidence via RPC", !pastorCrossRpc.error && ((pastorCrossRpc.data as any[])?.length ?? 0) === 0);

    const roleEscalation = await leaderAClient.from("profiles").update({ role: "pastor" }).eq("user_id", leaderA.id).select("role");
    report("leader cannot change own role", !!roleEscalation.error || (roleEscalation.data?.length ?? 0) === 0);

    const globalResource = await admin.from("resources").insert({ source: "custom", title: `RLS global ${suffix}`, url: "https://example.org/global" }).select("id").single();
    if (globalResource.error) throw globalResource.error;
    const globalId = (globalResource.data as any).id as string;
    const globalEdit = await pastorAClient.from("resources").update({ title: "hacked" }).eq("id", globalId).select("id");
    report("pastor cannot edit global resources", !!globalEdit.error || (globalEdit.data?.length ?? 0) === 0);

    await admin.from("resources").delete().eq("id", globalId);
  } finally {
    if (churches.length) await admin.from("churches").delete().in("id", churches);
    for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => undefined);
  }

  console.log(failures === 0 ? "ALL ASSERTIONS PASSED" : `${failures} ASSERTION(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("verify-rls failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});

import { describe, expect, it } from "vitest";
import { canAccessGroupAs, isRoleAllowed } from "@/lib/supabase/guards";
import type { AppUser, Group } from "@/lib/data/types";

const leader: AppUser = { id: "leader-a", email: null, role: "leader", church_id: "church-a", display_name: "Leader A", locale: "en" };
const pastor: AppUser = { id: "pastor-a", email: null, role: "pastor", church_id: "church-a", display_name: "Pastor A", locale: "en" };
const group = (over: Partial<Group> = {}): Group => ({
  id: "group-a",
  church_id: "church-a",
  leader_id: "leader-a",
  name: "Group A",
  locale: "en",
  has_rightnow_access: false,
  created_at: "2026-12-01T00:00:00.000Z",
  ...over,
});

describe("role and group guards", () => {
  it("allows only the required role", () => {
    expect(isRoleAllowed(leader, "leader")).toBe(true);
    expect(isRoleAllowed(leader, "pastor")).toBe(false);
    expect(isRoleAllowed(pastor, "pastor")).toBe(true);
    expect(isRoleAllowed(pastor, "leader")).toBe(false);
    expect(isRoleAllowed(null, "leader")).toBe(false);
  });

  it("allows a leader their own group and rejects another group or wrong role", () => {
    expect(canAccessGroupAs(leader, group(), "leader")).toBe(true);
    expect(canAccessGroupAs(leader, group({ leader_id: "leader-b" }), "leader")).toBe(false);
    expect(canAccessGroupAs(leader, group(), "pastor")).toBe(false);
  });

  it("allows a pastor only groups in their own church", () => {
    expect(canAccessGroupAs(pastor, group(), "pastor")).toBe(true);
    expect(canAccessGroupAs(pastor, group({ church_id: "church-b" }), "pastor")).toBe(false);
    expect(canAccessGroupAs(leader, group(), "pastor")).toBe(false);
  });
});

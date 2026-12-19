import { notFound, redirect } from "next/navigation";
import { getRepo, type AppUser, type Group, type Repo } from "@/lib/data";
import { pageUser } from "@/lib/page-auth";

export type GuardRole = "leader" | "pastor";

export function isRoleAllowed(user: AppUser | null | undefined, role: GuardRole): user is AppUser {
  return !!user && user.role === role;
}

export function canAccessGroupAs(user: AppUser, group: Group, role: GuardRole): boolean {
  if (user.role !== role) return false;
  if (role === "leader") return group.leader_id === user.id;
  return group.church_id === user.church_id;
}

/** Page guard: signed-in user with the wrong role is redirected before any query runs. */
export async function requireRole(role: GuardRole, repo: Repo = getRepo()): Promise<AppUser> {
  const user = await pageUser(repo);
  if (user.role !== role) {
    redirect(role === "pastor" ? "/leader" : user.role === "pastor" ? "/pastor/care" : "/");
  }
  return user;
}

/** Page guard: group must belong to the signed-in leader or the pastor's own church. */
export async function requireGroupAccess(
  user: AppUser,
  groupId: string,
  repo: Repo = getRepo(),
  role: GuardRole = user.role,
): Promise<Group> {
  const group = await repo.getGroup(groupId);
  if (!group || !canAccessGroupAs(user, group, role)) notFound();
  return group;
}

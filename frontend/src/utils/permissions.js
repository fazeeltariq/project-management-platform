export const isLeader = (role) => role === "owner" || role === "admin";
export const canWriteTasks = (role) => ["owner", "admin", "member"].includes(role);
export const canManageProjects = isLeader;
export const canManageResources = isLeader;
export const canManageOnboarding = isLeader;

export const deriveProjectMemberIds = (activities = []) => {
  const memberships = new Map();
  const chronological = [...activities].reverse();

  for (const activity of chronological) {
    if (activity.metadata?.scope !== "project") continue;
    const userId = activity.metadata.userId?.toString();
    if (!userId) continue;

    if (activity.action === "MEMBER_ADDED") {
      memberships.set(userId, activity.metadata.projectMemberId?.toString());
    }
    if (activity.action === "MEMBER_REMOVED") memberships.delete(userId);
  }

  return memberships;
};

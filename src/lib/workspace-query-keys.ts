const tenant = (organizationId: string) => ["tenant", organizationId] as const;
const user = (organizationId: string, userId: string) =>
  [...tenant(organizationId), userId] as const;
export const workspaceQueryKeys = {
  tenant,
  overview: (organizationId: string, userId: string) =>
    [...user(organizationId, userId), "overview"] as const,
  events: (organizationId: string, userId: string) =>
    [...user(organizationId, userId), "events"] as const,
  tasks: (organizationId: string, userId: string) =>
    [...user(organizationId, userId), "tasks"] as const,
  assignees: (organizationId: string, userId: string) =>
    [...user(organizationId, userId), "assignees"] as const,
};

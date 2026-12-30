export const workspaceQueryKeys = {
  overview: (organizationId: string, userId: string) =>
    ["workspace", organizationId, userId, "overview"] as const,
  events: (organizationId: string, userId: string) =>
    ["workspace", organizationId, userId, "events"] as const,
  tasks: (organizationId: string, userId: string) =>
    ["workspace", organizationId, userId, "tasks"] as const,
};
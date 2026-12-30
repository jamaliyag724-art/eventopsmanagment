export type StatusCountGroup = {
  status: string;
  _count: { _all: number };
};

export function summarizeTaskStatuses(groups: readonly StatusCountGroup[]) {
  const count = (status: string) =>
    groups.reduce((sum, group) => sum + (group.status === status ? group._count._all : 0), 0);
  const totalTasks = groups.reduce((sum, group) => sum + group._count._all, 0);
  const doneTasks = count("DONE");

  return {
    totalTasks,
    doneTasks,
    inProgressTasks: count("IN_PROGRESS"),
    todoTasks: count("TODO"),
    blockedTasks: count("BLOCKED"),
    activeTasks: totalTasks - doneTasks,
  };
}

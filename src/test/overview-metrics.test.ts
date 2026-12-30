import { describe, expect, it } from "vitest";
import { summarizeTaskStatuses } from "@/lib/overview-metrics";

describe("overview task status metrics", () => {
  it("preserves task totals and status counts from grouped database rows", () => {
    expect(
      summarizeTaskStatuses([
        { status: "TODO", _count: { _all: 4 } },
        { status: "IN_PROGRESS", _count: { _all: 3 } },
        { status: "BLOCKED", _count: { _all: 1 } },
        { status: "DONE", _count: { _all: 2 } },
      ]),
    ).toEqual({
      totalTasks: 10,
      doneTasks: 2,
      inProgressTasks: 3,
      todoTasks: 4,
      blockedTasks: 1,
      activeTasks: 8,
    });
  });

  it("returns zeroed metrics when the organization has no tasks", () => {
    expect(summarizeTaskStatuses([])).toEqual({
      totalTasks: 0,
      doneTasks: 0,
      inProgressTasks: 0,
      todoTasks: 0,
      blockedTasks: 0,
      activeTasks: 0,
    });
  });
});
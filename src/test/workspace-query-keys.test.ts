import { describe, expect, it } from "vitest";
import { workspaceQueryKeys } from "@/lib/workspace-query-keys";

describe("workspace query key isolation", () => {
  it("keeps cached workspace data separate by organization and user", () => {
    expect(workspaceQueryKeys.events("org-a", "user-a")).not.toEqual(
      workspaceQueryKeys.events("org-b", "user-a"),
    );
    expect(workspaceQueryKeys.events("org-a", "user-a")).not.toEqual(
      workspaceQueryKeys.events("org-a", "user-b"),
    );
    expect(workspaceQueryKeys.tasks("org-a", "user-a")).not.toEqual(
      workspaceQueryKeys.tasks("org-b", "user-a"),
    );
    expect(workspaceQueryKeys.overview("org-a", "user-a")).not.toEqual(
      workspaceQueryKeys.overview("org-a", "user-b"),
    );
  });
});
import { IssueTrackerType, WorkspaceConfig, WorkspaceId } from "@cogwork/contracts";
import { assert, it } from "@effect/vitest";

import { schedulerStatsOf } from "./read-model";
import { initialState } from "./scheduler";

const registered = WorkspaceId.make("01a1a28e-b763-7ccb-9208-2b284d962dae");
const failed = WorkspaceId.make("01a1ebe3-0000-7000-8000-000000000000");

it("names each workspace's scheduler load with its display name", () => {
  const stats = schedulerStatsOf(
    {
      workspaces: [
        {
          source: "test",
          contributions: [],
          config: WorkspaceConfig.make({
            id: registered,
            displayName: "cogwork",
            checkoutPath: "/repos/cogwork",
            issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
            linearHistory: false,
          }),
        },
      ],
      failures: [{ id: failed, displayName: "web", source: "test", message: "checkout missing" }],
    },
    { globalLimit: 4, perWorkspaceLimit: 2, dailyBudget: 10 },
    { ...initialState, global: 1, startedRuns: new Map([["run-1", registered]]) },
  );

  assert.deepStrictEqual(
    stats.perWorkspace.map(({ id, displayName }) => [id, displayName]),
    [
      [registered, "cogwork"],
      [failed, "web"],
    ],
  );
});

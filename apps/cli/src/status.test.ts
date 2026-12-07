import { WorkspaceId } from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import { formatRequestBudgets, formatScheduler } from "./status";

describe("formatScheduler", () => {
  it("names each busy workspace by its display name", () => {
    const line = formatScheduler({
      scheduling: "running",
      globalInFlight: 4,
      globalLimit: 4,
      perWorkspaceLimit: 4,
      dailyBudgetUsed: 4,
      dailyBudgetLimit: 50,
      perWorkspace: [
        {
          id: WorkspaceId.make("01a1a28e-b763-7ccb-9208-2b284d962dae"),
          displayName: "cogwork",
          inFlight: 4,
          limit: 4,
        },
      ],
    });

    expect(line).toBe("scheduler: 4/4 in-flight · budget 4/50 (cogwork=4/4)");
  });
});

describe("formatRequestBudgets", () => {
  it("shows what remains, the reset, and the requests of each caller class for each credential", () => {
    const lines = formatRequestBudgets([
      {
        credential: "github/octocat",
        limits: [{ resource: "core", limit: 5000, remaining: 412, resetAtMillis: 600_000 }],
        heldUntilMillis: null,
        lastHour: [
          { caller: "run-critical", requests: 12 },
          { caller: "live-recheck", requests: 3 },
          { caller: "trigger-poll", requests: 400 },
          { caller: "maintenance", requests: 2 },
        ],
      },
    ]);

    expect(lines).toEqual([
      "request budgets:",
      "  - github/octocat",
      "      core: 412/5000 left · resets 1970-01-01T00:10:00.000Z",
      "      last hour: run-critical 12 · live-recheck 3 · trigger-poll 400 · maintenance 2",
    ]);
  });
});

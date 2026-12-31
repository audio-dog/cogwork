import { WorkspaceConfig } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";

import { recordedManagerLayer, WorktreeRecorder, workspaceWith } from "./git/worktree-fixtures";
import { IssueTracker } from "./issue-tracker/issue-tracker";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { RequestCaller } from "./request-budget";
import { RunLedger } from "./run-ledger";
import { branchName, layerMemory, record } from "./run-ledger-fixtures";
import { emptyService as emptySourceControl, SourceControlProvider } from "./source-control";
import { maintainWorktrees } from "./worktree-maintenance";

const base = workspaceWith();
const workspace = {
  ...base,
  config: WorkspaceConfig.make({ ...base.config, worktrees: { reapAfterMillis: 1 } }),
};
const held = { path: "/repo.worktrees/other-folder", branch: "fix/held" };
const orphan = { path: "/repo.worktrees/orphan", branch: "orphan" };

const maintenanceLayer = Layer.mergeAll(
  recordedManagerLayer({ worktrees: [{ path: "/repo", branch: "main" }, held, orphan] }),
  layerMemory,
  Layer.succeed(WorkspaceRegistry, readOnlyRegistry({ workspaces: [workspace], failures: [] })),
  Layer.mock(IssueTracker, { observe: () => Effect.succeed([]) }),
  Layer.succeed(SourceControlProvider, emptySourceControl),
  FileSystem.layerNoop({}),
  Path.layer,
);

describe("maintainWorktrees", () => {
  it.effect("keeps the worktree that a Run shares after its pull request closes", () =>
    Effect.gen(function* () {
      const ledger = yield* RunLedger;
      yield* ledger.insertRun(
        record("sharing", 1000, { workspace: workspace.config.id, branch: branchName(held.branch) }),
      );

      yield* maintainWorktrees();

      const { removed } = yield* WorktreeRecorder;
      assert.deepStrictEqual(yield* Ref.get(removed), [{ path: orphan.path, force: true }]);
    }).pipe(Effect.provideService(RequestCaller, "maintenance"), Effect.provide(maintenanceLayer)),
  );
});

import {
  BranchName,
  RunId,
  WorkflowDocument,
  WorkItemId,
  WorkspaceConfig,
  type WorktreeConfig,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";

import { BranchLease } from "./git/branch-lease";
import { WorktreeManager } from "./git/worktree";
import { emptyRegistry, type RegisteredWorkspace } from "./projector";
import { RunLedger } from "./run-ledger";
import { TriggerObservation } from "./triggers/trigger-observation";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { admission } from "./workflow-run-admissions-fixtures";
import { document, reviewWorkspace, workflowServiceWith } from "./workflow-run-documents-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const workspaceWith = (worktrees: WorktreeConfig | undefined): RegisteredWorkspace => ({
  ...reviewWorkspace,
  config: WorkspaceConfig.make({ ...reviewWorkspace.config, worktrees }),
});

const undeclared = workspaceWith(undefined);
const undeclaredReason =
  "The Workspace repo does not declare its Worktree setup. A person must declare setup commands, linked paths, or No setup needed in its Worktree settings";

const workspaceAdmission: TriggerAdmission = {
  ...admission,
  event: { ...admission.event, workspace: reviewWorkspace.config.id },
};

const documentWith = (permissionProfile: "read-only" | "full") =>
  WorkflowDocument.make({
    ...document,
    operations: document.operations.map((candidate) => ({ ...candidate, permissionProfile })),
  });

const done = { summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } };

class EnsuredWorktrees extends Context.Service<EnsuredWorktrees, Ref.Ref<number>>()(
  "@cogwork/engine/workflow-run-worktree-setup.test/EnsuredWorktrees",
) {
  static readonly layer = Layer.effect(EnsuredWorktrees, Ref.make(0));
}

const countingWorktreeLayer = Layer.unwrap(
  Effect.map(EnsuredWorktrees, (ensured) =>
    Layer.mock(WorktreeManager, {
      operationInProgress: () => Effect.succeed(null),
      ensure: () =>
        Ref.update(ensured, (count) => count + 1).pipe(
          Effect.as({
            branch: BranchName.make("workflow"),
            path: "/worktrees/workflow",
            created: true,
            shared: false,
            operationInProgress: null,
          }),
        ),
    }),
  ),
);

const testLayer = Layer.mergeAll(requirements, countingWorktreeLayer).pipe(
  Layer.provideMerge(EnsuredWorktrees.layer),
);

const registryOf = (workspaces: Ref.Ref<ReadonlyArray<RegisteredWorkspace>>) =>
  Ref.get(workspaces).pipe(Effect.map((current) => ({ ...emptyRegistry, workspaces: current })));

const worktreeSetupProgram = Effect.fn("WorkflowRunTest.worktreeSetupProgram")(function* (
  permissionProfile: "read-only" | "full",
  workspace: RegisteredWorkspace,
) {
  const workspaces = yield* Ref.make<ReadonlyArray<RegisteredWorkspace>>([workspace]);
  const rejection = yield* Ref.make<string | null>(null);
  const ensured = yield* EnsuredWorktrees;
  const observation = yield* TriggerObservation;
  const { runner, coordination } = yield* testProgram(
    [done, done],
    { workspaceRegistry: { state: registryOf(workspaces), refresh: registryOf(workspaces) } },
    workflowServiceWith(documentWith(permissionProfile)),
  ).pipe(
    Effect.provideService(TriggerObservation, {
      ...observation,
      recordRejection: (_admission, reason) => Ref.set(rejection, reason),
      clearRejection: () => Ref.set(rejection, null),
    }),
  );
  const attempt = Effect.fn("WorkflowRunTest.worktreeSetupAttempt")(function* () {
    const outcome = yield* runner.execute(workspaceAdmission);
    const [run] = yield* (yield* RunLedger).listRuns(1);
    const plan = run ? yield* (yield* RunLedger).getRunPlan(run.id) : null;
    return {
      outcome,
      tools: plan?.tools ?? null,
      rejection: yield* Ref.get(rejection),
      claims: yield* Ref.get(coordination.claims),
      attempts: (yield* Ref.get(coordination.attempts)).length,
      parks: (yield* Ref.get(coordination.parks)).length,
      worktrees: yield* Ref.get(ensured),
    };
  });
  return { workspaces, attempt };
});

const admitted = { outcome: "completed" as const, rejection: null, claims: 1, attempts: 1, parks: 0 };

describe("WorkflowRun Worktree setup readiness", () => {
  it.effect("holds a writable Run until its Workspace declares Worktree setup, then admits it", () =>
    Effect.gen(function* () {
      const { workspaces, attempt } = yield* worktreeSetupProgram("full", undeclared);
      const waiting = yield* attempt();
      yield* Ref.set(workspaces, [workspaceWith({ setup: "not-needed" })]);
      const ready = yield* attempt();

      assert.deepStrictEqual(
        { waiting, ready },
        {
          waiting: {
            outcome: "waiting",
            tools: null,
            rejection: undeclaredReason,
            claims: 0,
            attempts: 0,
            parks: 0,
            worktrees: 0,
          },
          ready: { ...admitted, tools: [], worktrees: 1 },
        },
      );
    }).pipe(Effect.provide(testLayer), Effect.scoped),
  );

  it.effect("runs a read-only Run on a Workspace with undeclared Worktree setup", () =>
    Effect.gen(function* () {
      const { attempt } = yield* worktreeSetupProgram("read-only", undeclared);

      assert.deepStrictEqual(yield* attempt(), { ...admitted, tools: [], worktrees: 0 });
    }).pipe(Effect.provide(testLayer), Effect.scoped),
  );

  it.effect.each([
    { name: "setup commands", worktrees: { setup: ["pnpm install"] }, tools: ["worktree-setup"] },
    { name: "linked paths", worktrees: { linkPaths: [".env"] }, tools: [] },
    { name: "not-needed", worktrees: { setup: "not-needed" as const }, tools: [] },
  ])("admits a writable Run on a Workspace that declares $name", ({ worktrees, tools }) =>
    Effect.gen(function* () {
      const { attempt } = yield* worktreeSetupProgram("full", workspaceWith(worktrees));

      assert.deepStrictEqual(yield* attempt(), { ...admitted, tools, worktrees: 1 });
    }).pipe(Effect.provide(testLayer), Effect.scoped),
  );
});

describe("WorkflowRun Branch lease", () => {
  const holder = { run: RunId.make("run-holder"), workItem: WorkItemId.make("issue:review:%2342") };

  it.effect("holds a writable Run while another Run leases its branch, then admits it", () =>
    Effect.gen(function* () {
      const { attempt } = yield* worktreeSetupProgram("full", workspaceWith({ setup: "not-needed" }));
      const holderScope = yield* Scope.make();
      yield* Effect.flatMap(BranchLease, ({ take }) =>
        take({ workspace: reviewWorkspace.config.id, branch: BranchName.make("workflow") }, holder),
      ).pipe(Scope.provide(holderScope));

      const waiting = yield* attempt();
      yield* Scope.close(holderScope, Exit.void);
      const ready = yield* attempt();
      const afterReady = yield* attempt();

      assert.deepStrictEqual(
        { waiting, ready, afterReady },
        {
          waiting: {
            outcome: "waiting",
            tools: null,
            rejection: "Run run-holder of issue:review:%2342 holds the lease of branch workflow",
            claims: 0,
            attempts: 0,
            parks: 0,
            worktrees: 0,
          },
          ready: { ...admitted, tools: [], worktrees: 1 },
          afterReady: { ...admitted, tools: [], claims: 2, attempts: 2, worktrees: 2 },
        },
      );
    }).pipe(Effect.provide(testLayer), Effect.scoped),
  );
});

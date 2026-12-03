import {
  BranchName,
  IssueTrackerType,
  keyOf,
  WorkflowActionArtifact,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import type { HarnessRequest } from "./harness";
import { issueTrackerWorkflowCatalogContribution } from "./issue-workflow-catalog";
import { emptyRegistry, type RegisteredWorkspace } from "./projector";
import { RunLedger } from "./run-ledger";
import { emptyService as emptySourceControl, type WorkflowPullRequestInput } from "./source-control";
import { admission } from "./workflow-run-admissions-fixtures";
import { decodeWorkItem, document, workflowServiceFor } from "./workflow-run-documents-fixtures";
import { requirements, resultEvent, testProgram } from "./workflow-run-fixtures";
import { PullRequestReadiness, WorktreeManager } from "./worktree";

const publishEntry = WorkflowCatalogKey.make("github.agent-publishes-pull-request");

const githubWorkspace = {
  source: "test",
  repository: "owner/repo",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("github"),
    displayName: "github",
    checkoutPath: "/repos/github",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
} satisfies RegisteredWorkspace;

const issue = WorkItemRef.cases.Issue.make({
  workspace: githubWorkspace.config.id,
  id: decodeWorkItem("#1445"),
});
const issueAdmission = {
  ...admission,
  event: { ...admission.event, key: issue, workspace: githubWorkspace.config.id },
};

const publishingDocument = WorkflowDocument.make({
  ...document,
  operations: document.operations.map((candidate) => ({
    ...candidate,
    permissionProfile: "full" as const,
    transitions: candidate.transitions.map((transition) => ({
      ...transition,
      actions: [{ entry: publishEntry, parameters: [] }],
    })),
  })),
});

const output = { summary: "Published", stuck: false, answers: { done: "yes" }, inputs: { notification: "" } };

const worktreeLayer = Layer.mock(WorktreeManager, {
  ensure: () =>
    Effect.succeed({
      branch: BranchName.make("1445"),
      path: "/worktrees/1445",
      created: true,
      operationInProgress: null,
    }),
  pullRequestReadiness: (_workspace, _item, branch = "") =>
    Effect.succeed(PullRequestReadiness.Ready({ headBranch: branch, baseBranch: "main" })),
  pushBranch: () => Effect.void,
});

const runPublishing = Effect.fn("test.runPublishing")(
  function* (publishedCopy: WorkflowDocument) {
    const opened = yield* Ref.make<ReadonlyArray<WorkflowPullRequestInput>>([]);
    const sourceControl = {
      ...emptySourceControl,
      openWorkflowPullRequest: (selected, input) =>
        Ref.update(opened, (current) => [...current, input]).pipe(
          Effect.as(
            WorkflowActionArtifact.make({
              kind: "PullRequestOpened",
              workspace: selected.config.id,
              issue: decodeWorkItem("#1500"),
              url: "https://github.com/owner/repo/pull/1500",
              origin: input.origin,
            }),
          ),
        ),
    } satisfies typeof emptySourceControl;
    const toolNames = yield* Ref.make<ReadonlyArray<string>>([]);
    const callPublish = (request: HarnessRequest) => {
      const execute = request.engineTools?.find(({ name }) => name === "publish-pull-request")?.execute;
      if (!execute) return Effect.void;
      return Effect.promise(() => Promise.resolve(execute({ title: "Publish", body: "Closes #1445" })));
    };
    const { runner } = yield* testProgram(
      [],
      {
        registry: { ...emptyRegistry, workspaces: [githubWorkspace] },
        sourceControl,
        run: (request) =>
          Stream.fromEffect(
            Ref.set(toolNames, request.engineTools?.map(({ name }) => name) ?? []).pipe(
              Effect.andThen(callPublish(request)),
              Effect.andThen(resultEvent(output)),
            ),
          ),
      },
      workflowServiceFor(publishedCopy, issueTrackerWorkflowCatalogContribution("github").entries),
    );
    yield* runner.execute(issueAdmission);
    const ledger = yield* RunLedger;
    const [run] = yield* ledger.listRuns(1);
    const plan = run ? yield* ledger.getRunPlan(run.id) : null;
    return {
      run,
      planTools: plan?.tools,
      toolNames: yield* Ref.get(toolNames),
      opened: (yield* Ref.get(opened)).map(({ headBranch, origin }) => ({
        headBranch,
        writeKey: origin.writeKey,
      })),
    };
  },
  Effect.provide(Layer.merge(requirements, worktreeLayer)),
  Effect.scoped,
);

describe("WorkflowRun", () => {
  it.effect("gives the publish-pull-request tool only to an Operation whose Transition names its entry", () =>
    Effect.gen(function* () {
      const publishing = yield* runPublishing(publishingDocument);
      const notifying = yield* runPublishing(document);

      assert.deepStrictEqual(
        { planTools: publishing.planTools, toolNames: publishing.toolNames, opened: publishing.opened },
        {
          planTools: ["publish-pull-request"],
          toolNames: ["publish-pull-request"],
          opened: [
            {
              headBranch: publishing.run?.branch,
              writeKey: `${keyOf(issue)}:${publishing.run?.operation}:${publishing.run?.id}:publish-pull-request`,
            },
          ],
        },
      );
      assert.deepStrictEqual(
        { planTools: notifying.planTools, toolNames: notifying.toolNames, opened: notifying.opened },
        { planTools: [], toolNames: [], opened: [] },
      );
    }),
  );
});

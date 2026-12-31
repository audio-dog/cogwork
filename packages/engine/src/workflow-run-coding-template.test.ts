import {
  BranchName,
  Cause,
  ConnectionId,
  IssueTrackerType,
  keyOf,
  LineageId,
  type StructuredOutputCompleteValue,
  WorkflowActionArtifact,
  type WorkflowDocument,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Struct from "effect/Struct";

import { CredentialStore } from "./connections/credential-store";
import { PullRequestReadiness, WorktreeManager } from "./git/worktree";
import { githubSourceControlActionEntries } from "./github/provider";
import { type IssueTrackerService, makeEmpty as makeEmptyIssueTracker } from "./issue-tracker/issue-tracker";
import { issueTrackerWorkflowCatalogContribution } from "./issue-workflow-catalog";
import type { RegisteredWorkspace } from "./projector";
import { emptyRegistry } from "./projector";
import { emptyService as emptySourceControl, SourceControlProvider } from "./source-control";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import type { WorkflowsService } from "./workflow";
import { cogworkWorkflowCatalogContribution } from "./workflow-catalog";
import {
  decodeWorkItem,
  decodeWorkspace,
  harnessName,
  workflow,
  workflowServiceWith,
} from "./workflow-run-documents-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

class CodingPipelineProbe extends Context.Service<CodingPipelineProbe, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/workflow-run-coding-template.test/CodingPipelineProbe",
) {
  static readonly layer = Layer.effect(CodingPipelineProbe, Ref.make<ReadonlyArray<string>>([]));
}

const codingSourceControlLayer = Layer.effect(
  SourceControlProvider,
  Effect.map(CodingPipelineProbe, (calls) => ({
    ...emptySourceControl,
    workflowCatalogContribution: { entries: githubSourceControlActionEntries, templates: [] },
    resolvePullRequest: (_workspace, item) =>
      Effect.succeed(
        Predicate.isTagged(item, "PullRequest")
          ? {
              number: item.number,
              url: `https://example.test/pull/${item.number}`,
              headBranch: `${item.number}-follow-up`,
              baseBranch: "main",
            }
          : null,
      ),
    openWorkflowPullRequest: (_workspace, input) =>
      Ref.update(calls, (current) => [...current, `open:${input.title}`]).pipe(
        Effect.map(() =>
          WorkflowActionArtifact.make({
            kind: "PullRequestOpened",
            workspace: decodeWorkspace("github"),
            issue: decodeWorkItem("#802"),
            url: "https://example.test/pull/802",
            origin: input.origin,
          }),
        ),
      ),
    recordPullRequestPush: (_workspace, pullRequest, origin) =>
      Ref.update(calls, (current) => [...current, `push:${pullRequest.number}`]).pipe(
        Effect.map(() =>
          WorkflowActionArtifact.make({
            kind: "PullRequestUpdated",
            workspace: decodeWorkspace("github"),
            issue: decodeWorkItem(`#${pullRequest.number}`),
            url: pullRequest.url,
            origin,
          }),
        ),
      ),
  })),
);

const codingWorktreeLayer = Layer.unwrap(
  Effect.map(CodingPipelineProbe, (calls) =>
    Layer.mock(WorktreeManager, {
      ensure: (_workspace, item) =>
        Effect.succeed({
          branch: BranchName.make(`${item.id.slice(1)}-coding-template`),
          path: `/worktrees/${item.id.slice(1)}`,
          created: true,
          shared: false,
          operationInProgress: null,
        }),
      pullRequestReadiness: (_workspace, _item, branch) => {
        if (!branch) return Effect.die("Test run has no branch");
        return Effect.succeed(PullRequestReadiness.Ready({ headBranch: branch, baseBranch: "main" }));
      },
      pushBranch: (_workspace, branch) =>
        Ref.update(calls, (current) => [...current, `push-branch:${branch}`]),
      pushBranchIfAhead: (_workspace, branch) =>
        Ref.update(calls, (current) => [...current, `push-if-ahead:${branch}`]).pipe(Effect.as(true)),
    }),
  ),
);

const githubConnectionCredentials = Layer.mock(CredentialStore, {
  bearerToken: () =>
    Effect.succeed({
      source: "stored-oauth",
      token: Redacted.make("github-connection-token"),
      identity: null,
    }),
});

const codingWorkspace = {
  source: "control-store:workspace",
  repository: "owner/repo",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("github"),
    displayName: "github",
    checkoutPath: "/repos/github",
    issueTracker: {
      type: IssueTrackerType.make("github"),
      connectionId: ConnectionId.make("github/owner"),
    },
    linearHistory: false,
    worktrees: { setup: "not-needed" },
  }),
} satisfies RegisteredWorkspace;

const codingContribution = issueTrackerWorkflowCatalogContribution("github");

const codingCatalog: WorkflowsService["catalog"] = Effect.succeed({
  catalog: {
    entries: [
      ...cogworkWorkflowCatalogContribution.entries,
      ...codingContribution.entries,
      ...githubSourceControlActionEntries,
    ],
    instructionPackages: ["triage-agent", "implement-agent", "follow-up-agent"],
    harnesses: [],
  },
  machine: {
    workspaces: [{ id: codingWorkspace.config.id, binds: ["github"], worktreeSetupDeclared: true }],
    connections: [],
    harnesses: [{ name: harnessName, available: true }],
    defaultHarness: harnessName,
    readyNeeds: [],
  },
});

const codingAdmission = (codingDocument: WorkflowDocument, triggerId: string, item: WorkItemRef) => {
  const selected = codingDocument.triggers.find(({ id }) => id === triggerId);
  if (!selected) throw new Error(`Missing coding Trigger ${triggerId}`);
  return {
    event: {
      key: item,
      revision: `${triggerId}:${keyOf(item)}`,
      cause: triggerId === "needs-info-comment" ? Cause.cases.Person.make({}) : Cause.cases.Unknown.make({}),
      atMillis: 1_000,
      entry: selected.entry,
      workspace: codingWorkspace.config.id,
      parameters: selected.parameters,
    },
    subscription: {
      workflow,
      trigger: selected.id,
      operation: selected.start,
      entry: selected.entry,
      parameters: selected.parameters,
      filters: [],
      workspaces: [codingWorkspace.config.id],
      catchUp: { since: 0 },
    },
    lineage: {
      root: LineageId.make(`${triggerId}:${keyOf(item)}`),
      parent: null,
      hop: 0,
    },
  } satisfies TriggerAdmission;
};

const codingTestLayer = Layer.mergeAll(
  requirements,
  githubConnectionCredentials,
  codingSourceControlLayer,
  codingWorktreeLayer,
).pipe(Layer.provideMerge(CodingPipelineProbe.layer));

describe("WorkflowRun", () => {
  it.effect("runs the GitHub coding template through tracker and source-control seams", () =>
    Effect.gen(function* () {
      const template = codingContribution.templates.find(({ id }) => id === "github-coding-pipeline");
      if (!template) return yield* Effect.die("GitHub coding template is missing");
      const codingDocument = template.document;
      const codingService = Struct.assign(workflowServiceWith(codingDocument), { catalog: codingCatalog });
      const calls = yield* CodingPipelineProbe;
      const sourceControl = yield* SourceControlProvider;
      const baseTracker = yield* makeEmptyIssueTracker;
      const tracker = {
        ...baseTracker,
        createIssue: (workspace, input) =>
          Ref.update(calls, (current) => [
            ...current,
            `create:${input.title}:${input.labels.join(",")}`,
          ]).pipe(
            Effect.as(
              WorkflowActionArtifact.make({
                kind: "IssueCreated",
                workspace: workspace.config.id,
                issue: decodeWorkItem("#804"),
                url: "https://example.test/issues/804",
                origin: input.origin,
              }),
            ),
          ),
        commentIssue: (_workspace, issue, body) =>
          Ref.update(calls, (current) => [...current, `comment:${issue}:${body}`]),
        addLabels: (_workspace, issue, labels) =>
          Ref.update(calls, (current) => [...current, `labels:${issue}:${labels.join(",")}`]),
        removeLabel: (_workspace, issue, label) =>
          Ref.update(calls, (current) => [...current, `unlabel:${issue}:${label}`]),
      } satisfies IssueTrackerService;
      const registry = { ...emptyRegistry, workspaces: [codingWorkspace] };
      const runCodingAdmission = (
        admission: TriggerAdmission,
        result: StructuredOutputCompleteValue["object"],
      ) =>
        testProgram([result], { issueTracker: tracker, registry, sourceControl }, codingService).pipe(
          Effect.tap(({ observationStore }) => observationStore.putAll([admission])),
          Effect.tap(({ runner }) => runner.execute(admission)),
        );
      const issue = (id: string) =>
        WorkItemRef.cases.Issue.make({
          workspace: codingWorkspace.config.id,
          id: decodeWorkItem(id),
        });
      const needsInfoProgram = yield* runCodingAdmission(
        codingAdmission(codingDocument, "needs-triage", issue("#800")),
        {
          summary: "More information needed",
          stuck: false,
          answers: { role: "needs-info" },
          inputs: { comment: "Please add the failing logs.", hand_off: "Waiting for logs." },
        },
      );
      yield* runCodingAdmission(codingAdmission(codingDocument, "needs-info-comment", issue("#801")), {
        summary: "Ready after reporter reply",
        stuck: false,
        answers: { role: "ready-for-agent" },
        inputs: { comment: "Thanks, this is ready.", hand_off: "" },
      });
      yield* runCodingAdmission(codingAdmission(codingDocument, "ready-for-agent", issue("#802")), {
        summary: "Implementation complete",
        stuck: false,
        answers: { "remaining-work": "follow-up-ticket" },
        inputs: {
          pr_title: "Implement retries",
          pr_body: "Closes #802",
          issue_title: "Retry the webhook delivery",
          issue_body: "Follows #802.",
        },
        workspace: codingWorkspace.config.id,
      });
      yield* runCodingAdmission(
        codingAdmission(
          codingDocument,
          "checks-failed",
          WorkItemRef.cases.PullRequest.make({
            workspace: codingWorkspace.config.id,
            number: 803,
          }),
        ),
        {
          summary: "Fixed failing check",
          stuck: false,
          answers: { reply: "no" },
          inputs: { comment: "" },
        },
      );

      assert.deepStrictEqual(yield* Ref.get(calls), [
        "comment:#800:Please add the failing logs.",
        "labels:#800:needs-info",
        "unlabel:#800:needs-triage",
        "comment:#801:Thanks, this is ready.",
        "labels:#801:ready-for-agent",
        "unlabel:#801:needs-triage",
        "push-branch:802",
        "open:Implement retries",
        "create:Retry the webhook delivery:needs-triage",
        "push-if-ahead:803-follow-up",
        "push:803",
      ]);
      assert.strictEqual(
        (yield* Ref.get(needsInfoProgram.coordination.parks)).at(-1)?.reason._tag,
        "HandedToYou",
      );
    }).pipe(Effect.provide(codingTestLayer), Effect.scoped),
  );
});

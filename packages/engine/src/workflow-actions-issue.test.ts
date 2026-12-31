import {
  Cause,
  keyOf,
  LineageId,
  RunId,
  validateWorkflow,
  WorkflowActionTarget,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowId,
  WorkflowNodeId,
  WorkflowWorkspaceSelection,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { Coordination, fold } from "./coordination";
import { IssueTracker, makeEmpty } from "./issue-tracker/issue-tracker";
import { issueTrackerWorkflowCatalogContribution } from "./issue-workflow-catalog";
import type { RegisteredWorkspace } from "./projector";
import { RequestCaller } from "./request-budget";
import { SlackWrite } from "./slack-write";
import { engineTestLayer } from "./testing/engine-test-layer";
import { trackerTriggerEntries } from "./triggers/tracker-trigger-source";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import {
  makeMemoryTriggerObservationStore,
  TriggerObservationStore,
} from "./triggers/trigger-observation-store";
import { buildWorkflowActionPlan, executeWorkflowActionPlan } from "./workflow-action-plan";
import {
  WorkflowActionPlanStore,
  memoryLayer as workflowActionPlanStoreLayer,
} from "./workflow-action-plan-store";
import { actionEntryFor } from "./workflow-action-registry";
import { type IssueTrackerApp, issueTrackerApps } from "./workflow-actions-issue";
import { memoryLayer as workflowArtifactStoreLayer } from "./workflow-artifact-store";

const attempt = RunId.make("issue-plan");
const operation = WorkflowNodeId.make("write");
const item = WorkItemId.make("#899");
const existingIssue = WorkItemId.make("#7");
const issueTrackers = {
  github: { type: "github" },
  linear: { type: "linear", teams: ["CGW"] },
} as const;

const workspaceFor = (system: IssueTrackerApp) =>
  Schema.decodeEffect(WorkspaceConfig)({
    id: `${system}-repo`,
    displayName: `${system}-repo`,
    checkoutPath: `/${system}`,
    issueTracker: issueTrackers[system],
  }).pipe(
    Effect.map((config): RegisteredWorkspace => ({
      source: "control-store:workspace",
      contributions: [],
      config,
    })),
  );

const admissionFor = (workspace: RegisteredWorkspace): TriggerAdmission => {
  const ref = WorkItemRef.cases.Issue.make({ workspace: workspace.config.id, id: item });
  const entry = WorkflowCatalogKey.make(`${workspace.config.issueTracker.type}.issue-changed`);
  return {
    event: {
      key: ref,
      revision: "1",
      cause: Cause.cases.Unknown.make({}),
      atMillis: 1,
      entry,
      workspace: workspace.config.id,
    },
    subscription: {
      workflow: WorkflowId.make("issue-writes"),
      trigger: WorkflowNodeId.make("issue-changed"),
      operation,
      entry,
      parameters: [],
      filters: [],
      workspaces: [workspace.config.id],
      catchUp: { since: 0 },
    },
    lineage: {
      root: LineageId.make(keyOf(ref)),
      parent: null,
      hop: 0,
    },
  };
};

const writeTransitions = (system: IssueTrackerApp) => [
  {
    when: [],
    actions: [
      { entry: WorkflowCatalogKey.make(`${system}.comment-this-item`), parameters: [] },
      {
        entry: WorkflowCatalogKey.make(`${system}.add-label`),
        parameters: [{ id: "label", value: "ready" }],
      },
      {
        entry: WorkflowCatalogKey.make(`${system}.remove-label`),
        parameters: [{ id: "label", value: "triage" }],
      },
      { entry: WorkflowCatalogKey.make(`${system}.close-this-issue`), parameters: [] },
    ],
    handOff: null,
  },
];

const writeOperation = (
  system: IssueTrackerApp,
  transitions: WorkflowDocument["operations"][number]["transitions"] = writeTransitions(system),
) =>
  ({
    id: operation,
    name: "Write",
    instructionPackage: null,
    instruction: "Write to the issue.",
    permissionProfile: "read-only",
    commands: { allow: [], deny: [] },
    connections: [],
    requires: [],
    model: { harness: null, model: null, options: [] },
    forEach: null,
    questions: [],
    transitions,
    hints: [],
  }) as const;

const requirements = Layer.mergeAll(
  engineTestLayer(),
  workflowActionPlanStoreLayer,
  workflowArtifactStoreLayer,
  Layer.effect(TriggerObservationStore, makeMemoryTriggerObservationStore),
  Layer.mock(Coordination, {
    fold,
    read: () =>
      Effect.succeed(
        fold({ claim: null, attempts: [], handbacks: [], parks: [], revision: null }, "cogwork", 0),
      ),
  }),
  Layer.mock(SlackWrite, {}),
);

describe("Issue Action entries", () => {
  it("refuses each current-item action on an issue of the other tracker", () => {
    const catalog = {
      entries: issueTrackerApps.flatMap((system) => [
        ...trackerTriggerEntries(system),
        ...issueTrackerWorkflowCatalogContribution(system).entries,
      ]),
      instructionPackages: [],
      harnesses: [],
    };
    const openPullRequest = writeOperation("github", [
      {
        when: [],
        actions: [{ entry: WorkflowCatalogKey.make("github.open-pull-request"), parameters: [] }],
        handOff: null,
      },
    ]);
    const itemKindMessages = (triggerApp: IssueTrackerApp, write: WorkflowDocument["operations"][number]) =>
      validateWorkflow(
        WorkflowDocument.make({
          name: "Cross-tracker writes",
          workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
          triggers: [
            {
              id: WorkflowNodeId.make("labelled"),
              entry: WorkflowCatalogKey.make(`${triggerApp}.issue-has-label`),
              parameters: [{ id: "label", value: "ready" }],
              filters: [],
              start: operation,
            },
          ],
          operations: [write],
        }),
        catalog,
      )
        .filter(({ code }) => code === "item-kind-mismatch")
        .map(({ message }) => message);

    assert.deepStrictEqual(itemKindMessages("linear", writeOperation("github")), [
      "Action github.comment-this-item in Operation write acts only on github.issue, but linear.issue reaches it",
      "Action github.add-label in Operation write acts only on github.issue, but linear.issue reaches it",
      "Action github.remove-label in Operation write acts only on github.issue, but linear.issue reaches it",
      "Action github.close-this-issue in Operation write acts only on github.issue, but linear.issue reaches it",
    ]);
    assert.deepStrictEqual(itemKindMessages("github", writeOperation("linear")), [
      "Action linear.comment-this-item in Operation write acts only on linear.issue, but github.issue reaches it",
      "Action linear.add-label in Operation write acts only on linear.issue, but github.issue reaches it",
      "Action linear.remove-label in Operation write acts only on linear.issue, but github.issue reaches it",
      "Action linear.close-this-issue in Operation write acts only on linear.issue, but github.issue reaches it",
    ]);
    assert.deepStrictEqual(itemKindMessages("github", writeOperation("github")), []);
    assert.deepStrictEqual(itemKindMessages("linear", writeOperation("linear")), []);
    assert.deepStrictEqual(itemKindMessages("linear", openPullRequest), []);
  });

  for (const system of issueTrackerApps) {
    it.effect(`freezes ${system} new and existing issue targets from the selected Workspace`, () =>
      Effect.gen(function* () {
        const workspace = yield* workspaceFor(system);
        const workspaceId = workspace.config.id;
        const targetOf = (action: string, selected: string, inputs: Record<string, string>) => {
          const entry = actionEntryFor(`${system}.${action}`);
          assert.isDefined(entry);
          return entry.target({
            entry: entry.row,
            admission: admissionFor(workspace),
            workspaces: [workspace],
            inputs,
            parameters: [],
            workspace: selected,
            sourceControl: undefined,
          });
        };
        const frozen = {
          workspace: workspaceId,
          app: workspace.config.issueTracker.type,
          issueTracker: workspace.config.issueTracker,
          repository: null,
        };

        assert.deepStrictEqual(
          yield* targetOf("create-issue", workspaceId, {}),
          WorkflowActionTarget.cases.NewIssue.make(frozen),
        );
        assert.deepStrictEqual(
          yield* targetOf("create-issue", "none", {}),
          WorkflowActionTarget.cases.NoWorkspace.make({}),
        );
        assert.deepStrictEqual(
          yield* targetOf("comment-issue", workspaceId, { issue: `${workspaceId}:${existingIssue}` }),
          WorkflowActionTarget.cases.ExistingIssue.make({ ...frozen, issue: existingIssue }),
        );
        const otherWorkspace = yield* Effect.result(
          targetOf("comment-issue", workspaceId, { issue: `other-repo:${existingIssue}` }),
        );
        assert.isTrue(Result.isFailure(otherWorkspace));
      }).pipe(Effect.provideService(RequestCaller, "run-critical")),
    );

    it.effect(`freezes the current ${system} issue and writes through the issue tracker port`, () =>
      Effect.gen(function* () {
        const workspace = yield* workspaceFor(system);
        const admission = admissionFor(workspace);
        const document = WorkflowDocument.make({
          name: "Issue writes",
          workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
          triggers: [],
          operations: [writeOperation(system)],
        });
        const plan = yield* buildWorkflowActionPlan({
          admission,
          document,
          operation: writeOperation(system),
          catalog: {
            entries: issueTrackerWorkflowCatalogContribution(system).entries,
            instructionPackages: [],
            harnesses: [],
          },
          workspaces: [workspace],
          output: { summary: "Write", answers: {}, inputs: { comment: "Done" } },
          attempt,
          createdAtMillis: 10,
          workflowRevision: 1,
        });
        const calls = yield* Ref.make<ReadonlyArray<string>>([]);
        const record = (call: string) => Ref.update(calls, (current) => [...current, call]);
        const tracker = {
          ...(yield* makeEmpty),
          commentIssue: (target, issue, body, writeKey) =>
            record(`comment ${target.config.id} ${issue} ${body} ${writeKey}`),
          addLabels: (target, issue, labels) =>
            record(`add ${target.config.id} ${issue} ${labels.join(",")}`),
          removeLabel: (target, issue, label) => record(`remove ${target.config.id} ${issue} ${label}`),
          closeIssue: (target, issue) => record(`close ${target.config.id} ${issue}`),
        } satisfies typeof IssueTracker.Service;
        yield* (yield* WorkflowActionPlanStore).create(plan);

        const result = yield* executeWorkflowActionPlan(plan, admission).pipe(
          Effect.provideService(IssueTracker, tracker),
        );

        assert.deepStrictEqual(
          plan.steps.map(({ target }) => target),
          plan.steps.map(() =>
            WorkflowActionTarget.cases.CurrentIssue.make({
              workspace: workspace.config.id,
              app: workspace.config.issueTracker.type,
              issueTracker: workspace.config.issueTracker,
              repository: null,
              issue: item,
            }),
          ),
        );
        assert.strictEqual(result._tag, "Complete");
        const workspaceId = workspace.config.id;
        assert.deepStrictEqual(yield* Ref.get(calls), [
          `comment ${workspaceId} ${item} Done ${plan.steps[0]?.writeKey}`,
          `add ${workspaceId} ${item} ready`,
          `remove ${workspaceId} ${item} triage`,
          `close ${workspaceId} ${item}`,
        ]);
      }).pipe(Effect.provide(requirements)),
    );
  }
});

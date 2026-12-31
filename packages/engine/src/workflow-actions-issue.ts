import {
  WorkflowActionOrigin,
  type WorkflowActionPlanStep,
  WorkflowActionTarget,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  type WorkflowWorkspaceSource,
  WorkItemId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import type { RegisteredWorkspace, WorkspaceIssueTrackerBinding } from "./projects/projector";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import {
  type ActionContext,
  type ActionEntry,
  type ActionExecutor,
  decodeFailure,
  type EngineToolName,
  invalidTarget,
  parameterValues,
  stringInput,
  type TargetContext,
  type TargetProducer,
  targetWorkspaceOf,
  WorkflowActionPlanDecodeError,
} from "./workflow-action-entry";

export const issueTrackerApps = ["github", "linear"] as const;
export type IssueTrackerApp = (typeof issueTrackerApps)[number];

type FrozenIssueTarget = Omit<WorkspaceIssueTrackerBinding, "config"> & {
  readonly app: WorkspaceIssueTrackerBinding["config"]["issueTracker"]["type"];
  readonly config: WorkspaceIssueTrackerBinding["config"];
};

const frozenIssueTarget = Effect.fn("WorkflowActionPlan.frozenIssueTarget")(function* (
  entry: WorkflowCatalogEntry,
  selected: ReadonlyArray<RegisteredWorkspace>,
  workspaceId: string | undefined,
) {
  if (workspaceId === "none") return Option.none<FrozenIssueTarget>();
  if (workspaceId === undefined) return yield* decodeFailure(`Action ${entry.key} needs a Workspace`);
  const app = issueTrackerApps.find((candidate) => candidate === entry.system);
  const workspace = selected.find(({ config }) => config.id === workspaceId);
  if (!app || workspace?.config.issueTracker.type !== app) {
    return yield* decodeFailure(`Workspace ${workspaceId} does not bind ${entry.system ?? "the action app"}`);
  }
  return Option.some<FrozenIssueTarget>({
    app: workspace.config.issueTracker.type,
    config: { id: workspace.config.id, issueTracker: workspace.config.issueTracker },
    repository: workspace.repository,
  });
});

const targetFields = <const Fields extends object>(target: FrozenIssueTarget, fields: Fields) => ({
  workspace: target.config.id,
  app: target.app,
  issueTracker: target.config.issueTracker,
  repository: target.repository ?? null,
  ...fields,
});

const currentIssueTarget = (admission: TriggerAdmission, frozen: Option.Option<FrozenIssueTarget>) => {
  if (Option.isNone(frozen))
    return Effect.succeed<WorkflowActionTarget>(WorkflowActionTarget.cases.NoWorkspace.make({}));
  const target = frozen.value;
  const ref = admission.event.key;
  if (!Predicate.isTagged(ref, "Issue") || ref.workspace !== target.config.id) {
    return decodeFailure("The action cannot target this item in the selected Workspaces");
  }
  return Effect.succeed<WorkflowActionTarget>(
    WorkflowActionTarget.cases.CurrentIssue.make(targetFields(target, { issue: ref.id })),
  );
};

const issueTarget = (context: TargetContext) =>
  frozenIssueTarget(context.entry, context.workspaces, targetWorkspaceOf(context));

const currentIssueTargetProducer: TargetProducer = (context) =>
  issueTarget(context).pipe(Effect.flatMap((target) => currentIssueTarget(context.admission, target)));

const newIssueTargetProducer: TargetProducer = (context) =>
  issueTarget(context).pipe(
    Effect.map(
      Option.match({
        onNone: (): WorkflowActionTarget => WorkflowActionTarget.cases.NoWorkspace.make({}),
        onSome: (target): WorkflowActionTarget =>
          WorkflowActionTarget.cases.NewIssue.make(targetFields(target, {})),
      }),
    ),
  );

const existingIssueTarget = Effect.fn("WorkflowActionPlan.existingIssueTarget")(function* (
  issueInput: string,
  frozen: Option.Option<FrozenIssueTarget>,
) {
  if (Option.isNone(frozen)) return WorkflowActionTarget.cases.NoWorkspace.make({});
  const target = frozen.value;
  const prefix = `${target.config.id}:`;
  const hasWorkspacePrefix = issueInput.includes(":");
  if (hasWorkspacePrefix && !issueInput.startsWith(prefix)) {
    return yield* decodeFailure("The issue input does not identify the selected Workspace");
  }
  const rawIssue = issueInput.startsWith(prefix) ? issueInput.slice(prefix.length) : issueInput;
  const issue = yield* Schema.decodeEffect(WorkItemId)(rawIssue).pipe(
    Effect.mapError(() =>
      WorkflowActionPlanDecodeError.make({
        reason: "invalid",
        message: `The issue input is invalid: ${issueInput}`,
      }),
    ),
  );
  return WorkflowActionTarget.cases.ExistingIssue.make(targetFields(target, { issue }));
});

const existingIssueTargetProducer: TargetProducer = (context) =>
  issueTarget(context).pipe(
    Effect.flatMap((target) =>
      existingIssueTarget(Predicate.isString(context.inputs.issue) ? context.inputs.issue : "", target),
    ),
  );

const issueParameter = (id: string, required: boolean) =>
  ({
    id,
    required,
    source: "live",
    values: [],
  }) satisfies WorkflowCatalogEntry["parameters"][number];

const issueActionRow = (
  system: IssueTrackerApp,
  id: string,
  name: string,
  agentInputs: ReadonlyArray<string>,
  parameters: WorkflowCatalogEntry["parameters"] = [],
) =>
  ({
    key: WorkflowCatalogKey.make(`${system}.${id}`),
    name,
    kind: "action",
    system,
    connection: system,
    requires: [],
    parameters,
    itemKind: null,
    actsOn: ["*"],
    requiresWorkspace: true,
    permissionProfile: "read-only",
    agentInputs,
    emits: [],
  }) satisfies Omit<WorkflowCatalogEntry, "workspaceSource">;

const targetIssue = (step: WorkflowActionPlanStep) => {
  const target = step.target;
  return WorkflowActionTarget.isAnyOf(["CurrentIssue", "ExistingIssue"])(target) ? target.issue : null;
};

const requireIssueTarget = (step: WorkflowActionPlanStep) =>
  Effect.fromNullishOr(targetIssue(step)).pipe(Effect.mapError(() => invalidTarget(step)));

const requireWorkspace = (context: ActionContext) =>
  Effect.fromNullishOr(context.workspace).pipe(Effect.mapError(() => invalidTarget(context.step)));

const createIssue = Effect.fn("WorkflowActionPlan.createIssue")(function* (context: ActionContext) {
  const workspace = yield* requireWorkspace(context);
  if (!Predicate.isTagged(context.step.target, "NewIssue")) return yield* invalidTarget(context.step);
  return yield* context.tracker.createIssue(workspace, {
    title: stringInput(context.step, "issue_title"),
    body: stringInput(context.step, "issue_body"),
    labels: parameterValues(context.step.parameters, "label"),
    origin: WorkflowActionOrigin.make({
      item: context.plan.item,
      workflow: context.plan.workflow,
      attempt: context.plan.attempt,
      writeKey: context.step.writeKey,
      lineage: context.plan.lineage,
    }),
  });
});

const commentIssue = Effect.fn("WorkflowActionPlan.commentIssue")(function* (context: ActionContext) {
  const workspace = yield* requireWorkspace(context);
  const issue = yield* requireIssueTarget(context.step);
  return yield* context.tracker
    .commentIssue(workspace, issue, stringInput(context.step, "comment"), context.step.writeKey)
    .pipe(Effect.as(null));
});

const addLabel = Effect.fn("WorkflowActionPlan.addLabel")(function* (context: ActionContext) {
  const workspace = yield* requireWorkspace(context);
  const issue = yield* requireIssueTarget(context.step);
  const labels = parameterValues(context.step.parameters, "label");
  if (labels.length === 0) return yield* invalidTarget(context.step);
  return yield* context.tracker.addLabels(workspace, issue, labels).pipe(Effect.as(null));
});

const removeLabel = Effect.fn("WorkflowActionPlan.removeLabel")(function* (context: ActionContext) {
  const workspace = yield* requireWorkspace(context);
  const issue = yield* requireIssueTarget(context.step);
  const label = parameterValues(context.step.parameters, "label").at(0);
  if (!label) return yield* invalidTarget(context.step);
  return yield* context.tracker.removeLabel(workspace, issue, label).pipe(Effect.as(null));
});

const closeIssue = Effect.fn("WorkflowActionPlan.closeIssue")(function* (context: ActionContext) {
  const workspace = yield* requireWorkspace(context);
  const issue = yield* requireIssueTarget(context.step);
  return yield* context.tracker.closeIssue(workspace, issue).pipe(Effect.as(null));
});

type IssueActionRow = ReturnType<typeof issueActionRow>;

const issueEntry = (
  row: IssueActionRow,
  target: TargetProducer,
  execute: ActionExecutor,
  workspaceSource: WorkflowWorkspaceSource,
  tools: ReadonlyArray<EngineToolName> = [],
): ActionEntry => ({
  row: { ...row, workspaceSource },
  target,
  execute,
  phase: "write",
  tools,
});

const currentIssueEntry = (
  row: IssueActionRow,
  execute: ActionExecutor,
  tools: ReadonlyArray<EngineToolName> = [],
) =>
  issueEntry(
    { ...row, actsOn: [`${row.system}.issue`] },
    currentIssueTargetProducer,
    execute,
    "item-else-agent",
    tools,
  );

const issueEntries = (system: IssueTrackerApp) => [
  issueEntry(
    issueActionRow(
      system,
      "create-issue",
      "Create an issue",
      ["issue_title", "issue_body"],
      [issueParameter("label", false)],
    ),
    newIssueTargetProducer,
    createIssue,
    "agent",
    ["issue-search"],
  ),
  issueEntry(
    issueActionRow(system, "comment-issue", "Comment on an existing issue", ["issue", "comment"]),
    existingIssueTargetProducer,
    commentIssue,
    "agent",
    ["issue-search"],
  ),
  currentIssueEntry(
    issueActionRow(system, "comment-this-item", "Comment on this item", ["comment"]),
    commentIssue,
    ["issue-search"],
  ),
  currentIssueEntry(
    issueActionRow(system, "add-label", "Add a label", [], [issueParameter("label", true)]),
    addLabel,
  ),
  currentIssueEntry(
    issueActionRow(system, "remove-label", "Remove a label", [], [issueParameter("label", true)]),
    removeLabel,
  ),
  currentIssueEntry(issueActionRow(system, "close-this-issue", "Close this issue", []), closeIssue),
];

export const issueActionEntries = issueTrackerApps.flatMap(issueEntries);

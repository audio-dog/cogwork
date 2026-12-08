import {
  keyOf,
  matchWorkflowTransitions,
  ParkReason as ParkReasonSchema,
  type RunId,
  refOfKey,
  WorkflowActionArtifact,
  WorkflowActionTarget,
  type WorkflowAgentInputValue,
  type WorkflowAttention,
  type WorkflowCatalog,
  type WorkflowNotification,
  type WorkflowNotificationId,
  type WorkflowPark,
  type WorkflowRecord,
  type WorkItemRef,
  WorkItemRef as WorkItemRefSchema,
} from "@cogwork/contracts";
import { useAtom } from "@effect/atom-react";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import { type ReactNode, useId } from "react";

import { Attention } from "../components/attention-board";
import type { AttentionLayout } from "../components/attention-board-provider";
import { relativeTime } from "./format";
import type { CatalogIcon } from "./workflow-catalog";
import type {
  Artifact,
  NotificationRecord,
  ParkedItem,
  ParkReason,
  PlanStep,
  StepState,
} from "./workflow-parks";

interface ApproveInput {
  readonly item: WorkItemRef;
  readonly attempt: RunId;
  readonly digest: string;
  readonly edits: Readonly<Record<string, string>>;
}

interface AttemptInput {
  readonly item: WorkItemRef;
  readonly attempt: RunId;
}

export interface AttentionClient {
  readonly approve: (input: ApproveInput) => Promise<string>;
  readonly reject: (input: AttemptInput & { readonly note?: string }) => Promise<void>;
  readonly handBack: (input: { readonly item: WorkItemRef; readonly note?: string }) => Promise<void>;
  readonly chooseAnswer: (
    input: AttemptInput & {
      readonly answers: Readonly<Record<string, string>>;
      readonly inputs: Readonly<Record<string, string>>;
    },
  ) => Promise<void>;
  readonly dismiss: (input: { readonly id: WorkflowNotificationId }) => Promise<void>;
}

export interface AttentionSnapshot {
  readonly attention: WorkflowAttention;
  readonly notifications: ReadonlyArray<WorkflowNotification>;
  readonly workflows: ReadonlyArray<WorkflowRecord>;
  readonly catalog: WorkflowCatalog;
}

const catalogIcons: ReadonlyArray<CatalogIcon> = [
  "schedule",
  "github",
  "linear",
  "slack",
  "granola",
  "webhook",
  "cogwork",
  "operation",
];

const catalogIcon = (system: string | null) =>
  catalogIcons.find((candidate) => candidate === system) ?? "cogwork";

const source = (app: CatalogIcon, label: string) => ({ app, label });

const sourceOf = (item: WorkItemRef, issueApp: CatalogIcon = "cogwork") =>
  WorkItemRefSchema.match(item, {
    Issue: ({ id }) => source(issueApp, id),
    PullRequest: ({ number }) => source("github", `PR #${number}`),
    GranolaNote: ({ noteId }) => source("granola", noteId),
    SlackMessage: ({ channel }) => source("slack", channel),
    SlackConversation: ({ channel }) => source("slack", channel),
    ScheduleInstant: ({ instantMillis }) => source("schedule", String(instantMillis)),
    FanOutChild: ({ position }) => source("cogwork", `Finding ${position + 1}`),
  });

const workflowRef = (
  id: WorkflowPark["workflow"],
  revision: number,
  workflows: ReadonlyArray<WorkflowRecord>,
) => {
  const record = workflows.find((workflow) => workflow.id === id);
  return {
    id,
    name: record?.publishedCopy?.name ?? record?.workingCopy.name ?? id,
    revision,
  };
};

const operationOf = (
  { workflow, operation }: { readonly workflow: WorkflowPark["workflow"]; readonly operation: string },
  workflows: ReadonlyArray<WorkflowRecord>,
) =>
  workflows.find(({ id }) => id === workflow)?.publishedCopy?.operations.find(({ id }) => id === operation);

const parentRunLabel = (park: WorkflowPark, workflows: ReadonlyArray<WorkflowRecord>) => {
  if (park.parentRun === null) return "Earlier Run";
  const { operation, startedAtMillis } = park.parentRun;
  const name = operationOf({ workflow: park.workflow, operation }, workflows)?.name ?? operation;
  return `${name} · started ${relativeTime(startedAtMillis)}`;
};

const parentHop = (park: WorkflowPark, workflows: ReadonlyArray<WorkflowRecord>, workflowName: string) => {
  if (park.lineage.parent === null) return [];
  const parentItem = refOfKey(park.lineage.parent);
  const hop = parentItem ? sourceOf(parentItem) : source("operation", parentRunLabel(park, workflows));
  return [{ ...hop, workflow: workflowName }];
};

const titleCase = (value: string) =>
  value
    .split(/[_-]/)
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");

const targetLabel = (target: WorkflowActionTarget) =>
  WorkflowActionTarget.match(target, {
    Cogwork: () => "Cogwork",
    NoWorkspace: () => "No Workspace",
    SlackChannel: ({ channel }) => channel,
    SlackMessage: ({ channel, ts }) => `${channel} · ${ts}`,
    CurrentIssue: ({ issue }) => issue,
    ExistingIssue: ({ issue }) => issue,
    NewIssue: ({ workspace }) => workspace,
    NewPullRequest: ({ issue }) => issue,
    CurrentPullRequest: ({ item }) => sourceOf(item).label,
    NamedPullRequest: ({ number }) => `PR #${number}`,
  });

const targetApp = (target: WorkflowActionTarget) =>
  WorkflowActionTarget.match(target, {
    Cogwork: (): CatalogIcon => "cogwork",
    NoWorkspace: () => null,
    SlackChannel: (): CatalogIcon => "slack",
    SlackMessage: (): CatalogIcon => "slack",
    CurrentIssue: ({ app }) => catalogIcon(app),
    ExistingIssue: ({ app }) => catalogIcon(app),
    NewIssue: ({ app }) => catalogIcon(app),
    NewPullRequest: ({ app }) => catalogIcon(app),
    CurrentPullRequest: ({ app }) => catalogIcon(app),
    NamedPullRequest: ({ app }) => catalogIcon(app),
  });

const agentInputText = (input: WorkflowAgentInputValue) =>
  Predicate.isString(input)
    ? input
    : input.map(({ path, line, body }) => `${path}:${line} — ${body}`).join("\n");

const agentInputIsMissing = (input: WorkflowAgentInputValue | undefined) =>
  input === undefined || (Predicate.isString(input) && input.trim().length === 0);

const stepStates = {
  pending: "planned",
  executing: "planned",
  completed: "done",
  failed: "failed",
} satisfies Record<"pending" | "executing" | "completed" | "failed", StepState>;

type WorkflowPlanStep = NonNullable<WorkflowPark["plan"]>["steps"][number];

const planStep = (park: WorkflowPark, catalog: WorkflowCatalog) => (step: WorkflowPlanStep) => {
  const entry = catalog.entries.find(({ key }) => key === step.entry);
  const failedReason = ParkReasonSchema.guards.WriteFailed(park.reason) ? park.reason.error : null;
  const issueArtifact = Schema.is(WorkflowActionArtifact)(step.artifact) ? step.artifact : null;
  return {
    id: `${step.position}:${step.entry}`,
    app: catalogIcon(entry?.system ?? null),
    action: entry?.name ?? titleCase(step.entry.slice(step.entry.indexOf(".") + 1)),
    target: targetLabel(step.target),
    parameters: step.parameters.map(({ value }) => value),
    inputs: Object.entries(step.inputs).map(([id, input]) => ({
      id,
      label: titleCase(id),
      text: agentInputText(input),
    })),
    state: stepStates[step.status],
    note: step.status === "failed" ? failedReason : (issueArtifact?.issue ?? null),
  } satisfies PlanStep;
};

const planSteps = (park: WorkflowPark, catalog: WorkflowCatalog) => {
  const hiddenEntries = new Set(["cogwork.wait-for-approval", "cogwork.hand-to-me"]);
  return (park.plan?.steps ?? [])
    .filter(({ entry }) => !hiddenEntries.has(entry))
    .map(planStep(park, catalog));
};

interface AnswerSet {
  readonly answers: Readonly<Record<string, string>>;
  readonly labels: string[];
}

const answerSets = (park: WorkflowPark, workflows: ReadonlyArray<WorkflowRecord>) => {
  const questions = operationOf(park, workflows)?.questions ?? [];
  return questions.reduce<ReadonlyArray<AnswerSet>>(
    (sets, question) =>
      sets.flatMap((set) =>
        question.choices.map((choice) => ({
          answers: { ...set.answers, [question.id]: choice.id },
          labels: [...set.labels, choice.name],
        })),
      ),
    [{ answers: {}, labels: [] }],
  );
};

const choicesFor = (
  park: WorkflowPark,
  workflows: ReadonlyArray<WorkflowRecord>,
  catalog: WorkflowCatalog,
) => {
  const operation = operationOf(park, workflows);
  if (!operation) return [];
  const choiceOf = ({ answers, labels }: AnswerSet) => {
    const entries = new Set(
      matchWorkflowTransitions(operation, answers).flatMap(({ actions }) =>
        actions.map(({ entry }) => entry),
      ),
    );
    const requiredInputs = catalog.entries
      .filter(({ key }) => entries.has(key))
      .flatMap(({ agentInputs }) => agentInputs);
    const inputs = [...new Set(requiredInputs)].flatMap((id) =>
      agentInputIsMissing(park.plan?.inputs[id])
        ? [{ id, label: operation.hints.find(({ field }) => field === id)?.text ?? titleCase(id) }]
        : [],
    );
    return {
      id: Object.values(answers).join(":"),
      label: labels.join(" · "),
      answers,
      inputs,
    };
  };
  return answerSets(park, workflows).map(choiceOf);
};

const reasonOf = (
  park: WorkflowPark,
  workflows: ReadonlyArray<WorkflowRecord>,
  catalog: WorkflowCatalog,
): ParkReason =>
  ParkReasonSchema.match(park.reason, {
    Stuck: ({ summary }) => ({ tag: "stuck", summary }) as const,
    Exhausted: ({ reason }) => ({ tag: "exhausted", failure: reason }) as const,
    HopCap: () => ({ tag: "hop-cap" }) as const,
    MissingOperation: () => ({ tag: "missing-operation" }) as const,
    PlanRejected: ({ reason }) => ({ tag: "plan-rejected", reason }) as const,
    WriteFailed: ({ step, error }) => ({ tag: "write-failed", step, error }) as const,
    DraftOutcomeUnknown: ({ step }) => ({ tag: "draft-outcome-unknown", step }) as const,
    NoWorkspaceRecognized: () => ({ tag: "no-workspace-recognized" }) as const,
    WorktreeBlocked: ({ path, unmergedPaths }) =>
      ({
        tag: "worktree-blocked",
        path: path ?? null,
        unmergedPaths: unmergedPaths ?? [],
      }) as const,
    AwaitingApproval: ({ digest, revision }) =>
      ({ tag: "awaiting-approval", digest, builtOn: revision }) as const,
    Cancelled: () => ({ tag: "cancelled" }) as const,
    StackedOnClosed: ({ pullRequest }) => ({ tag: "stacked-on-closed", pullRequest }) as const,
    HandedToYou: () =>
      ({
        tag: "handed-to-you",
        question:
          operationOf(park, workflows)
            ?.questions.map(({ text }) => text)
            .join(" · ") ?? "Choose an answer",
        choices: choicesFor(park, workflows, catalog),
      }) as const,
  });

const parkedItem = (
  park: WorkflowPark,
  workflows: ReadonlyArray<WorkflowRecord>,
  catalog: WorkflowCatalog,
) => {
  const issueApp = park.plan?.steps.map(({ target }) => targetApp(target)).find((app) => app !== null);
  const source = sourceOf(park.item, issueApp ?? "cogwork");
  const workflow = workflowRef(park.workflow, park.publishedRevision, workflows);
  return {
    id: keyOf(park.item),
    ref: park.item,
    attempt: park.attempt,
    title: source.label,
    source,
    workflow,
    operation: operationOf(park, workflows)?.name ?? park.operation,
    lineage: [{ ...source, workflow: null }, ...parentHop(park, workflows, workflow.name)],
    summary: park.summary,
    changedSinceParked: park.changedSinceParked,
    parkedAtMillis: park.parkedAtMillis,
    reason: reasonOf(park, workflows, catalog),
    plan: planSteps(park, catalog),
    commands: park.commands,
  } satisfies ParkedItem;
};

const artifactRecord = (artifact: WorkflowActionArtifact) => {
  const isLinearArtifact = artifact.url.includes("linear.app");
  return {
    app: isLinearArtifact ? "linear" : "github",
    label: artifact.issue,
    url: artifact.url,
  } satisfies Artifact;
};

const notificationRecord = (notification: WorkflowNotification, workflows: ReadonlyArray<WorkflowRecord>) => {
  const source = sourceOf(notification.item);
  const workflow = workflows.find(({ id }) => id === notification.workflow);
  return {
    id: notification.id,
    item: notification.item,
    title: source.label,
    source,
    workflow: workflowRef(notification.workflow, workflow?.publishedRevision ?? 0, workflows),
    operation:
      workflow?.publishedCopy?.operations.find(({ id }) => id === notification.operation)?.name ??
      notification.operation,
    summary: notification.summary,
    answers: Object.entries(notification.answers).map(([question, choice]) => ({ question, choice })),
    artifacts: notification.artifacts.map(artifactRecord),
    atMillis: notification.atMillis,
  } satisfies NotificationRecord;
};

const skippedGroupRecords =
  (workflows: ReadonlyArray<WorkflowRecord>) => (group: WorkflowAttention["skipped"][number]) => {
    const workflow = workflows.find(({ id }) => id === group.workflow);
    const ref = workflowRef(group.workflow, workflow?.publishedRevision ?? 0, workflows);
    return [
      ...group.steps.map((record, index) => ({
        id: `${group.workflow}:step:${index}`,
        workflow: ref,
        kind: "step" as const,
        app: "cogwork" as const,
        what: record.summary,
        reason: record.reason,
        atMillis: record.atMillis,
      })),
      ...group.events.map((record, index) => ({
        id: `${group.workflow}:event:${index}`,
        workflow: ref,
        kind: "event" as const,
        app: "cogwork" as const,
        what: record.summary,
        reason: record.reason,
        atMillis: record.atMillis,
      })),
    ];
  };

const skippedRecords = (attention: WorkflowAttention, workflows: ReadonlyArray<WorkflowRecord>) =>
  attention.skipped.flatMap(skippedGroupRecords(workflows));

const failureMessage = <E,>(error: E) => (error instanceof Error ? error.message : String(error));

const withNote = <Input extends object>(input: Input, note: string) =>
  note.trim() ? { ...input, note } : input;

const attentionFailureAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

export function AttentionClientProvider({
  snapshot,
  client,
  layout,
  focus,
  onFocusChange,
  onLayoutChange,
  onOpenItem,
  onRefresh,
  notificationFailure,
  onOpenNotificationSettings,
  children,
}: {
  readonly snapshot: AttentionSnapshot;
  readonly client: AttentionClient;
  readonly layout: AttentionLayout;
  readonly focus: string | null;
  readonly onFocusChange: (id: string | null) => void;
  readonly onLayoutChange: (layout: AttentionLayout) => void;
  readonly onOpenItem: (item: WorkItemRef) => void;
  readonly onRefresh: () => void;
  readonly notificationFailure: string | null;
  readonly onOpenNotificationSettings: () => void;
  readonly children: ReactNode;
}) {
  const [failure, setFailure] = useAtom(attentionFailureAtom(useId()));
  const execute = <A,>(request: () => Promise<A>) =>
    Effect.runPromise(
      Effect.tryPromise({ try: request, catch: failureMessage }).pipe(
        Effect.andThen(() =>
          Effect.try({
            try: () => {
              setFailure(null);
              onRefresh();
            },
            catch: failureMessage,
          }),
        ),
        Effect.match({
          onFailure: (message) => {
            setFailure(message);
            return false;
          },
          onSuccess: () => true,
        }),
      ),
    );
  const withCurrentAttempt = (item: ParkedItem, send: (attempt: RunId) => Promise<boolean>) => {
    if (item.attempt) return send(item.attempt);
    setFailure("This parked item has no current attempt");
    return Promise.resolve(false);
  };
  const parked = snapshot.attention.parks.map((park) =>
    parkedItem(park, snapshot.workflows, snapshot.catalog),
  );
  const notifications = snapshot.notifications.map((notification) =>
    notificationRecord(notification, snapshot.workflows),
  );
  return (
    <Attention.Provider
      state={{
        parked,
        notifications,
        skipped: skippedRecords(snapshot.attention, snapshot.workflows),
        layout,
        focus,
        failure,
        notificationFailure,
      }}
      actions={{
        approve: ({ item, digest, edits }) =>
          withCurrentAttempt(item, (attempt) =>
            execute(() => client.approve({ item: item.ref, attempt, digest, edits })),
          ),
        reject: ({ item, note }) =>
          withCurrentAttempt(item, (attempt) =>
            execute(() => client.reject(withNote({ item: item.ref, attempt }, note))),
          ),
        handBack: ({ item, note }) => execute(() => client.handBack(withNote({ item: item.ref }, note))),
        chooseAnswer: ({ item, choice, inputs }) =>
          withCurrentAttempt(item, (attempt) =>
            execute(() => client.chooseAnswer({ item: item.ref, attempt, answers: choice.answers, inputs })),
          ),
        dismiss: (notification) => execute(() => client.dismiss({ id: notification.id })),
        openItem: onOpenItem,
        setFocus: onFocusChange,
        setLayout: onLayoutChange,
        openNotificationSettings: onOpenNotificationSettings,
      }}
      meta={{}}
    >
      {children}
    </Attention.Provider>
  );
}

import {
  IssueTrackerType,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
  WorkItemId,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { ListedTrackerItem, TrackerComment, TrackerTriggerRead } from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace, WorkspaceIssueTrackerBinding } from "../projector";
import { emptyService } from "../source-control";
import type { WorkflowArtifactStoreService } from "../workflow-artifact-store";
import { trackerTriggerSourceOf } from "./tracker-trigger-source";
import { conditionEventsOf } from "./trigger-observation-condition-state";
import {
  type ConditionState,
  isConditionState,
  type TriggerEvent,
  type TriggerSubscription,
} from "./trigger-source";

export const isTriggerEvent = (report: ConditionState | TriggerEvent): report is TriggerEvent =>
  !isConditionState(report);

export const triggerEventsOf = (reports: Iterable<ConditionState | TriggerEvent>) =>
  [...reports].flatMap((report) => (isConditionState(report) ? conditionEventsOf(report) : [report]));

export const workspaceId = WorkspaceId.make("github-workspace");
const linearWorkspaceId = WorkspaceId.make("linear-workspace");
export const registered = (
  id: WorkspaceId,
  issueTracker: WorkspaceConfig["issueTracker"],
): RegisteredWorkspace => ({
  source: "test",
  contributions: [],
  config: WorkspaceConfig.make({
    id,
    displayName: id,
    checkoutPath: `/repos/${id}`,
    issueTracker,
    linearHistory: false,
  }),
});
const githubWorkspace = registered(workspaceId, {
  type: IssueTrackerType.make("github"),
  connectionId: "unbound",
});
const linearWorkspace = registered(linearWorkspaceId, {
  type: IssueTrackerType.make("linear"),
  connectionId: "unbound",
  teams: ["AUD"],
});
export const registryState = { workspaces: [linearWorkspace, githubWorkspace], failures: [] };
export const workflow = WorkflowId.make("coding");
export const issueHasLabelKey = WorkflowCatalogKey.make("github.issue-has-label");
export const newCommentKey = WorkflowCatalogKey.make("github.new-comment-from-person");
export const linearNewCommentKey = WorkflowCatalogKey.make("linear.new-comment-from-person");
export const issueNotBlockedKey = WorkflowCatalogKey.make("github.issue-not-blocked");
export const firstIssueId = WorkItemId.make("#1");
export const unchangedIssueId = WorkItemId.make("#3");
export const commentedTrigger = WorkflowNodeId.make("commented");
export const label = [{ id: "label", value: "needs-triage" }];

export const subscription = (entry: WorkflowCatalogKey, trigger: string): TriggerSubscription => ({
  workflow,
  trigger: WorkflowNodeId.make(trigger),
  operation: WorkflowNodeId.make("follow-up"),
  entry,
  parameters: label,
  filters: [],
  workspaces: [workspaceId, linearWorkspaceId],
  catchUp: { since: 1_000 },
});

export const item = (number: number, overrides: Partial<ListedTrackerItem> = {}): ListedTrackerItem => ({
  id: WorkItemId.make(`#${number}`),
  title: `Issue ${number}`,
  url: `https://github.com/acme/example/issues/${number}`,
  assignees: [],
  openBlockers: 0,
  priority: "high",
  open: true,
  labels: ["needs-triage"],
  createdAtMillis: number,
  ...overrides,
});

export const comment = (id: string, createdAtMillis: number, authoredByPerson: boolean): TrackerComment => ({
  id,
  author: authoredByPerson ? "maintainer" : "outside-user",
  authorAssociation: authoredByPerson ? "MEMBER" : "NONE",
  authoredByPerson,
  body: id,
  createdAtMillis,
});

const comments = [comment("1", 900, true), comment("2", 2_000, true), comment("5", 1_600, false)];

export const repository = "acme/example";
export const repositoryRead = (items: ReadonlyArray<ListedTrackerItem>): TrackerTriggerRead => ({
  targets: [{ target: repository, items }],
  failures: [],
});

export const tracker = (options: {
  readonly changed?: ReadonlyArray<ListedTrackerItem>;
  readonly labelled?: ReadonlyArray<ListedTrackerItem>;
  readonly read?: (workspace: WorkspaceIssueTrackerBinding, sinceMillis: number) => void;
}) => ({
  openItemsChangedSince: (
    workspace: WorkspaceIssueTrackerBinding,
    sinceMillisFor: (target: string) => number,
  ) => {
    options.read?.(workspace, sinceMillisFor(repository));
    return Effect.succeed(repositoryRead(options.changed ?? []));
  },
  openItemsWithLabel: (_workspace: WorkspaceIssueTrackerBinding, label: string) =>
    Effect.succeed(repositoryRead((options.labelled ?? []).filter(({ labels }) => labels.includes(label)))),
  readItem: () => Effect.succeed(null),
  readTriggerProse: () => Effect.succeed({ body: "Body", comments }),
  labelAppliedAt: (_workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) =>
    Effect.succeed(id === firstIssueId ? 1_500 : Number(id.slice(1))),
  openBlockerIds: () => Effect.succeed([]),
  labelTimesAndBlockers: () => Effect.succeed(new Map()),
  listLabels: () => Effect.succeed([]),
});

export const sourceOf = (
  system: Parameters<typeof trackerTriggerSourceOf>[0],
  reads: Parameters<typeof trackerTriggerSourceOf>[1],
  artifacts: WorkflowArtifactStoreService | null = null,
) =>
  trackerTriggerSourceOf(
    system,
    reads,
    emptyService.openPullRequests,
    Effect.succeed({ ...registryState }),
    artifacts,
  );

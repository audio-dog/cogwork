import {
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
  WorkItemId,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type { ListedTrackerItem, TrackerComment, TrackerTriggerRead } from "./issue-tracker";
import type { RegisteredWorkspace, WorkspaceIssueTrackerBinding } from "./projector";
import type { TriggerSubscription } from "./trigger-source";

export const workspaceId = Schema.decodeSync(WorkspaceId)("github-workspace");
const linearWorkspaceId = Schema.decodeSync(WorkspaceId)("linear-workspace");
const registered = (
  id: WorkspaceId,
  issueTracker: (typeof WorkspaceConfig.Encoded)["issueTracker"],
): RegisteredWorkspace => ({
  source: "test",
  contributions: [],
  config: Schema.decodeSync(WorkspaceConfig)({
    id,
    displayName: id,
    checkoutPath: `/repos/${id}`,
    issueTracker,
  }),
});
const githubWorkspace = registered(workspaceId, { type: "github" });
const linearWorkspace = registered(linearWorkspaceId, { type: "linear", teams: ["AUD"] });
export const registryState = { workspaces: [linearWorkspace, githubWorkspace], failures: [] };
export const workflow = Schema.decodeSync(WorkflowId)("coding");
export const issueHasLabelKey = Schema.decodeSync(WorkflowCatalogKey)("github.issue-has-label");
export const newCommentKey = Schema.decodeSync(WorkflowCatalogKey)("github.new-comment-from-person");
export const linearNewCommentKey = Schema.decodeSync(WorkflowCatalogKey)("linear.new-comment-from-person");
export const issueNotBlockedKey = Schema.decodeSync(WorkflowCatalogKey)("github.issue-not-blocked");
export const firstIssueId = Schema.decodeSync(WorkItemId)("#1");
export const unchangedIssueId = Schema.decodeSync(WorkItemId)("#3");
export const commentedTrigger = Schema.decodeSync(WorkflowNodeId)("commented");
export const label = [{ id: "label", value: "needs-triage" }];

export const subscription = (entry: WorkflowCatalogKey, trigger: string): TriggerSubscription => ({
  workflow,
  trigger: Schema.decodeSync(WorkflowNodeId)(trigger),
  operation: Schema.decodeSync(WorkflowNodeId)("follow-up"),
  entry,
  parameters: label,
  filters: [],
  workspaces: [workspaceId, linearWorkspaceId],
  catchUp: { since: 1_000 },
});

export const item = (number: number, overrides: Partial<ListedTrackerItem> = {}): ListedTrackerItem => ({
  id: Schema.decodeSync(WorkItemId)(`#${number}`),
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
    Effect.succeed(id === firstIssueId ? 1_500 : null),
  openBlockerIds: () => Effect.succeed([]),
  listLabels: () => Effect.succeed([]),
});

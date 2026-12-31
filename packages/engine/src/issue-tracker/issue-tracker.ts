import {
  IssueTrackerError,
  linearTeams,
  type Priority,
  RunPlanWorkContextComment,
  RunPlanWorkContextProse,
  type WorkflowActionArtifact,
  type WorkflowActionOrigin,
  type WorkItemId,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import type { WorkspaceIssueTrackerBinding } from "../projector";
import type { RequestCaller } from "../request-budget";
import type { ReadFreshness } from "../shared-read";

export { IssueTrackerError };

export const defaultTrackerCooldown = Duration.minutes(1);

export interface TrackerItem {
  readonly id: WorkItemId;
  readonly title: string;
  readonly url: string;
  readonly assignees: ReadonlyArray<string>;
  readonly openBlockers: number;
  readonly openBlockerIds?: ReadonlyArray<string> | undefined;
  readonly priority: Priority;
  readonly states?: ReadonlyArray<string>;
  readonly lastTouchedAtMillis?: number;
}

export interface ListedTrackerItem extends TrackerItem {
  readonly open: boolean;
  readonly labels: ReadonlyArray<string>;
  readonly createdAtMillis: number;
  /**
   * The change time: it moves on every new comment, body edit, and label change of the item, so the
   * Tracker Trigger source reuses its last reads of the item while this value does not move. An adapter sets it
   * only when the provider proves that contract; without it, the source reads the item every poll.
   * GitHub: `updated_at`. Linear: the later of `updatedAt` and the newest comment's `createdAt`,
   * because a new comment does not reliably move `updatedAt`; set only by the list reads that ask
   * for the newest comment.
   */
  readonly changedAtMillis?: number;
}

export interface TrackerTargetRead {
  readonly target: string;
  readonly items: ReadonlyArray<ListedTrackerItem>;
}

export interface TrackerTargetFailure {
  readonly target: string;
  readonly error: IssueTrackerError;
}

export interface TrackerTriggerRead {
  readonly targets: ReadonlyArray<TrackerTargetRead>;
  readonly failures: ReadonlyArray<TrackerTargetFailure>;
}

export const emptyTriggerRead: TrackerTriggerRead = { targets: [], failures: [] };

export interface TrackerComment {
  readonly id: string;
  readonly author: string | null;
  readonly authorAssociation: string;
  readonly authoredByPerson: boolean;
  readonly body: string;
  readonly createdAtMillis: number;
}

export interface TrackerProse {
  readonly body: string;
  readonly comments: ReadonlyArray<TrackerComment>;
}

type ProviderComment = Pick<TrackerComment, "author" | "authorAssociation" | "body" | "createdAtMillis">;

const providerChecks = { disableChecks: true } as const;

// Provider prose is checked where its Trigger event decodes, and that decode skips only the failing
// event. A check here fails every reader of the prose, such as a whole Trigger source poll.
export const providerWorkContext = (body: string, comments: ReadonlyArray<ProviderComment>) =>
  RunPlanWorkContextProse.make(
    {
      body,
      comments: comments.map((comment) =>
        RunPlanWorkContextComment.make(
          {
            author: comment.author,
            authorAssociation: comment.authorAssociation,
            body: comment.body,
            createdAtMillis: comment.createdAtMillis,
          },
          providerChecks,
        ),
      ),
    },
    providerChecks,
  );

// The time at which a label was added. `not-permitted` says that the person who added it cannot start a
// Run, or that the tracker does not name that person.
export type LabelApplication = number | "not-permitted";

// A label that is absent from `labelAppliedAt` was never applied. An item that is absent from the read
// of many items was not read: an adapter leaves out each item that it cannot read whole.
export interface LabelTimesAndBlockers {
  readonly labelAppliedAt: ReadonlyMap<string, LabelApplication>;
  readonly openBlockerIds: ReadonlyArray<string>;
}

export interface CreateIssueInput {
  readonly title: string;
  readonly body: string;
  readonly labels: ReadonlyArray<string>;
  readonly origin: WorkflowActionOrigin;
}

export interface IssueTrackerActionService {
  readonly createIssue: (
    workspace: WorkspaceIssueTrackerBinding,
    input: CreateIssueInput,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly commentIssue: (
    workspace: WorkspaceIssueTrackerBinding,
    itemId: WorkItemId,
    body: string,
    writeKey: string,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
  readonly addLabels: (
    workspace: WorkspaceIssueTrackerBinding,
    itemId: WorkItemId,
    labels: ReadonlyArray<string>,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
  readonly removeLabel: (
    workspace: WorkspaceIssueTrackerBinding,
    itemId: WorkItemId,
    label: string,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
  readonly closeIssue: (
    workspace: WorkspaceIssueTrackerBinding,
    itemId: WorkItemId,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
  readonly deleteParkNotices: (
    workspace: WorkspaceIssueTrackerBinding,
    itemId: WorkItemId,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
}

export const parkNoticeKeyPrefix = "park:";

export const isParkNoticeMarker = ({ name, pairs }: { readonly name: string; readonly pairs: string }) =>
  name === "write" && pairs.startsWith(`key=${encodeURIComponent(parkNoticeKeyPrefix)}`);

/** Label and close writes carry no marker, so a repeated step reads the state instead. */
export const convergeTrackerState = Effect.fn("IssueTracker.convergeState")(function* (
  change: string,
  applied: Effect.Effect<boolean, IssueTrackerError, RequestCaller>,
  write: Effect.Effect<unknown, IssueTrackerError, RequestCaller>,
) {
  if (yield* applied) return;
  yield* write;
  if (yield* applied) return;
  return yield* new IssueTrackerError({
    reason: "unavailable",
    message: `${change} was not confirmed by read-back`,
  });
});

const unavailableAction = (): Effect.Effect<never, IssueTrackerError, RequestCaller> =>
  Effect.fail(
    new IssueTrackerError({
      reason: "unavailable",
      message: "the issue tracker does not support Workflow actions",
    }),
  );

export const unsupportedWorkflowActions: IssueTrackerActionService = {
  createIssue: unavailableAction,
  commentIssue: unavailableAction,
  addLabels: unavailableAction,
  removeLabel: unavailableAction,
  closeIssue: unavailableAction,
  deleteParkNotices: unavailableAction,
};

const noAdapter = (workspace: WorkspaceIssueTrackerBinding) =>
  new IssueTrackerError({
    reason: "unavailable",
    message: `no work source adapter configured for ${workspace.config.id}`,
  });

const hasRemoteSource = (workspace: WorkspaceIssueTrackerBinding) => {
  const source = workspace.config.issueTracker;
  return source.type === "linear" ? linearTeams(source).length > 0 : true;
};

const emptyRead = <A>(value: A) =>
  Effect.fn("IssueTracker.emptyRead")(function* (
    workspace: WorkspaceIssueTrackerBinding,
  ): Effect.fn.Return<A, IssueTrackerError, RequestCaller> {
    if (hasRemoteSource(workspace)) return yield* noAdapter(workspace);
    return value;
  });

const emptyProse = RunPlanWorkContextProse.make({ body: "", comments: [] });
const emptyTriggerProse: TrackerProse = { body: "", comments: [] };

export const makeEmpty = Effect.succeed({
  observe: (workspace: WorkspaceIssueTrackerBinding, _freshness?: ReadFreshness) =>
    emptyRead<ReadonlyArray<TrackerItem>>([])(workspace),
  openItemsChangedSince: (
    workspace: WorkspaceIssueTrackerBinding,
    _sinceMillisFor: (target: string) => number,
  ) => emptyRead(emptyTriggerRead)(workspace),
  openItemsWithLabel: (workspace: WorkspaceIssueTrackerBinding, _label: string) =>
    emptyRead(emptyTriggerRead)(workspace),
  readItem: (workspace: WorkspaceIssueTrackerBinding, _itemId: WorkItemId) =>
    emptyRead<ListedTrackerItem | null>(null)(workspace),
  readProse: (workspace: WorkspaceIssueTrackerBinding, _itemId: WorkItemId) =>
    emptyRead(emptyProse)(workspace),
  readTriggerProse: (workspace: WorkspaceIssueTrackerBinding, _itemId: WorkItemId) =>
    emptyRead(emptyTriggerProse)(workspace),
  labelAppliedAt: (workspace: WorkspaceIssueTrackerBinding, _itemId: WorkItemId, _label: string) =>
    emptyRead<LabelApplication | null>(null)(workspace),
  openBlockerIds: (workspace: WorkspaceIssueTrackerBinding, _itemId: WorkItemId) =>
    emptyRead<ReadonlyArray<string>>([])(workspace),
  labelTimesAndBlockers: (
    _workspace: WorkspaceIssueTrackerBinding,
    _itemIds: ReadonlyArray<WorkItemId>,
    _labels: ReadonlyArray<string>,
  ): Effect.Effect<ReadonlyMap<WorkItemId, LabelTimesAndBlockers>, never, RequestCaller> =>
    Effect.succeed(new Map()),
  listLabels: emptyRead<ReadonlyArray<string>>([]),
  assignees: (workspace: WorkspaceIssueTrackerBinding, _itemId: WorkItemId) =>
    emptyRead<ReadonlyArray<string>>([])(workspace),
  ...unsupportedWorkflowActions,
});

export type IssueTrackerService = Effect.Success<typeof makeEmpty>;

export class IssueTracker extends Context.Service<IssueTracker, IssueTrackerService>()(
  "@cogwork/engine/issue-tracker/issue-tracker/IssueTracker",
) {}

export const emptyLayer = Layer.effect(IssueTracker, makeEmpty);

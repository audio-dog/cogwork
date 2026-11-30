import {
  type ConnectionBindingId,
  defaultPriority,
  type GitHubPrioritySource,
  type Priority,
  resolvePriority,
  WorkflowActionArtifact,
  type WorkflowActionOrigin,
  WorkItemId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  type CreateIssueInput,
  convergeTrackerState,
  emptyTriggerRead,
  IssueTrackerError,
  type ListedTrackerItem,
  isParkNoticeMarker,
  type TrackerComment,
  type TrackerTriggerRead,
} from "../issue-tracker";
import type { WorkspaceIssueTrackerBinding } from "../projector";
import {
  type GitHubClientService,
  type GitHubRepoRef,
  type RawIssue,
  type RawIssueComment,
  repoRefFromRepository,
} from "./client";
import { hasCogworkMarker, wireCodec } from "./markers";
import { type BotAllowlist, sourceControlTargetFor } from "./source-control-target";

export interface GitHubTarget extends GitHubRepoRef {
  readonly priority: GitHubPrioritySource | null;
}

export const repoTargetFor = (workspace: WorkspaceIssueTrackerBinding, connection: ConnectionBindingId) => {
  if (!workspace.repository) return null;
  const repo = repoRefFromRepository(workspace.repository);
  if (!repo) return null;
  const target: GitHubRepoRef = connection === "unbound" ? repo : { ...repo, connectionId: connection };
  return target;
};

export const targetFor = (workspace: WorkspaceIssueTrackerBinding) => {
  const source = workspace.config.issueTracker;
  if (source.type !== "github") return null;
  const repo = repoTargetFor(workspace, source.connectionId);
  if (!repo) return null;
  return {
    ...repo,
    priority: source.priority ?? null,
  } satisfies GitHubTarget;
};

const decodeItemId = Schema.decodeUnknownEffect(WorkItemId);
const personAssociations = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

const authoredByPerson = (comment: RawIssueComment, botAllowlist: BotAllowlist) =>
  comment.authorLogin !== null &&
  comment.authorType !== "Bot" &&
  !botAllowlist.has(comment.authorLogin) &&
  personAssociations.has(comment.authorAssociation) &&
  !hasCogworkMarker(comment.body);
const itemId = (issueNumber: number) => decodeItemId(`#${issueNumber}`).pipe(Effect.orDie);

const issueNumberOf = Effect.fn("github.issueNumberOf")(function* (id: string) {
  const parsed = Number.parseInt(id.replace(/^#/, ""), 10);
  if (Number.isNaN(parsed)) {
    return yield* new IssueTrackerError({
      reason: "unavailable",
      message: `unrecognized work item id ${id}`,
    });
  }
  return parsed;
});

const notGitHub = (workspace: WorkspaceIssueTrackerBinding) =>
  new IssueTrackerError({
    reason: "unavailable",
    message: `workspace ${workspace.config.id} does not use GitHub Issues`,
  });

const writeMarker = (writeKey: string) =>
  wireCodec.encode({ name: "write", pairs: `key=${encodeURIComponent(writeKey)}` });

const carriesWriteKey = (body: string, writeKey: string) =>
  wireCodec
    .scan(body)
    .some(({ name, pairs }) => name === "write" && pairs === `key=${encodeURIComponent(writeKey)}`);

const markedBody = (body: string, writeKey: string) => [body.trim(), writeMarker(writeKey)].join("\n\n");

const writeNotConfirmed = (writeKey: string) =>
  new IssueTrackerError({
    reason: "unavailable",
    message: `GitHub write ${writeKey} was not confirmed by read-back`,
  });

const ambiguousWriteNotConfirmed = (writeKey: string) =>
  new IssueTrackerError({
    reason: "unavailable",
    retryable: false,
    writeMayHaveCommitted: true,
    message: `GitHub write ${writeKey} may have committed but was not confirmed by read-back`,
  });

const issuePriorities = Effect.fn("github.issuePriorities")(function* (
  client: GitHubClientService,
  target: GitHubTarget,
  issues: ReadonlyArray<RawIssue>,
) {
  const fallback = new Map<number, Priority>();
  const source = target.priority;
  if (!source) return fallback;
  return yield* client.listPriorityFields(target).pipe(
    Effect.filterOrFail(
      (fields) => fields.some((field) => field.id === source.field),
      () =>
        new IssueTrackerError({
          reason: "unavailable",
          message: `GitHub issue field ${source.field} is not an available single-select field`,
        }),
    ),
    Effect.flatMap(() =>
      client.listIssueFieldValues(
        target,
        issues.map((issue) => issue.nodeId),
      ),
    ),
    Effect.map(
      (valuesByIssue) =>
        new Map(
          issues.map((issue): readonly [number, Priority] => [
            issue.number,
            resolvePriority(valuesByIssue.get(issue.number)?.get(source.field)),
          ]),
        ),
    ),
    Effect.catchTag("IssueTrackerError", (error) =>
      Effect.logWarning("priority issue field read failed; defaulting every item to medium", {
        owner: target.owner,
        name: target.name,
        field: source.field,
        message: error.message,
      }).pipe(Effect.map(() => fallback)),
    ),
  );
});

type BlockerIdsRead = (
  target: GitHubTarget,
  issue: RawIssue,
) => Effect.Effect<ReadonlyArray<string> | undefined>;

const unreadBlockerIds: BlockerIdsRead = () => Effect.succeed(undefined);

const openBlockerIdsOf =
  (client: GitHubClientService): BlockerIdsRead =>
  (target, issue) => {
    if (issue.openBlockers === 0) return Effect.succeed([]);
    return client.listOpenBlockerNumbers(target, issue.number).pipe(
      Effect.map((numbers) => numbers.map((number) => `#${number}`)),
      Effect.catchTag("IssueTrackerError", (error) =>
        Effect.logWarning("open blocker read failed; the blockers stay unnamed", {
          owner: target.owner,
          name: target.name,
          issue: issue.number,
          message: error.message,
        }).pipe(Effect.map(() => undefined)),
      ),
    );
  };

export const makeIssueReads = (client: GitHubClientService) => {
  const issueRef = Effect.fn("github.issueRef")(function* (
    workspace: WorkspaceIssueTrackerBinding,
    id: WorkItemId,
  ) {
    const target = targetFor(workspace);
    if (!target) return yield* notGitHub(workspace);
    return { target, number: yield* issueNumberOf(id) };
  });
  const listedItems = Effect.fn("github.listedItems")(function* (
    target: GitHubTarget,
    issues: ReadonlyArray<RawIssue>,
    blockerIdsOf: BlockerIdsRead,
  ) {
    const priorities = yield* issuePriorities(client, target, issues);
    return yield* Effect.forEach(issues, (issue) =>
      Effect.map(
        Effect.all([itemId(issue.number), blockerIdsOf(target, issue)]),
        ([id, openBlockerIds]): ListedTrackerItem => ({
          id,
          title: issue.title,
          url: issue.url,
          assignees: issue.assignees,
          openBlockers: issue.openBlockers,
          openBlockerIds,
          priority: priorities.get(issue.number) ?? defaultPriority,
          states: issue.labels,
          open: issue.state === "open",
          labels: issue.labels,
          createdAtMillis: issue.createdAtMillis,
          lastTouchedAtMillis: issue.updatedAtMillis ?? issue.createdAtMillis,
        }),
      ),
    );
  });
  const listItems = Effect.fn("github.listItems")(function* (
    workspace: WorkspaceIssueTrackerBinding,
    query: { readonly since?: number; readonly label?: string },
    blockerIdsOf: BlockerIdsRead,
  ) {
    const target = targetFor(workspace);
    if (!target) return [];
    const issues = yield* client.listIssues(target, { state: "open", ...query });
    return yield* listedItems(
      target,
      issues.filter((issue) => !issue.isPullRequest),
      blockerIdsOf,
    );
  });
  const readOpenBlockerIds = openBlockerIdsOf(client);
  const triggerRead = Effect.fn("github.triggerRead")(function* (
    workspace: WorkspaceIssueTrackerBinding,
    query: (repository: string) => { readonly since?: number; readonly label?: string },
  ) {
    const repository = workspace.repository;
    if (!repository) return emptyTriggerRead;
    const items = yield* listItems(workspace, query(repository), readOpenBlockerIds);
    return { targets: [{ target: repository, items }], failures: [] } satisfies TrackerTriggerRead;
  });
  return {
    observe: (workspace: WorkspaceIssueTrackerBinding) => listItems(workspace, {}, unreadBlockerIds),
    // GitHub answers `since=1970-01-01T00:00:00.000Z` with an empty issue list.
    openItemsChangedSince: (
      workspace: WorkspaceIssueTrackerBinding,
      sinceMillisFor: (target: string) => number,
    ) =>
      triggerRead(workspace, (repository) => {
        const since = sinceMillisFor(repository);
        return since > 0 ? { since } : {};
      }),
    openItemsWithLabel: (workspace: WorkspaceIssueTrackerBinding, label: string) =>
      triggerRead(workspace, () => ({ label })),
    readItem: Effect.fn("github.readItem")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
    ) {
      const { target, number } = yield* issueRef(workspace, id);
      const [item] = yield* listedItems(target, [yield* client.readIssue(target, number)], unreadBlockerIds);
      return item ?? null;
    }),
    readProse: Effect.fn("github.readProse")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
    ) {
      const { target, number } = yield* issueRef(workspace, id);
      const [issue, comments] = yield* Effect.all([
        client.readIssue(target, number),
        client.listAllComments(target, number),
      ]);
      return {
        body: issue.body,
        comments: comments.map((comment) => ({
          author: comment.authorLogin,
          authorAssociation: comment.authorAssociation,
          body: comment.body,
          createdAtMillis: comment.createdAtMillis,
        })),
      };
    }),
    readTriggerProse: Effect.fn("github.readTriggerProse")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
    ) {
      const { target, number } = yield* issueRef(workspace, id);
      const [issue, comments] = yield* Effect.all([
        client.readIssue(target, number),
        client.listTriggerComments(target, number),
      ]);
      const botAllowlist = sourceControlTargetFor(workspace)?.botAllowlist ?? new Map();
      return {
        body: issue.body,
        comments: comments.map((comment): TrackerComment => ({
          id: String(comment.id),
          author: comment.authorLogin,
          authorAssociation: comment.authorAssociation,
          authoredByPerson: authoredByPerson(comment, botAllowlist),
          body: comment.body,
          createdAtMillis: comment.createdAtMillis,
        })),
      };
    }),
    labelAppliedAt: Effect.fn("github.labelAppliedAt")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
      label: string,
    ) {
      const { target, number } = yield* issueRef(workspace, id);
      const history = yield* client.listIssueEvents(target, number);
      const applied = history.findLast((event) => event.event === "labeled" && event.labelName === label);
      return applied?.createdAtMillis ?? null;
    }),
    listLabels: Effect.fn("github.listLabels")(function* (workspace: WorkspaceIssueTrackerBinding) {
      const target = targetFor(workspace);
      if (!target) return [];
      return yield* client.listLabels(target);
    }),
    assignees: Effect.fn("github.assignees")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
    ) {
      const { target, number } = yield* issueRef(workspace, id);
      const issue = yield* client.readIssue(target, number);
      return issue.assignees;
    }),
  };
};

export const makeIssueActions = (client: GitHubClientService) => {
  const target = Effect.fn("github.workflowActionTarget")(function* (
    workspace: WorkspaceIssueTrackerBinding,
  ) {
    const resolved = targetFor(workspace);
    if (!resolved) return yield* notGitHub(workspace);
    return resolved;
  });
  const artifact = Effect.fn("github.workflowActionArtifact")(function* (
    workspace: WorkspaceIssueTrackerBinding,
    issue: RawIssue,
    origin: WorkflowActionOrigin,
  ) {
    return WorkflowActionArtifact.make({
      kind: "IssueCreated",
      workspace: workspace.config.id,
      issue: yield* itemId(issue.number),
      url: issue.url,
      origin,
    });
  });
  const commentsCarry = (repo: GitHubTarget, number: number, writeKey: string) =>
    client
      .listAllComments(repo, number)
      .pipe(Effect.map((comments) => comments.some(({ body }) => carriesWriteKey(body, writeKey))));
  const confirmComment = Effect.fn("github.confirmWorkflowComment")(function* (
    repo: GitHubTarget,
    number: number,
    writeKey: string,
  ) {
    if (yield* commentsCarry(repo, number, writeKey)) return;
    return yield* writeNotConfirmed(writeKey);
  });
  const repairCreatedIssueLabels = Effect.fn("github.repairWorkflowCreatedIssueLabels")(function* (
    repo: GitHubTarget,
    issue: RawIssue,
    labels: ReadonlyArray<string>,
  ) {
    const applied = new Set(issue.labels);
    yield* Effect.forEach(
      labels.filter((label) => !applied.has(label)),
      (label) => client.addLabel(repo, issue.number, label),
      { discard: true },
    );
    return issue;
  });
  const recoverCreatedIssue = Effect.fn("github.recoverWorkflowCreatedIssue")(function* (
    repo: GitHubTarget,
    writeKey: string,
    labels: ReadonlyArray<string>,
    error: IssueTrackerError,
  ) {
    if (!error.writeMayHaveCommitted) return yield* error;
    const recovered = yield* client
      .findIssueWithMarker(repo, writeMarker(writeKey))
      .pipe(Effect.catchTag("IssueTrackerError", () => Effect.fail(ambiguousWriteNotConfirmed(writeKey))));
    if (recovered) return yield* repairCreatedIssueLabels(repo, recovered, labels);
    return yield* ambiguousWriteNotConfirmed(writeKey);
  });
  const confirmCreatedIssue = Effect.fn("github.confirmWorkflowCreatedIssue")(function* (
    repo: GitHubTarget,
    issue: RawIssue,
    writeKey: string,
  ) {
    if (carriesWriteKey(issue.body, writeKey)) return issue;
    const confirmed = yield* client.readIssue(repo, issue.number);
    if (carriesWriteKey(confirmed.body, writeKey)) return confirmed;
    return yield* ambiguousWriteNotConfirmed(writeKey);
  });
  return {
    createIssue: Effect.fn("github.workflowCreateIssue")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      input: CreateIssueInput,
    ) {
      const repo = yield* target(workspace);
      const existing = yield* client.findIssueWithMarker(repo, writeMarker(input.origin.writeKey));
      if (existing) {
        const repaired = yield* repairCreatedIssueLabels(repo, existing, input.labels);
        return yield* artifact(workspace, repaired, input.origin);
      }
      const created = yield* client
        .createIssue(repo, {
          title: input.title,
          body: markedBody(input.body, input.origin.writeKey),
          labels: input.labels,
        })
        .pipe(Effect.catch((error) => recoverCreatedIssue(repo, input.origin.writeKey, input.labels, error)));
      const confirmed = yield* confirmCreatedIssue(repo, created, input.origin.writeKey);
      return yield* artifact(workspace, confirmed, input.origin);
    }),
    commentIssue: Effect.fn("github.workflowCommentIssue")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
      body: string,
      writeKey: string,
    ) {
      const repo = yield* target(workspace);
      const number = yield* issueNumberOf(id);
      if (yield* commentsCarry(repo, number, writeKey)) return;
      yield* client.createComment(repo, number, markedBody(body, writeKey));
      yield* confirmComment(repo, number, writeKey);
    }),
    addLabels: Effect.fn("github.workflowAddLabels")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
      labels: ReadonlyArray<string>,
    ) {
      const repo = yield* target(workspace);
      const number = yield* issueNumberOf(id);
      yield* convergeTrackerState(
        `GitHub add labels ${labels.join(", ")} to #${number}`,
        client
          .readIssue(repo, number)
          .pipe(Effect.map((issue) => labels.every((label) => issue.labels.includes(label)))),
        Effect.forEach(labels, (label) => client.addLabel(repo, number, label), { discard: true }),
      );
    }),
    removeLabel: Effect.fn("github.workflowRemoveLabel")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
      label: string,
    ) {
      const repo = yield* target(workspace);
      const number = yield* issueNumberOf(id);
      yield* convergeTrackerState(
        `GitHub remove label ${label} from #${number}`,
        client.readIssue(repo, number).pipe(Effect.map((issue) => !issue.labels.includes(label))),
        client.removeLabel(repo, number, label),
      );
    }),
    closeIssue: Effect.fn("github.workflowCloseIssue")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
    ) {
      const repo = yield* target(workspace);
      const number = yield* issueNumberOf(id);
      yield* convergeTrackerState(
        `GitHub close #${number}`,
        client.readIssue(repo, number).pipe(Effect.map(({ state }) => state === "closed")),
        client.closeIssue(repo, number),
      );
    }),
    deleteParkNotices: Effect.fn("github.deleteParkNotices")(function* (
      workspace: WorkspaceIssueTrackerBinding,
      id: WorkItemId,
    ) {
      const repo = yield* target(workspace);
      const number = yield* issueNumberOf(id);
      const { comments, actor } = yield* Effect.all(
        { comments: client.listTriggerComments(repo, number), actor: client.authenticatedLogin(repo) },
        { concurrency: "unbounded" },
      );
      yield* Effect.forEach(
        comments.filter(
          ({ authorLogin, body }) => authorLogin === actor && wireCodec.scan(body).some(isParkNoticeMarker),
        ),
        (comment) => client.deleteComment(repo, comment.id),
        { discard: true },
      );
    }),
  };
};

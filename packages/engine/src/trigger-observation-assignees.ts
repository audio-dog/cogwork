import { WorkItemId, WorkItemRef, type WorkspaceId } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Semaphore from "effect/Semaphore";

import { IssueTracker, type IssueTrackerError } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { WorkspaceRegistry } from "./registry-service";
import type { RequestCaller } from "./request-budget";
import type { TriggerEvent } from "./trigger-source";
import { pullMatchesLinkKey } from "./worktree-link-key";

interface AssigneeSnapshot {
  readonly atMillis: number;
  readonly assignees: ReadonlyMap<WorkItemId, ReadonlyArray<string>>;
}

type AssigneeGateItem = Pick<TriggerEvent, "key" | "workspace" | "assignees" | "pullRequest">;

type LinkedItemOwnership = (
  workspace: RegisteredWorkspace,
  allowlist: ReadonlyArray<string>,
  itemId: WorkItemId,
) => Effect.Effect<boolean, IssueTrackerError, RequestCaller>;

const assigneeSnapshotTtl = 60_000;
const ungated = () => Effect.succeed(true);
const namesAllowlisted = (allowlist: ReadonlyArray<string>, assignees: ReadonlyArray<string>) =>
  assignees.some((assignee) => allowlist.includes(assignee));
const freshAssignees = (snapshot: AssigneeSnapshot | undefined, now: number) =>
  snapshot && now - snapshot.atMillis < assigneeSnapshotTtl ? snapshot.assignees : null;

export const make = Effect.gen(function* () {
  const tracker = yield* IssueTracker;
  const registry = yield* WorkspaceRegistry;
  const refreshPermit = Semaphore.makeUnsafe(1);
  const assigneeSnapshots = yield* Ref.make<ReadonlyMap<WorkspaceId, AssigneeSnapshot>>(new Map());

  const cachedAssignees = (workspace: RegisteredWorkspace, now: number) =>
    Effect.map(Ref.get(assigneeSnapshots), (snapshots) =>
      freshAssignees(snapshots.get(workspace.config.id), now),
    );

  const refreshWorkspaceAssignees = Effect.fn("TriggerObservation.refreshWorkspaceAssignees")(function* (
    workspace: RegisteredWorkspace,
    now: number,
  ) {
    const current = yield* cachedAssignees(workspace, now);
    if (current) return current;
    const items = yield* tracker.observe(workspace);
    const assignees = new Map(items.map(({ id, assignees }) => [id, assignees] as const));
    yield* Ref.update(assigneeSnapshots, (snapshots) =>
      new Map(snapshots).set(workspace.config.id, { atMillis: now, assignees }),
    );
    return assignees;
  });

  const refreshItemAssignees = Effect.fn("TriggerObservation.refreshItemAssignees")(function* (
    workspace: RegisteredWorkspace,
    itemId: WorkItemId,
    now: number,
  ) {
    const refreshed = yield* refreshWorkspaceAssignees(workspace, now);
    if (refreshed.has(itemId)) return refreshed.get(itemId) ?? [];
    const assignees = yield* tracker.assignees(workspace, itemId);
    yield* Ref.update(assigneeSnapshots, (snapshots) =>
      new Map(snapshots).set(workspace.config.id, {
        atMillis: now,
        assignees: new Map(refreshed).set(itemId, assignees),
      }),
    );
    return assignees;
  });

  const itemAssignees = Effect.fn("TriggerObservation.itemAssignees")(function* (
    workspace: RegisteredWorkspace,
    itemId: WorkItemId,
  ) {
    const now = yield* Clock.currentTimeMillis;
    const cached = yield* cachedAssignees(workspace, now);
    if (cached?.has(itemId)) return cached.get(itemId) ?? [];
    return yield* refreshPermit.withPermit(refreshItemAssignees(workspace, itemId, now));
  });

  const linkedItemHasAllowlistedAssignee = Effect.fn("TriggerObservation.linkedItemHasAllowlistedAssignee")(
    function* (workspace: RegisteredWorkspace, allowlist: ReadonlyArray<string>, itemId: WorkItemId) {
      return namesAllowlisted(allowlist, yield* itemAssignees(workspace, itemId));
    },
  );

  const linkedItemCanHaveAllowlistedAssignee = Effect.fn(
    "TriggerObservation.linkedItemCanHaveAllowlistedAssignee",
  )(function* (workspace: RegisteredWorkspace, allowlist: ReadonlyArray<string>, itemId: WorkItemId) {
    const now = yield* Clock.currentTimeMillis;
    const cached = yield* cachedAssignees(workspace, now);
    const assignees = cached?.get(itemId);
    return assignees === undefined || namesAllowlisted(allowlist, assignees);
  });

  const pullRequestLinkedItems = Effect.fn("TriggerObservation.pullRequestLinkedItems")(function* (
    workspace: RegisteredWorkspace,
    pullRequest: NonNullable<TriggerEvent["pullRequest"]>,
  ) {
    const now = yield* Clock.currentTimeMillis;
    const observed = yield* refreshPermit.withPermit(refreshWorkspaceAssignees(workspace, now));
    const numbered =
      workspace.config.issueTracker.type === "github"
        ? [...pullRequest.closingIssueNumbers, ...(/^\d+/.exec(pullRequest.headRef) ?? [])].map((number) =>
            WorkItemId.make(`#${number}`),
          )
        : [];
    return [...new Set([...observed.keys(), ...numbered])].filter((id) =>
      pullMatchesLinkKey(id, pullRequest),
    );
  });

  const ownsPullRequest = Effect.fn("TriggerObservation.ownsPullRequest")(function* (
    workspace: RegisteredWorkspace,
    allowlist: ReadonlyArray<string>,
    pullRequest: TriggerEvent["pullRequest"],
    linkedItemOwned: LinkedItemOwnership,
  ) {
    if (pullRequest === undefined) return false;
    const linked = yield* pullRequestLinkedItems(workspace, pullRequest);
    if (linked.length === 0) return allowlist.includes(pullRequest.author);
    const owned = yield* Effect.findFirst(linked, (itemId) => linkedItemOwned(workspace, allowlist, itemId));
    return Option.isSome(owned);
  });

  const assigneeGate = Effect.fn("TriggerObservation.assigneeGate")(function* (
    event: AssigneeGateItem,
    linkedItemOwned: LinkedItemOwnership,
  ) {
    if (event.workspace === null) return true;
    const state = yield* registry.state;
    const workspace = state.workspaces.find(({ config }) => config.id === event.workspace);
    if (workspace === undefined) return false;
    const allowlist = workspace.config.issueTracker.assigneeAllowlist;
    if (allowlist === undefined) return true;
    return yield* WorkItemRef.match(event.key, {
      Issue: () => Effect.succeed(namesAllowlisted(allowlist, event.assignees ?? [])),
      PullRequest: () => ownsPullRequest(workspace, allowlist, event.pullRequest, linkedItemOwned),
      GranolaNote: ungated,
      SlackMessage: ungated,
      SlackConversation: ungated,
      ScheduleInstant: ungated,
      FanOutChild: ungated,
    });
  });

  return {
    passesAssigneeGate: (event: AssigneeGateItem) => assigneeGate(event, linkedItemHasAllowlistedAssignee),
    canPassAssigneeGate: (event: AssigneeGateItem) =>
      assigneeGate(event, linkedItemCanHaveAllowlistedAssignee),
  };
});

export class AssigneeGate extends Context.Service<AssigneeGate, Effect.Success<typeof make>>()(
  "@cogwork/engine/trigger-observation-assignees/AssigneeGate",
) {}

export const layer = Layer.effect(AssigneeGate, make);

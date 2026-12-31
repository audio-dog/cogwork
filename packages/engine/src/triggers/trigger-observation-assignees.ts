import { WorkItemId, WorkItemRef } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import { pullMatchesLinkKey } from "../git/worktree-link-key";
import { IssueTracker, type IssueTrackerError, type TrackerItem } from "../issue-tracker";
import type { RegisteredWorkspace } from "../projects/projector";
import { WorkspaceRegistry } from "../projects/registry-service";
import type { RequestCaller } from "../request-budget";
import * as SharedRead from "../shared-read";
import type { TriggerEvent } from "./trigger-source";

type AssigneeGateItem = Pick<TriggerEvent, "key" | "workspace" | "assignees" | "pullRequest">;

interface LinkedItem {
  readonly workspace: RegisteredWorkspace;
  readonly itemId: WorkItemId;
}

type UnlistedItemOwnership = (
  allowlist: ReadonlyArray<string>,
  item: LinkedItem,
) => Effect.Effect<boolean, IssueTrackerError, RequestCaller>;

const ungated = () => Effect.succeed(true);
const namesAllowlisted = (allowlist: ReadonlyArray<string>, assignees: ReadonlyArray<string>) =>
  assignees.some((assignee) => allowlist.includes(assignee));
const linkedItemKeyOf = ({ workspace: { config, repository }, itemId }: LinkedItem) =>
  [config.id, repository, config.issueTracker.type, config.issueTracker.connectionId, itemId].join("\n");

const linkedItemIds = (
  workspace: RegisteredWorkspace,
  pullRequest: NonNullable<TriggerEvent["pullRequest"]>,
  listed: ReadonlyArray<TrackerItem>,
) => {
  const numbered =
    workspace.config.issueTracker.type === "github"
      ? [...pullRequest.closingIssueNumbers, ...(/^\d+/.exec(pullRequest.headRef) ?? [])].map((number) =>
          WorkItemId.make(`#${number}`),
        )
      : [];
  return [...new Set([...listed.map(({ id }) => id), ...numbered])].filter((id) =>
    pullMatchesLinkKey(id, pullRequest),
  );
};

export const make = Effect.gen(function* () {
  const tracker = yield* IssueTracker;
  const registry = yield* WorkspaceRegistry;
  const unlistedAssignees = yield* SharedRead.make(linkedItemKeyOf, ({ workspace, itemId }: LinkedItem) =>
    tracker.assignees(workspace, itemId),
  );

  const unlistedItemHasAllowlistedAssignee: UnlistedItemOwnership = (allowlist, item) =>
    Effect.map(unlistedAssignees.shared(item), (assignees) => namesAllowlisted(allowlist, assignees));

  const unlistedItemCanHaveAllowlistedAssignee: UnlistedItemOwnership = (allowlist, item) =>
    Effect.map(
      unlistedAssignees.kept(item),
      Option.match({
        onNone: () => true,
        onSome: (assignees) => namesAllowlisted(allowlist, assignees),
      }),
    );

  const ownsPullRequest = Effect.fn("TriggerObservation.ownsPullRequest")(function* (
    workspace: RegisteredWorkspace,
    allowlist: ReadonlyArray<string>,
    pullRequest: TriggerEvent["pullRequest"],
    unlistedItemOwned: UnlistedItemOwnership,
  ) {
    if (pullRequest === undefined) return false;
    const listed = yield* tracker.observe(workspace, "shared");
    const linked = linkedItemIds(workspace, pullRequest, listed);
    if (linked.length === 0) return allowlist.includes(pullRequest.author);
    const assigneesOf = new Map(listed.map(({ id, assignees }) => [id, assignees]));
    const isOwned = (itemId: WorkItemId) => {
      const assignees = assigneesOf.get(itemId);
      if (assignees === undefined) return unlistedItemOwned(allowlist, { workspace, itemId });
      return Effect.succeed(namesAllowlisted(allowlist, assignees));
    };
    const owned = yield* Effect.findFirst(linked, isOwned);
    return Option.isSome(owned);
  });

  const assigneeGate = Effect.fn("TriggerObservation.assigneeGate")(function* (
    event: AssigneeGateItem,
    unlistedItemOwned: UnlistedItemOwnership,
  ) {
    if (event.workspace === null) return true;
    const state = yield* registry.state;
    const workspace = state.workspaces.find(({ config }) => config.id === event.workspace);
    if (workspace === undefined) return false;
    const allowlist = workspace.config.issueTracker.assigneeAllowlist;
    if (allowlist === undefined) return true;
    return yield* WorkItemRef.match(event.key, {
      Issue: () => Effect.succeed(namesAllowlisted(allowlist, event.assignees ?? [])),
      PullRequest: () => ownsPullRequest(workspace, allowlist, event.pullRequest, unlistedItemOwned),
      GranolaNote: ungated,
      SlackMessage: ungated,
      SlackConversation: ungated,
      ScheduleInstant: ungated,
      FanOutChild: ungated,
    });
  });

  return {
    passesAssigneeGate: (event: AssigneeGateItem) => assigneeGate(event, unlistedItemHasAllowlistedAssignee),
    canPassAssigneeGate: (event: AssigneeGateItem) =>
      assigneeGate(event, unlistedItemCanHaveAllowlistedAssignee),
  };
});

export class AssigneeGate extends Context.Service<AssigneeGate, Effect.Success<typeof make>>()(
  "@cogwork/engine/triggers/trigger-observation-assignees/AssigneeGate",
) {}

export const layer = Layer.effect(AssigneeGate, make);

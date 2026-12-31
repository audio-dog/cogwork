import { linearTeams } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { layer as githubAdapterLayer } from "./github/adapter";
import { IssueTracker, type IssueTrackerService } from "./issue-tracker";
import { layer as linearAdapterLayer } from "./linear/adapter";
import type { WorkspaceIssueTrackerBinding } from "./projects/projector";
import * as SharedRead from "./shared-read";

export const route = (github: IssueTrackerService, linear: IssueTrackerService): IssueTrackerService => {
  const forWorkspace = (workspace: WorkspaceIssueTrackerBinding) =>
    workspace.config.issueTracker.type === "linear" ? linear : github;
  return {
    observe: (workspace) => forWorkspace(workspace).observe(workspace),
    openItemsChangedSince: (workspace, sinceMillisFor) =>
      forWorkspace(workspace).openItemsChangedSince(workspace, sinceMillisFor),
    openItemsWithLabel: (workspace, label) => forWorkspace(workspace).openItemsWithLabel(workspace, label),
    readItem: (workspace, id) => forWorkspace(workspace).readItem(workspace, id),
    readProse: (workspace, id) => forWorkspace(workspace).readProse(workspace, id),
    readTriggerProse: (workspace, id) => forWorkspace(workspace).readTriggerProse(workspace, id),
    labelAppliedAt: (workspace, id, label) => forWorkspace(workspace).labelAppliedAt(workspace, id, label),
    openBlockerIds: (workspace, id) => forWorkspace(workspace).openBlockerIds(workspace, id),
    labelTimesAndBlockers: (workspace, ids, labels) =>
      forWorkspace(workspace).labelTimesAndBlockers(workspace, ids, labels),
    listLabels: (workspace) => forWorkspace(workspace).listLabels(workspace),
    assignees: (workspace, id) => forWorkspace(workspace).assignees(workspace, id),
    createIssue: (workspace, input) => forWorkspace(workspace).createIssue(workspace, input),
    commentIssue: (workspace, id, body, writeKey) =>
      forWorkspace(workspace).commentIssue(workspace, id, body, writeKey),
    addLabels: (workspace, id, labels) => forWorkspace(workspace).addLabels(workspace, id, labels),
    removeLabel: (workspace, id, label) => forWorkspace(workspace).removeLabel(workspace, id, label),
    closeIssue: (workspace, id) => forWorkspace(workspace).closeIssue(workspace, id),
    deleteParkNotices: (workspace, id) => forWorkspace(workspace).deleteParkNotices(workspace, id),
  };
};

const itemListKeyOf = ({ config, repository }: WorkspaceIssueTrackerBinding) =>
  [
    config.id,
    repository,
    config.issueTracker.type,
    config.issueTracker.connectionId,
    config.issueTracker.organization,
    config.issueTracker.priority?.field,
    ...linearTeams(config.issueTracker),
  ].join("\n");

const withSharedItemList = Effect.fn("IssueTracker.withSharedItemList")(function* (
  tracker: IssueTrackerService,
) {
  const items = yield* SharedRead.make(itemListKeyOf, (workspace: WorkspaceIssueTrackerBinding) =>
    tracker.observe(workspace),
  );
  return {
    ...tracker,
    observe: (workspace, freshness = "fresh") => items[freshness](workspace),
  } satisfies IssueTrackerService;
});

export const routedLayer = Layer.effect(
  IssueTracker,
  Effect.gen(function* () {
    const github = Context.get(yield* Layer.build(githubAdapterLayer), IssueTracker);
    const linear = Context.get(yield* Layer.build(linearAdapterLayer), IssueTracker);
    return yield* withSharedItemList(route(github, linear));
  }),
);

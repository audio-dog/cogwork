import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { IssueTracker, type IssueTrackerService } from "../issue-tracker/issue-tracker";
import { LinearClient, type LinearClientService } from "./client";
import { issueActionsOf, issueReadsOf } from "./host";

const make = (client: LinearClientService) => {
  const reads = issueReadsOf(client);
  const actions = issueActionsOf(client);
  return {
    observe: reads.observe,
    openItemsChangedSince: reads.openItemsChangedSince,
    openItemsWithLabel: reads.openItemsWithLabel,
    readItem: reads.readItem,
    readProse: reads.readProse,
    readTriggerProse: reads.readTriggerProse,
    labelAppliedAt: reads.labelAppliedAt,
    openBlockerIds: reads.openBlockerIds,
    labelTimesAndBlockers: reads.labelTimesAndBlockers,
    listLabels: reads.listLabels,
    assignees: reads.assignees,
    createIssue: actions.createIssue,
    commentIssue: actions.commentIssue,
    addLabels: actions.addLabels,
    removeLabel: actions.removeLabel,
    closeIssue: actions.closeIssue,
    deleteParkNotices: actions.deleteParkNotices,
  } satisfies IssueTrackerService;
};

export const layer = Layer.effect(IssueTracker, Effect.map(LinearClient, make));

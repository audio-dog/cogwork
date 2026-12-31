import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { IssueTracker, type IssueTrackerService } from "../issue-tracker/issue-tracker";
import { GitHubClient, type GitHubClientService } from "./client";
import { issueActionsOf, issueReadsOf } from "./host";

const make = (client: GitHubClientService) => {
  const reads = issueReadsOf(client);
  const actions = issueActionsOf(client);
  return { ...reads, ...actions } satisfies IssueTrackerService;
};

export const layer = Layer.effect(IssueTracker, Effect.map(GitHubClient, make));

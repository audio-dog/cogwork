import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { IssueTracker, type IssueTrackerService } from "../issue-tracker";
import { LinearClient, type LinearClientService } from "./client";
import { issueActionsOf, issueReadsOf } from "./host";

const make = (client: LinearClientService) =>
  ({ ...issueReadsOf(client), ...issueActionsOf(client) }) satisfies IssueTrackerService;

export const layer = Layer.effect(IssueTracker, Effect.map(LinearClient, make));

export { make as makeAdapter };

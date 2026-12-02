import * as Effect from "effect/Effect";

import {
  currentPullRequestTarget,
  sourceControlActionRow,
  sourceControlEntry,
} from "./workflow-actions-source-control";

export const publicationActionEntries = [
  sourceControlEntry(
    sourceControlActionRow(
      "agent-publishes-pull-request",
      "Agent publishes the pull request",
      "full",
      [],
      [],
      ["issue"],
    ),
    currentPullRequestTarget,
    () => Effect.succeed(null),
    "item-else-agent",
    ["publish-pull-request"],
  ),
];

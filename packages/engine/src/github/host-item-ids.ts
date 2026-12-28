import { WorkItemId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { GitHubRepoRef } from "./client";

const decodeItemId = Schema.decodeUnknownEffect(WorkItemId);

export const itemId = (issueNumber: number) => decodeItemId(`#${issueNumber}`).pipe(Effect.orDie);

export const issueNumberOf = Effect.fn("github.issueNumberOf")(function* (id: string) {
  const parsed = Number.parseInt(id.replace(/^#/, ""), 10);
  if (Number.isNaN(parsed)) {
    return yield* new IssueTrackerError({
      reason: "unavailable",
      message: `unrecognized work item id ${id}`,
    });
  }
  return parsed;
});

export const blockerIdOf =
  (repo: GitHubRepoRef) =>
  ({ number, repository }: { readonly number: number; readonly repository: string }) =>
    repository.toLowerCase() === `${repo.owner}/${repo.name}`.toLowerCase()
      ? `#${number}`
      : `${repository}#${number}`;

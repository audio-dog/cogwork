import type { WorkItemId } from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import type { LabelTimesAndBlockers } from "../issue-tracker/issue-tracker";
import type { GitHubClientService, GitHubRepoRef } from "./client";
import { blockedIssuesPerQuery, type RawBlockedIssue } from "./client-blocked-issues";
import { blockerIdOf, issueNumberOf, itemId } from "./host-item-ids";

// GraphQL gives a labeled event the current name of its label, and the REST events of `labelAppliedAt`
// keep the old name. Two times for one application of a label are two revisions, thus a second Run.
const mayBeRenamed =
  (labels: ReadonlyArray<string>) =>
  ({ labelName, labelChangedLater }: RawBlockedIssue["labelEvents"][number]) =>
    labelChangedLater && labels.includes(labelName);

export const readBlockedIssues = Effect.fn("github.readBlockedIssues")(function* (
  client: GitHubClientService,
  repo: GitHubRepoRef,
  ids: ReadonlyArray<WorkItemId>,
  labels: ReadonlyArray<string>,
) {
  const readBatch = Effect.fn("github.readBlockedIssueBatch")(function* (batch: ReadonlyArray<WorkItemId>) {
    const numbers = yield* Effect.forEach(batch, issueNumberOf, { concurrency: 1 });
    const issues = yield* client.listBlockedIssues(repo, numbers);
    return yield* Effect.forEach(
      issues.filter(({ labelEvents }) => !labelEvents.some(mayBeRenamed(labels))),
      ({ number, labelEvents, openBlockers }) =>
        Effect.map(itemId(number), (id): readonly [WorkItemId, LabelTimesAndBlockers] => [
          id,
          {
            labelAppliedAt: new Map(
              labelEvents.map(({ labelName, createdAtMillis }) => [labelName, createdAtMillis]),
            ),
            openBlockerIds: openBlockers.map(blockerIdOf(repo)),
          },
        ]),
      { concurrency: 1 },
    );
  });
  // Each failed request uses all its retries, so a read of every batch would hold the poll for minutes.
  const batches = yield* Stream.fromIterable(Arr.chunksOf(ids, blockedIssuesPerQuery)).pipe(
    Stream.mapEffect(readBatch),
    Stream.catchTag("IssueTrackerError", (error) =>
      Stream.fromEffectDrain(
        Effect.logWarning("blocked issue batch read failed; the batches after it wait", {
          repository: `${repo.owner}/${repo.name}`,
          message: error.message,
        }),
      ),
    ),
    Stream.runCollect,
  );
  return new Map(batches.flat());
});

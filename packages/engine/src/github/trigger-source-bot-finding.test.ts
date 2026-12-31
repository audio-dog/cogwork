import { keyOf, WorkItemRef } from "@cogwork/contracts";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { triggerEventsOf } from "../triggers/tracker-trigger-source-fixtures";
import type { ConditionState, TriggerEvent } from "../triggers/trigger-source";
import { GitHubClient } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  pullClientLayer,
  registryState,
  subscription,
  trustedPull,
  workspaceId,
} from "./trigger-source-fixtures";

const outsidePull = { ...trustedPull, number: 11, authorLogin: "outside-user", authorAssociation: "NONE" };

it.effect("starts a Run for a bot finding only when the author of the pull request has write access", () =>
  Effect.gen(function* () {
    const client = yield* GitHubClient;
    const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
    const reported = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
    yield* source
      .observe([
        subscription("github.new-finding-from-bot", "finding", [{ id: "bot", value: "cursor[bot]" }]),
      ])
      .pipe(
        Stream.runForEach((report) => Ref.update(reported, (reports) => [...reports, report])),
        Effect.forkScoped({ startImmediately: true }),
      );
    yield* TestClock.adjust("1 second");

    assert.deepStrictEqual(
      triggerEventsOf(yield* Ref.get(reported)).map(({ key }) => keyOf(key)),
      [keyOf(WorkItemRef.cases.PullRequest.make({ workspace: workspaceId, number: trustedPull.number }))],
    );
  }).pipe(
    Effect.scoped,
    Effect.provide(
      pullClientLayer({
        listPulls: () => Effect.succeed([outsidePull, trustedPull]),
        listReviewComments: () =>
          Effect.succeed([
            {
              id: 5,
              authorLogin: "cursor[bot]",
              authorAssociation: "NONE",
              authorType: "Bot",
              body: "This check is wrong",
              createdAtMillis: 2_900,
              inReplyToId: null,
              subjectType: "line",
              path: "src/index.ts",
              line: 1,
            },
          ]),
      }),
    ),
  ),
);

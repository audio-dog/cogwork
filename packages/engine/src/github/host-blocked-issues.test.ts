import { WorkItemId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import type * as Schema from "effect/Schema";

import { countingFetch, type ProviderResponder } from "../testing/provider-request-counting";
import { GitHubClient } from "./client";
import { fetchLayer } from "./client-fixtures";
import { issueReadsOf } from "./host";
import { workspace } from "./trigger-source-fixtures";

const label = "ready-for-agent";
const appliedAt = "2026-12-20T10:00:00Z";
const appliedAtMillis = Date.parse(appliedAt);

interface Answer {
  readonly blockers?: ReadonlyArray<Schema.Json>;
  readonly moreBlockers?: boolean;
  readonly events?: ReadonlyArray<Schema.Json>;
  readonly moreEvents?: boolean;
}

const maintainer = { __typename: "User", login: "maintainer" };

const labeled = (
  name: string,
  createdAt: string,
  updatedAt = "2026-08-13T17:02:17Z",
  actor = maintainer,
) => ({
  createdAt,
  actor,
  label: { name, updatedAt },
});

const blocker = (number: number, state = "OPEN", nameWithOwner = "acme/example") => ({
  number,
  state,
  repository: { nameWithOwner },
});

const issueJson = (number: number, answer: Answer) => ({
  number,
  blockedBy: {
    pageInfo: { hasNextPage: answer.moreBlockers ?? false },
    nodes: [...(answer.blockers ?? [blocker(9)])],
  },
  timelineItems: {
    pageInfo: { hasPreviousPage: answer.moreEvents ?? false },
    nodes: [...(answer.events ?? [labeled(label, appliedAt)])],
  },
});

const numbersIn = (body: string) =>
  [...body.matchAll(/"number\d+":(\d+)/g)].map(([, number]) => Number(number));

const respondWith =
  (answerOf: (number: number) => Answer | "bad request"): ProviderResponder =>
  ({ url }, body) => {
    if (url.endsWith("/user")) return Response.json({ login: "cogwork-account" });
    if (url.endsWith("/permission")) {
      return Response.json({ permission: url.includes("/maintainer/") ? "write" : "none" });
    }
    const answers = numbersIn(body).map((number) => [number, answerOf(number)] as const);
    const issues = answers.flatMap(([number, answer]) =>
      answer === "bad request" ? [] : [[`issue${number}`, issueJson(number, answer)] as const],
    );
    return issues.length < answers.length
      ? Response.json({ message: "Bad request" }, { status: 400 })
      : Response.json({ data: { repository: Object.fromEntries(issues) } });
  };

const read = (issues: ReadonlyArray<number>, answerOf: (number: number) => Answer | "bad request") => {
  const transport = countingFetch(respondWith(answerOf));
  return Effect.gen(function* () {
    const reads = issueReadsOf(yield* GitHubClient);
    const ids = issues.map((number) => WorkItemId.make(`#${number}`));
    const found = yield* reads.labelTimesAndBlockers(workspace, ids, [label]);
    const sent = yield* transport.roundTrips;
    return { found, requests: sent.filter(({ url }) => url.endsWith("/graphql")).length };
  }).pipe(Effect.provide(fetchLayer(transport.fetch)));
};

describe("GitHub label times and blockers of many issues", () => {
  it.effect("gives the last time of each label and only the open blockers", () =>
    Effect.gen(function* () {
      const { found } = yield* read([1], () => ({
        blockers: [blocker(7), blocker(8, "CLOSED"), blocker(3, "OPEN", "acme/other")],
        events: [
          labeled(label, "2026-12-01T10:00:00Z"),
          labeled("bug", appliedAt),
          labeled(label, appliedAt),
        ],
      }));

      assert.deepStrictEqual(
        [...found],
        [
          [
            WorkItemId.make("#1"),
            {
              labelAppliedAt: new Map([[label, appliedAtMillis]]),
              openBlockerIds: ["#7", "acme/other#3"],
            },
          ],
        ],
      );
    }),
  );

  it.effect.each<{ readonly case: string; readonly answer: Answer }>([
    { case: "has more blockers than one page", answer: { moreBlockers: true } },
    { case: "has more label events than one page", answer: { moreEvents: true } },
    { case: "has a blocker that the request does not show", answer: { blockers: [null] } },
    { case: "has a label event that the request does not show", answer: { events: [null] } },
    {
      case: "has a label that can have a new name since it was applied",
      answer: { events: [labeled(label, appliedAt, "2026-12-21T10:00:00Z")] },
    },
  ])("leaves out an issue that $case", ({ answer }) =>
    Effect.gen(function* () {
      const { found } = yield* read([1, 2], (number) => (number === 1 ? answer : {}));

      assert.deepStrictEqual([...found.keys()], [WorkItemId.make("#2")]);
    }),
  );

  it.effect.each([
    { case: "a person with no write access", actor: { __typename: "User", login: "outside-user" } },
    { case: "a bot with the login of a person", actor: { __typename: "Bot", login: "maintainer" } },
  ])("does not permit a label that $case added last", ({ actor }) =>
    Effect.gen(function* () {
      const { found } = yield* read([1], () => ({
        events: [labeled(label, "2026-12-01T10:00:00Z"), labeled(label, appliedAt, undefined, actor)],
      }));

      assert.deepStrictEqual(
        found.get(WorkItemId.make("#1"))?.labelAppliedAt,
        new Map([[label, "not-permitted"]]),
      );
    }),
  );

  it.effect("keeps the batches before a failed one, and sends none after it", () =>
    Effect.gen(function* () {
      const numbers = Array.from({ length: 200 }, (_, index) => index + 1);
      const { found, requests } = yield* read(numbers, (number) => (number === 60 ? "bad request" : {}));

      assert.deepStrictEqual(
        [...found.keys()],
        numbers.slice(0, 50).map((number) => WorkItemId.make(`#${number}`)),
      );
      assert.strictEqual(requests, 2);
    }),
  );
});

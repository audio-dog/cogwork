import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { mapTicketsOfPages, ticketsOfIssuePages } from "./github.ts";

const page = (
  pullRequests: string,
  totalCount: number,
) => `[{ "data": { "repository": { "issues": { "nodes": [{
  "number": 10,
  "state": "CLOSED",
  "body": "Serves: TH-27\\r\\n\\r\\nText.",
  "closedByPullRequestsReferences": { "totalCount": ${totalCount}, "nodes": [${pullRequests}] }
}] } } } }]`;

const pullRequests = `
  { "number": 11, "merged": true, "baseRefName": "main", "mergeCommit": { "oid": "merge-11" } },
  { "number": 12, "merged": false, "baseRefName": "main", "mergeCommit": null },
  { "number": 13, "merged": true, "baseRefName": "stack/part-1", "mergeCommit": { "oid": "merge-13" } }`;

describe("the answer of GitHub", () => {
  it.effect("gives a ticket only the pull requests that are merged into main", () =>
    Effect.gen(function* () {
      const tickets = yield* ticketsOfIssuePages(page(pullRequests, 3));

      assert.deepStrictEqual(tickets, [
        {
          number: 10,
          open: false,
          body: "Serves: TH-27\n\nText.",
          mergedPullRequests: [{ number: 11, mergeCommit: "merge-11" }],
        },
      ]);
    }),
  );

  it.effect("fails when GitHub did not give each pull request of an issue", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(ticketsOfIssuePages(page(pullRequests, 21)));

      assert.strictEqual(error._tag, "DecisionsError");
      assert.include(error.message, "more than 20");
    }),
  );

  const mapPage = (
    number: number,
    comments: number,
  ) => `{ "data": { "repository": { "issue": { "subIssues": { "nodes": [{
    "number": ${number},
    "state": "CLOSED",
    "body": "The question.\\r\\n",
    "comments": { "totalCount": ${comments}, "nodes": [{ "body": "The answer." }] }
  }] } } } } }`;

  it.effect("joins the pages of the map, and the body of a ticket with its comments", () =>
    Effect.gen(function* () {
      const tickets = yield* mapTicketsOfPages(`[${mapPage(1525, 1)}, ${mapPage(1526, 1)}]`);

      assert.deepStrictEqual(tickets, [
        { number: 1525, open: false, text: "The question.\n\n\nThe answer." },
        { number: 1526, open: false, text: "The question.\n\n\nThe answer." },
      ]);
    }),
  );

  it.effect("fails and names the ticket when GitHub did not give each comment", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(mapTicketsOfPages(`[${mapPage(1525, 101)}]`));

      assert.strictEqual(error._tag, "DecisionsError");
      assert.include(error.message, "more than 100 comments: #1525");
    }),
  );
});

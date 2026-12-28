import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { make, mapTicketsOfPages, ticketsOfIssuePages } from "./github.ts";
import type { RunCommand } from "./subprocess.ts";

const page = (
  pullRequests: string,
  totalCount: number,
) => `{ "data": { "repository": { "issues": { "nodes": [{
  "number": 10,
  "state": "CLOSED",
  "body": "Serves: TH-27\\r\\n\\r\\nText.",
  "closedByPullRequestsReferences": { "totalCount": ${totalCount}, "nodes": [${pullRequests}] }
}] } } } }`;

const cursorPage = (endCursor: string, number: number) =>
  `{ "data": { "repository": { "issues": {
    "pageInfo": { "hasNextPage": true, "endCursor": "${endCursor}" }, "nodes": [{ "number": ${number} }]
  } } } }`;

const issueOf = (number: number) =>
  `{ "number": ${number}, "state": "OPEN", "body": "", "closedByPullRequestsReferences": { "totalCount": 0, "nodes": [] } }`;

const issuePage = (numbers: ReadonlyArray<number>) =>
  `{ "data": { "repository": { "issues": { "nodes": [${numbers.map(issueOf).join(", ")}] } } } }`;

const cursorPages = `[${cursorPage("end-1", 10)}, ${cursorPage("end-2", 11)}]`;

const gitHubWith = (pages: Readonly<Record<string, ReadonlyArray<number>>>) => {
  const answerOf = (args: ReadonlyArray<string>) =>
    args.includes("--paginate")
      ? cursorPages
      : issuePage(pages[args.find((arg) => arg.startsWith("after=")) ?? "start"] ?? []);
  const run: RunCommand = (_label, _command, args) => Effect.succeed(answerOf(args));
  return make(run);
};

const pullRequests = `
  { "number": 11, "merged": true, "baseRefName": "main", "mergeCommit": { "oid": "merge-11" } },
  { "number": 12, "merged": false, "baseRefName": "main", "mergeCommit": null },
  { "number": 13, "merged": true, "baseRefName": "stack/part-1", "mergeCommit": { "oid": "merge-13" } }`;

describe("the answer of GitHub", () => {
  it.effect("gives a ticket only the pull requests that are merged into main [MA-814]", () =>
    Effect.gen(function* () {
      const tickets = yield* ticketsOfIssuePages([page(pullRequests, 3), page("", 0)]);

      assert.deepStrictEqual(tickets, [
        {
          number: 10,
          open: false,
          body: "Serves: TH-27\n\nText.",
          mergedPullRequests: [{ number: 11, mergeCommit: "merge-11" }],
        },
        { number: 10, open: false, body: "Serves: TH-27\n\nText.", mergedPullRequests: [] },
      ]);
    }),
  );

  it.effect("reads the first page, and the page after the end of each page that GitHub has", () =>
    Effect.gen(function* () {
      const github = gitHubWith({ start: [10], "after=end-1": [11], "after=end-2": [12] });

      const tickets = yield* github.tickets;

      assert.deepStrictEqual(
        tickets.map(({ number }) => number),
        [10, 11, 12],
      );
    }),
  );

  it.effect("fails when an issue of the first read is not in a page", () =>
    Effect.gen(function* () {
      const github = gitHubWith({ start: [10], "after=end-1": [] });

      const error = yield* Effect.flip(github.tickets);

      assert.include(error.message, "changed during the read");
    }),
  );

  it.effect("fails when GitHub did not give each pull request of an issue", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(ticketsOfIssuePages([page(pullRequests, 21)]));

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

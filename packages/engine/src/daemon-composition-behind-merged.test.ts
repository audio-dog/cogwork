import { WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";

import { enableGithubWorkflow, testLayer } from "./daemon-composition-fixtures";
import { TriggerObservation } from "./triggers/trigger-observation";
import { Recheck } from "./triggers/trigger-source";

const below = { number: 10, head: "1-below" };
const above = { number: 11, head: "2", closes: 2 };

const json = (body: Schema.Json) => Promise.resolve(Response.json(body));

const pullJson = {
  number: above.number,
  title: "Build on the pull request below",
  html_url: `https://github.com/owner/repo/pull/${above.number}`,
  user: { login: "owner" },
  author_association: "MEMBER",
  draft: false,
  head: { sha: "sha-above", ref: above.head, repo: { full_name: "owner/repo" } },
  base: { sha: "sha-base", ref: "main" },
  body: "",
  state: "open",
  merged: false,
  stack: { number: 3, position: 2, size: 2 },
};

const mergedBelow = {
  data: {
    repository: {
      pullRequest0: {
        number: below.number,
        state: "MERGED",
        headRefName: below.head,
        baseRefName: "main",
        mergedAt: "2026-11-01T12:00:00Z",
        mergeCommit: { oid: "sha-merge" },
      },
    },
  },
};

const routes: ReadonlyArray<{
  readonly path: RegExp;
  readonly query?: string;
  readonly body: Schema.Json;
}> = [
  { path: /^\/user$/, body: { login: "owner" } },
  { path: /^\/graphql$/, query: "query PullStates(", body: mergedBelow },
  {
    path: /^\/graphql$/,
    body: {
      data: {
        repository: {
          pullRequests: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                number: above.number,
                closingIssuesReferences: {
                  nodes: [{ number: above.closes, repository: { nameWithOwner: "owner/repo" } }],
                },
              },
            ],
          },
        },
      },
    },
  },
  { path: new RegExp(`/pulls/${above.number}$`), body: pullJson },
  { path: /\/stacks\/3$/, body: { pull_requests: [{ number: below.number }, { number: above.number }] } },
  { path: /\/pulls$/, body: [pullJson] },
  { path: /\/check-runs$/, body: { check_runs: [] } },
  { path: /\/git\/ref\/heads\/main$/, body: { object: { sha: "sha-base" } } },
  { path: /\/compare\/sha-merge\.\.\.sha-above$/, body: { status: "diverged" } },
];

const answerTo = (pathname: string, sent: string) =>
  json(routes.find(({ path, query = "" }) => path.test(pathname) && sent.includes(query))?.body ?? []);

const github: typeof globalThis.fetch = (input, init) => {
  const request = new Request(input, init);
  return request.text().then((sent) => answerTo(new URL(request.url).pathname, sent));
};

describe("daemon composition, Stacked follow-up", () => {
  it.effect(
    "admits the pull request above with the behind-merged condition from GitHub's stack and names the merged pull request in its Work Context",
    () =>
      Effect.gen(function* () {
        const { workspace } = yield* enableGithubWorkflow("github-stacked-follow-up");
        yield* TestClock.adjust("1 minute");
        const observation = yield* TriggerObservation;
        const admissions = yield* observation.eligible;
        const [admission] = admissions;
        const recheck = admission === undefined ? undefined : yield* observation.recheck(admission);
        const workContext = Recheck.$is("Matches")(recheck) ? recheck.workContext?.body : undefined;

        assert.deepStrictEqual(
          admissions.map(({ event }) => ({ key: event.key, entry: String(event.entry) })),
          [
            {
              key: WorkItemRef.cases.PullRequest.make({ workspace, number: above.number }),
              entry: "github.pull-request-behind-merged-pull-request",
            },
          ],
        );
        assert.include(
          workContext,
          `## Stacked on\n- Pull request #${below.number}, head branch ${below.head}: merged, merge commit sha-merge`,
        );
      }).pipe(Effect.provide(testLayer({ github })), Effect.scoped),
  );
});

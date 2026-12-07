import { BranchName, Cause, keyOf, LineageId, WorkItemId, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";

import { Coordination } from "./coordination";
import { enableGithubWorkflow, testLayer } from "./daemon-composition-fixtures";
import { TriggerObservation } from "./trigger-observation";
import { Recheck } from "./trigger-source";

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
};

const routes: ReadonlyArray<{ readonly path: RegExp; readonly body: Schema.Json }> = [
  { path: /^\/user$/, body: { login: "owner" } },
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
  {
    path: new RegExp(`/pulls/${below.number}$`),
    body: {
      head: { ref: below.head },
      base: { ref: "main" },
      merged: true,
      merge_commit_sha: "sha-merge",
      merged_at: "2026-11-01T12:00:00Z",
    },
  },
  { path: new RegExp(`/pulls/${above.number}$`), body: pullJson },
  { path: /\/pulls$/, body: [pullJson] },
  { path: /\/check-runs$/, body: { check_runs: [] } },
  { path: /\/git\/ref\/heads\/main$/, body: { object: { sha: "sha-base" } } },
  { path: /\/compare\/sha-merge\.\.\.sha-above$/, body: { status: "diverged" } },
];

const github: typeof globalThis.fetch = (input, init) => {
  const { pathname } = new URL(new Request(input, init).url);
  return json(routes.find(({ path }) => path.test(pathname))?.body ?? []);
};

describe("daemon composition, Stacked follow-up", () => {
  it.effect(
    "admits the pull request above with the behind-merged condition and names the merged pull request in its Work Context",
    () =>
      Effect.gen(function* () {
        const { workspace } = yield* enableGithubWorkflow("github-stacked-follow-up");
        const issue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make(`#${above.closes}`) });
        const coordination = yield* Coordination;
        yield* coordination.observe(issue, "label:ready-for-agent:1", Cause.cases.Unknown.make({}));
        yield* coordination.claim(issue, {
          operation: { workflow: "stacked-implement", operation: "implement" },
          lineage: { root: LineageId.make(keyOf(issue)), parent: null, hop: 0 },
          stackedOn: { pullRequest: below.number, headBranch: BranchName.make(below.head), stack: null },
        });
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

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Clock, Effect, FileSystem } from "effect";

import { acquireFakeNetwork } from "./acquire-fake-network.ts";
import { clockFileOf, writeOffset } from "./clock.mjs";
import { makeFakeGitHub } from "./fake-github.mjs";
import { askHost } from "./fake-http-probe.mjs";
import { gitOf } from "./instance-git.mjs";
import { sendRequests } from "./proxy-requests.mjs";
import { rejectionOf } from "./rejection-of.ts";

const makeGitHub = Effect.fn("makeGitHub")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* fs.makeTempDirectoryScoped();
  const home = `${folder}/home`;
  yield* fs.makeDirectory(home);
  writeOffset(clockFileOf(folder), 0);
  const github = yield* Effect.promise(() => makeFakeGitHub(folder, home));
  const remote = `${folder}/github/acme/example.git`;
  const git = (...args: Parameters<ReturnType<typeof gitOf>>) => Effect.promise(() => gitOf(home)(...args));
  const ask = (path: string, options: { method?: string; body?: unknown } = {}) =>
    Effect.promise(() =>
      askHost(github.handle, { path, authorization: `Bearer ${github.token}`, ...options }),
    );
  const open = (branch: string) =>
    Effect.promise(() => github.openPullRequest({ title: `The ${branch}`, branch }));
  return { folder, github, remote, git, ask, open };
});

const acquireFakeGitHub = Effect.fn("acquireFakeGitHub")(function* () {
  const setup = yield* makeGitHub();
  const { github } = setup;
  const { environment } = yield* acquireFakeNetwork({ "api.github.com": github.handle });
  const send = (path: string, options: { method?: string; body?: string } = {}) =>
    Effect.promise(() =>
      sendRequests(environment, [
        {
          url: `https://api.github.com${path}`,
          headers: { authorization: `Bearer ${github.token}` },
          ...options,
        },
      ]),
    );
  return { ...setup, send };
});

const hour = 3_600_000;

const pullStateFields = "number state headRefName baseRefName mergedAt mergeCommit { oid }";

const pullStatesQuery = `
query PullStates($owner: String!, $name: String!, $number0: Int!, $number1: Int!, $number2: Int!, $number3: Int!) {
  repository(owner: $owner, name: $name) {
    pull0: pullRequest(number: $number0) { ${pullStateFields} }
    pull1: pullRequest(number: $number1) { ${pullStateFields} }
    pull2: pullRequest(number: $number2) { ${pullStateFields} }
    pull3: pullRequest(number: $number3) { ${pullStateFields} }
  }
}`;

interface PullTimes {
  readonly number: number;
  readonly merged_at: string | null;
  readonly closed_at: string | null;
}

const makePulls = Effect.fn("makePulls")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const { folder, github, remote, git, ask, open } = yield* makeGitHub();
  const { checkout } = github;
  const pulls = {
    verb: yield* open("verb"),
    closed: yield* open("closed"),
    api: yield* open("api"),
    conflict: yield* open("conflict"),
  };
  yield* fs.writeFileString(`${checkout}/conflict.txt`, "A different line\n");
  yield* git(checkout, "add", "conflict.txt");
  yield* git(checkout, "commit", "-m", "Conflict");
  yield* git(checkout, "push", "origin", "main");
  writeOffset(clockFileOf(folder), 5 * hour);
  return { github, remote, git, ask, pulls, baseTip: () => git(remote, "rev-parse", "main") };
});

type Pulls = Effect.Success<ReturnType<typeof makePulls>>;

const pullsPath = "/repos/acme/example/pulls";

const listTimes = Effect.fn("listTimes")(function* ({ ask }: Pulls, query: string) {
  const { body } = yield* ask(`${pullsPath}${query}`);
  return body.map(({ number, merged_at, closed_at }: PullTimes) => [number, merged_at, closed_at]);
});

const checkInstanceTime = Effect.fn("checkInstanceTime")(function* (time: string) {
  assert.approximately(Date.parse(time), (yield* Clock.currentTimeMillis) + 5 * hour, 60_000);
});

const checkMerge = Effect.fn("checkMerge")(function* ({ github, remote, git, ask, pulls, baseTip }: Pulls) {
  const { number, headSha } = pulls.verb;
  const before = yield* baseTip();
  const { sha } = yield* Effect.promise(() => github.mergePullRequest(number));
  assert.strictEqual(yield* baseTip(), sha);
  assert.strictEqual(yield* git(remote, "show", "main:verb.txt"), "The verb");
  assert.strictEqual(yield* git(remote, "rev-parse", "verb"), headSha);
  assert.strictEqual(yield* git(github.checkout, "rev-parse", "main"), before);

  const { body } = yield* ask(`${pullsPath}/${number}`);
  const { merged_at: mergedAt } = body;
  yield* checkInstanceTime(mergedAt);
  assert.containSubset(body, { state: "closed", merged: true, closed_at: mergedAt, updated_at: mergedAt });
  assert.notProperty(body, "merge_commit_sha");
  const seconds = Math.floor(Date.parse(mergedAt) / 1000);
  assert.strictEqual(
    yield* git(remote, "log", "-1", "--format=%P|%s|%an|%at|%ct", "main"),
    `${before} ${headSha}|Merge pull request #${number} from acme/verb|Cogwork Scenario|${seconds}|${seconds}`,
  );
  return { sha, mergedAt };
});

const checkClose = Effect.fn("checkClose")(function* ({ github, ask, pulls, baseTip }: Pulls) {
  const { number } = pulls.closed;
  const before = yield* baseTip();
  yield* Effect.promise(() => github.closePullRequest(number));
  const { body } = yield* ask(`${pullsPath}/${number}`);
  const { closed_at: closedAt } = body;
  yield* checkInstanceTime(closedAt);
  assert.containSubset(body, { state: "closed", merged: false, merged_at: null, updated_at: closedAt });
  assert.strictEqual(yield* baseTip(), before);
  return closedAt;
});

const checkRefusals = Effect.fn("checkRefusals")(function* ({ github, ask, pulls, baseTip }: Pulls) {
  const { verb, closed, conflict } = pulls;
  const before = yield* baseTip();
  const refusals = [
    { start: () => github.mergePullRequest(verb.number), message: "Pull request #1 is merged already" },
    { start: () => github.closePullRequest(closed.number), message: "Pull request #2 is closed already" },
    {
      start: () => github.mergePullRequest(conflict.number),
      message: "Pull request #4 has a conflict with main",
    },
    { start: () => github.closePullRequest(99), message: "The fake GitHub has no issue or pull request #99" },
  ];
  for (const { start, message } of refusals) {
    assert.propertyVal(yield* rejectionOf<unknown>(start), "message", message);
  }
  for (const { number } of [verb, closed, conflict]) {
    assert.deepStrictEqual(yield* ask(`${pullsPath}/${number}/merge`, { method: "PUT" }), {
      status: 405,
      body: { message: "Pull Request is not mergeable" },
    });
  }
  assert.strictEqual(yield* baseTip(), before);
});

const checkMergeOfClient = Effect.fn("checkMergeOfClient")(function* (setup: Pulls) {
  const { remote, git, ask, pulls, baseTip } = setup;
  const { number, headSha } = pulls.api;
  const before = yield* baseTip();
  const answer = yield* ask(`${pullsPath}/${number}/merge`, {
    method: "PUT",
    body: { merge_method: "squash" },
  });
  const sha = yield* baseTip();
  assert.deepStrictEqual(answer, {
    status: 200,
    body: { sha, merged: true, message: "Pull Request successfully merged" },
  });
  assert.strictEqual(yield* git(remote, "log", "-1", "--format=%P", "main"), `${before} ${headSha}`);
  const { body } = yield* ask(`${pullsPath}/${number}`);
  assert.containSubset(body, { state: "closed", merged: true, closed_at: body.merged_at });
  return body.merged_at;
});

describe("the fake GitHub", () => {
  it.live("[FG-02] records a request that it has no answer for", () =>
    Effect.gen(function* () {
      const { github, send } = yield* acquireFakeGitHub();
      assert.deepStrictEqual(yield* send("/user"), [{ status: 200, body: '{"login":"cogwork-scenario"}' }]);
      assert.deepStrictEqual(yield* send("/not-there"), [{ status: 404, body: '{"message":"Not Found"}' }]);
      assert.deepStrictEqual(github.unanswered, ["GET /not-there"]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[FG-03] is the remote of the Project folder, through the home of the instance", () =>
    Effect.gen(function* () {
      const { folder, github, remote, git } = yield* acquireFakeGitHub();
      const { checkout } = github;
      assert.strictEqual(
        yield* git(checkout, "config", "--get", "remote.origin.url"),
        "https://github.com/acme/example.git",
      );

      yield* git(remote, "branch", "later", "main");
      yield* git(checkout, "fetch", "origin");
      assert.strictEqual(
        yield* git(checkout, "rev-parse", "origin/later"),
        yield* git(remote, "rev-parse", "main"),
      );

      const withOtherHome = yield* rejectionOf(() => gitOf(folder)(checkout, "fetch", "origin"));
      assert.include(String(withOtherHome), "fatal: transport 'https' not allowed");
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("gives the comments of a Scenario and of a client of the API", () =>
    Effect.gen(function* () {
      const { github, send } = yield* acquireFakeGitHub();
      const { number } = yield* Effect.promise(() =>
        github.openPullRequest({ title: "A change", branch: "change" }),
      );
      github.comment(number, { author: "ada", body: "From the Scenario" });
      yield* send(`/repos/acme/example/issues/${number}/comments`, {
        method: "POST",
        body: '{"body":"From the client"}',
      });
      assert.deepStrictEqual(github.comments(number), [
        { author: "ada", body: "From the Scenario" },
        { author: "cogwork-scenario", body: "From the client" },
      ]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live(
    "[AS-2315] merges and closes a pull request for a Scenario and for a client of the API",
    () =>
      Effect.gen(function* () {
        const setup = yield* makePulls();
        const { github, ask, pulls } = setup;
        const { verb, closed, api, conflict } = pulls;

        const { sha, mergedAt } = yield* checkMerge(setup);
        const closedAt = yield* checkClose(setup);
        yield* checkRefusals(setup);
        const clientMergedAt = yield* checkMergeOfClient(setup);

        const openPulls = [[conflict.number, null, null]];
        const closedPulls = [
          [verb.number, mergedAt, mergedAt],
          [closed.number, null, closedAt],
          [api.number, clientMergedAt, clientMergedAt],
        ];
        assert.deepStrictEqual(yield* listTimes(setup, ""), openPulls);
        assert.deepStrictEqual(yield* listTimes(setup, "?state=open"), openPulls);
        assert.deepStrictEqual(yield* listTimes(setup, "?state=closed"), closedPulls);
        assert.deepStrictEqual(yield* listTimes(setup, "?state=all"), [...closedPulls, ...openPulls]);

        const { body } = yield* ask("/graphql", {
          method: "POST",
          body: {
            query: pullStatesQuery,
            variables: {
              number0: verb.number,
              number1: closed.number,
              number2: conflict.number,
              number3: 99,
            },
          },
        });
        const noMerge = { baseRefName: "main", mergedAt: null, mergeCommit: null };
        assert.deepStrictEqual(body.data.repository, {
          pull0: {
            number: verb.number,
            state: "MERGED",
            headRefName: "verb",
            baseRefName: "main",
            mergedAt,
            mergeCommit: { oid: sha },
          },
          pull1: { number: closed.number, state: "CLOSED", headRefName: "closed", ...noMerge },
          pull2: { number: conflict.number, state: "OPEN", headRefName: "conflict", ...noMerge },
          pull3: null,
        });
        assert.deepStrictEqual(github.unanswered, []);
      }).pipe(Effect.provide(NodeServices.layer)),
    30_000,
  );

  it.live("[AS-2315] does the merges that come together one after the other", () =>
    Effect.gen(function* () {
      const { github, remote, git, ask, open } = yield* makeGitHub();
      const first = yield* open("first");
      const second = yield* open("second");
      const base = yield* git(remote, "rev-parse", "main");
      const [firstMerge, repeated, secondMerge] = yield* Effect.all(
        [
          Effect.promise(() => github.mergePullRequest(first.number)),
          ask(`${pullsPath}/${first.number}/merge`, { method: "PUT" }),
          Effect.promise(() => github.mergePullRequest(second.number)),
        ],
        { concurrency: "unbounded" },
      );
      assert.strictEqual(repeated.status, 405);
      assert.strictEqual(
        yield* git(remote, "log", "--first-parent", "--format=%H", "main"),
        [secondMerge.sha, firstMerge.sha, base].join("\n"),
      );
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});

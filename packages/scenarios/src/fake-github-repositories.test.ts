import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { acquireFakeGitHub, checkRejection, instanceAccount } from "./acquire-fake-github.ts";
import type { FakeGitHub } from "./fake-github.mjs";
import { makeFakeGitHub } from "./fake-github.mjs";

const acquireTwoRepositories = Effect.fn("acquireTwoRepositories")(function* () {
  const setup = yield* acquireFakeGitHub(makeFakeGitHub);
  const { github, ask } = setup;
  const docs = yield* Effect.promise(() => github.repository("docs"));
  const readDocs = (path: string) => Effect.map(ask(`/repos/acme/docs${path}`), ({ body }) => body);
  return { ...setup, docs, readDocs };
});

const verbCalls = (github: FakeGitHub, repository: string) => [
  () => github.openIssue({ title: "An issue", repository }),
  () => github.openPullRequest({ title: "A change", branch: "change", repository }),
  () => github.openPullRequest({ title: "A merge", branch: "merge", repository }),
  () => github.openPullRequest({ title: "A close", branch: "close", repository }),
  () => github.addLabel(1, "bug", { repository }),
  () => github.assign(1, github.login, { repository }),
  () => github.closeIssue(1, { repository }),
  () => github.pushCommit(2, { message: "More", repository }),
  () => github.reviewComment(2, { body: "A finding", repository }),
  () => Promise.resolve(github.failCheck(2, { name: "test", repository })),
  () => Promise.resolve(github.comment(2, { body: "A comment", repository })),
  () => github.mergePullRequest(3, { repository }),
  () => github.closePullRequest(4, { repository }),
  () => github.makeConflict(2, { repository }),
  () => Promise.resolve(github.comments(2, { repository })),
];

describe("the repositories of the fake GitHub", { timeout: 30_000 }, () => {
  it.live("[AS-2316] adds a repository whose clone fetches from its own remote", () =>
    Effect.gen(function* () {
      const { folder, github, remote, git, docs } = yield* acquireTwoRepositories();
      assert.strictEqual(github.defaultRepository, "acme/example");
      assert.strictEqual(docs.repository, "acme/docs");
      assert.strictEqual(
        yield* git(docs.checkout, "config", "--get", "remote.origin.url"),
        "https://github.com/acme/docs.git",
      );
      assert.strictEqual(github.remote("docs"), `${folder}/github/acme/docs.git`);
      assert.strictEqual(github.remote("acme/example"), remote);

      yield* git(github.remote("docs"), "branch", "later", "main");
      yield* git(docs.checkout, "fetch", "origin");
      assert.strictEqual(yield* git(docs.checkout, "log", "--format=%s", "origin/later"), "Initial commit");
      assert.strictEqual(yield* git(remote, "branch", "--list", "later"), "");
      assert.deepStrictEqual(github.repositories(), [
        { name: "acme/example", visibility: "private" },
        { name: "acme/docs", visibility: "private" },
      ]);

      const refusals = [
        { name: "docs", message: "The fake GitHub has the repository `acme/docs` already" },
        { name: "Example", message: "The fake GitHub has the repository `acme/Example` already" },
        {
          name: "acme/other",
          message: 'A repository cannot have the name "acme/other". Give the short name.',
        },
        { name: "..", message: 'A repository cannot have the name "..". Give the short name.' },
      ];
      for (const { name, message } of refusals) yield* checkRejection(() => github.repository(name), message);
      assert.throws(() => github.remote("none"), "The fake GitHub has no repository `acme/none`");
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2316] changes the repository of the key, and `acme/example` with no key", () =>
    Effect.gen(function* () {
      const { github, remote, git, open, read, readDocs } = yield* acquireTwoRepositories();
      const baseOfExample = yield* git(remote, "rev-parse", "main");
      for (const call of verbCalls(github, "acme/docs")) yield* Effect.promise<unknown>(call);
      assert.deepStrictEqual(yield* read("/issues?state=all"), []);
      assert.strictEqual(yield* git(remote, "for-each-ref", "--format=%(objectname)"), baseOfExample);

      assert.containSubset(yield* readDocs("/issues/1"), {
        state: "closed",
        labels: [{ name: "bug" }],
        assignees: [instanceAccount],
        html_url: "https://github.com/acme/docs/issues/1",
      });
      const change = yield* readDocs("/pulls/2");
      assert.containSubset(change, { mergeable: false, head: { repo: { full_name: "acme/docs" } } });
      assert.strictEqual(yield* git(github.remote("docs"), "log", "-1", "--format=%s", "change"), "More");
      const { check_runs: checks } = yield* readDocs(`/commits/${change.head.sha}/check-runs`);
      assert.containSubset(checks, [{ name: "test", conclusion: "failure" }]);
      assert.containSubset(yield* readDocs("/pulls/2/comments"), [{ body: "A finding" }]);
      assert.deepStrictEqual(github.comments(2, { repository: "acme/docs" }), [
        { author: github.login, body: "A comment" },
      ]);
      assert.containSubset(yield* readDocs("/pulls/3"), { merged: true });
      assert.containSubset(yield* readDocs("/pulls/4"), { state: "closed", merged: false });

      const docsBefore = yield* readDocs("/issues?state=all");
      const inExample = yield* open("change");
      assert.strictEqual(inExample.number, 1);
      assert.containSubset(yield* read("/pulls/1"), { title: "The change", state: "open" });
      assert.deepStrictEqual(yield* readDocs("/issues?state=all"), docsBefore);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2316] gives the two repositories a pull request with the number 1", () =>
    Effect.gen(function* () {
      const { github, ask, open, read, readDocs } = yield* acquireTwoRepositories();
      yield* open("change");
      yield* Effect.promise(() =>
        github.openPullRequest({ title: "The docs", branch: "change", repository: "acme/docs" }),
      );
      assert.containSubset(yield* read("/pulls"), [{ number: 1, title: "The change" }]);
      assert.containSubset(yield* readDocs("/pulls?head=acme:change"), [{ number: 1, title: "The docs" }]);

      yield* Effect.promise(() => github.mergePullRequest(1, { repository: "acme/docs" }));
      const query = "query PullStates($number0: Int!) { pull0: pullRequest(number: $number0) { state } }";
      const stateOf = (name: string) =>
        Effect.map(
          ask("/graphql", {
            method: "POST",
            body: { query, variables: { owner: "acme", name, number0: 1 } },
          }),
          ({ body }) => body.data.repository.pull0.state,
        );
      assert.deepStrictEqual([yield* stateOf("example"), yield* stateOf("docs")], ["OPEN", "MERGED"]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2316] rejects a repository that the fake does not have, for each verb", () =>
    Effect.gen(function* () {
      const { github } = yield* acquireFakeGitHub(makeFakeGitHub);
      for (const call of verbCalls(github, "acme/none"))
        yield* checkRejection<unknown>(call, "The fake GitHub has no repository `acme/none`");
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2316] opens a pull request for a branch that is in the remote", () =>
    Effect.gen(function* () {
      const { github, remote, git, read } = yield* acquireFakeGitHub(makeFakeGitHub);
      const { checkout } = github;
      const openThread = () => github.openPullRequest({ title: "The thread", branch: "thread" });
      yield* git(checkout, "switch", "-c", "thread");
      yield* git(checkout, "push", "origin", "thread");
      yield* checkRejection(openThread, "The branch `thread` has no commit that `main` does not have");

      yield* git(checkout, "commit", "--allow-empty", "-m", "Of the thread");
      yield* git(checkout, "push", "origin", "thread");
      const pushed = yield* git(checkout, "rev-parse", "HEAD");
      const pull = yield* Effect.promise(openThread);
      assert.deepStrictEqual(pull, { number: 1, title: "The thread", head: "thread", headSha: pushed });
      assert.strictEqual((yield* read("/pulls/1")).head.sha, pushed);
      assert.strictEqual(yield* git(remote, "rev-parse", "thread"), pushed);
      yield* checkRejection(openThread, "The branch `thread` has an open pull request to `main` already");
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2316] makes a repository for a client of the API, and its remote takes the first push", () =>
    Effect.gen(function* () {
      const { folder, github, git, ask } = yield* acquireFakeGitHub(makeFakeGitHub);
      const create = (name: string, isPrivate: boolean) =>
        ask("/user/repos", { method: "POST", body: { name, private: isPrivate } });
      assert.deepStrictEqual(yield* create("site", false), {
        status: 201,
        body: {
          name: "site",
          full_name: "cogwork-scenario/site",
          private: false,
          visibility: "public",
          html_url: "https://github.com/cogwork-scenario/site",
          clone_url: "https://github.com/cogwork-scenario/site.git",
          ssh_url: "git@github.com:cogwork-scenario/site.git",
          default_branch: "main",
          owner: { login: "cogwork-scenario" },
        },
      });
      assert.containSubset(yield* create("example", true), {
        status: 201,
        body: { private: true, visibility: "private" },
      });
      const made: ReturnType<FakeGitHub["repositories"]> = [
        { name: "acme/example", visibility: "private" },
        { name: "cogwork-scenario/site", visibility: "public" },
        { name: "cogwork-scenario/example", visibility: "private" },
      ];
      assert.deepStrictEqual(github.repositories(), made);

      const repository = "cogwork-scenario/site";
      const project = `${folder}/projects/example`;
      yield* git(project, "remote", "add", "site", "git@github.com:cogwork-scenario/site.git");
      yield* git(project, "push", "site", "main");
      assert.strictEqual(
        yield* git(github.remote(repository), "log", "--format=%H", "main"),
        yield* git(project, "rev-parse", "HEAD"),
      );
      const pull = yield* Effect.promise(() =>
        github.openPullRequest({ title: "The first change", branch: "first", repository }),
      );
      assert.strictEqual(
        yield* git(github.remote(repository), "log", "-1", "--format=%H|%s", "first"),
        `${pull.headSha}|The first change`,
      );

      assert.deepStrictEqual(yield* create("site", true), {
        status: 422,
        body: {
          message: "Repository creation failed.",
          errors: [
            {
              resource: "Repository",
              code: "custom",
              field: "name",
              message: "name already exists on this account",
            },
          ],
        },
      });
      assert.deepStrictEqual(github.repositories(), made);
      assert.deepStrictEqual(github.unanswered, []);
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});

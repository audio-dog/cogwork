import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { acquireFakeGitHub, checkRejection } from "./acquire-fake-github.ts";
import type { FakeGitHub, FakePerson } from "./fake-github.mjs";
import { makeFakeGitHub } from "./fake-github.mjs";

const api = "/repos/acme/example";
const writeRefusal = "Must have write access to the repository.";

const octocat = { login: "octocat", token: "token-of-octocat" };
const rob: FakePerson = { login: "rob", token: "token-of-rob", permission: "read" };
const asOctocat = { authorization: `Bearer ${octocat.token}` };
const asRob = { authorization: `token ${rob.token}` };

const acquireAccounts = Effect.fn("acquireAccounts")(function* () {
  const setup = yield* acquireFakeGitHub(makeFakeGitHub);
  yield* Effect.promise(() => setup.github.person(octocat));
  yield* Effect.promise(() => setup.github.person(rob));
  return setup;
});

const openIssue = (github: FakeGitHub) => Effect.promise(() => github.openIssue({ title: "An issue" }));

describe("the requests to the fake GitHub", { timeout: 30_000 }, () => {
  it.live("[AS-2325] does the act of a request as the account of its token, and lists each request", () =>
    Effect.gen(function* () {
      const { github, remote, git, ask, read } = yield* acquireAccounts();
      const { number: issue } = yield* openIssue(github);
      const { number: pull } = yield* Effect.promise(() =>
        github.openPullRequest({ title: "The fix", branch: "fix", closes: issue }),
      );
      assert.deepStrictEqual(github.requests(), []);

      const comments = `${api}/issues/${issue}/comments`;
      yield* ask(comments, { method: "POST", body: { body: "From octocat" }, ...asOctocat });
      assert.deepStrictEqual(github.comments(issue), [{ author: octocat.login, body: "From octocat" }]);
      for (const { authorization, status, body } of [
        { ...asOctocat, status: 200, body: { login: octocat.login } },
        { ...asRob, status: 200, body: { login: rob.login } },
        { authorization: "Bearer unknown", status: 401, body: { message: "Bad credentials" } },
        { authorization: "", status: 401, body: { message: "Bad credentials" } },
      ])
        assert.deepStrictEqual(yield* ask("/user?page=1", { authorization }), { status, body });
      yield* ask("//", asOctocat);
      yield* ask(`${api}/pulls/${pull}/merge`, { method: "PUT", ...asOctocat });

      const { token } = octocat;
      const listed = [
        { method: "POST", path: comments, token },
        { method: "GET", path: "/user?page=1", token },
        { method: "GET", path: "/user?page=1", token: rob.token },
        { method: "GET", path: "/user?page=1", token: "unknown" },
        { method: "GET", path: "/user?page=1", token: undefined },
        { method: "GET", path: "//", token },
        { method: "PUT", path: `${api}/pulls/${pull}/merge`, token },
      ];
      assert.deepStrictEqual(github.requests(), listed);
      assert.deepStrictEqual(github.unanswered, ["GET //"]);

      assert.strictEqual(yield* git(remote, "log", "-1", "--format=%an", "main"), octocat.login);
      for (const number of [issue, pull]) {
        const [closed] = yield* read(`/issues/${number}/events`);
        assert.containSubset(closed, { event: "closed", actor: { login: octocat.login } });
      }
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] refuses each change of an account with the permission `read` but a comment", () =>
    Effect.gen(function* () {
      const { github, ask, read, open } = yield* acquireAccounts();
      const { number: issue } = yield* openIssue(github);
      const { number: pull } = yield* open("change");
      const graphql = (query: string) =>
        ask("/graphql", {
          method: "POST",
          body: { query, variables: { owner: "acme", name: "example", number0: pull } },
          ...asRob,
        });

      const forbidden = { status: 403, body: { message: writeRefusal } };
      for (const { method, path } of [
        { method: "POST", path: `${api}/issues/${issue}/labels` },
        { method: "PUT", path: `${api}/pulls/${pull}/merge` },
        { method: "PATCH", path: api },
      ])
        assert.deepStrictEqual(yield* ask(path, { method, body: { labels: ["bug"] }, ...asRob }), forbidden);
      assert.deepStrictEqual((yield* read(`/issues/${issue}`)).labels, []);
      assert.strictEqual((yield* read(`/pulls/${pull}`)).state, "open");
      assert.deepStrictEqual(
        yield* graphql("mutation Close($id: ID!) { closeIssue(input: { issueId: $id }) }"),
        {
          status: 200,
          body: { errors: [{ type: "FORBIDDEN", message: writeRefusal }] },
        },
      );
      assert.deepStrictEqual(github.unanswered, []);

      const comment = { method: "POST", body: { body: "From rob" }, ...asRob };
      assert.strictEqual((yield* ask(`${api}/issues/${issue}/comments`, comment)).status, 201);
      assert.deepStrictEqual(github.comments(issue), [{ author: rob.login, body: "From rob" }]);
      const states = "query PullStates($number0: Int!) { pull0: pullRequest(number: $number0) { state } }";
      const answered = yield* graphql(states);
      assert.strictEqual(answered.status, 200);
      assert.containSubset(answered.body, { data: { repository: { pull0: { state: "OPEN" } } } });

      const openToReaders = [
        { path: `${api}/issues`, body: { title: "From rob" } },
        {
          path: "/graphql",
          body: { query: "mutation Add($id: ID!) { addComment(input: {}) }", variables: {} },
        },
      ];
      for (const { path, body } of openToReaders)
        assert.strictEqual((yield* ask(path, { method: "POST", body, ...asRob })).status, 404);
      assert.deepStrictEqual(
        github.unanswered,
        openToReaders.map(({ path }) => `POST ${path}`),
      );
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] makes a repository of the account of the token, which that account can change", () =>
    Effect.gen(function* () {
      const { folder, github, ask } = yield* acquireAccounts();
      const create = { method: "POST", body: { name: "my-app" } };
      yield* ask("/user/repos", { ...create, ...asOctocat });
      yield* ask("/user/repos", { ...create, ...asRob });
      assert.deepStrictEqual(
        github.repositories().map(({ name }) => name),
        ["acme/example", "octocat/my-app", "rob/my-app"],
      );
      assert.strictEqual(github.remote("octocat/my-app"), `${folder}/github/octocat/my-app.git`);

      const label = { method: "POST", body: { labels: ["bug"] }, ...asRob };
      const statusOf = (repository: string) =>
        Effect.map(ask(`/repos/${repository}/issues/1/labels`, label), ({ status }) => status);
      assert.deepStrictEqual([yield* statusOf("rob/my-app"), yield* statusOf("octocat/my-app")], [404, 403]);
      const close = {
        query: "mutation Close($owner: String!) { closeIssue(input: {}) }",
        variables: { owner: rob.login, name: "my-app" },
      };
      assert.strictEqual((yield* ask("/graphql", { method: "POST", body: close, ...asRob })).status, 404);
      yield* Effect.promise(() =>
        github.openIssue({ title: "Of rob", by: rob.login, repository: "rob/my-app" }),
      );
      assert.strictEqual((yield* ask("/repos/rob/my-app/issues/1")).body.author_association, "OWNER");
      const permissionIn = (repository: string) =>
        Effect.map(ask(`/repos/${repository}/collaborators/rob/permission`), ({ body }) => body.permission);
      assert.deepStrictEqual(
        [yield* permissionIn("rob/my-app"), yield* permissionIn("octocat/my-app")],
        ["write", "read"],
      );

      for (const { token, holder } of [
        { token: octocat.token, holder: octocat.login },
        { token: github.token, holder: github.login },
      ])
        yield* checkRejection(
          () => github.person({ login: "eve", token }),
          `The account \`${holder}\` has the token of \`eve\` already`,
        );
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] gives the log of a failed check as the log of a job of GitHub Actions", () =>
    Effect.gen(function* () {
      const { github, ask, read, open } = yield* acquireFakeGitHub(makeFakeGitHub);
      const { number, headSha } = yield* open("change");
      github.failCheck(number, { name: "test", log: "line 1" });
      github.failCheck(number, { name: "silent", log: "" });
      github.failCheck(number, { name: "external" });
      const { check_runs: runs } = yield* read(`/commits/${headSha}/check-runs`);
      const [test, silent, external] = runs;
      assert.deepStrictEqual(test.app, { slug: "github-actions" });
      assert.notProperty(external, "app");
      const logOf = (id: number) => ask(`${api}/actions/jobs/${id}/logs`);
      assert.deepStrictEqual(yield* logOf(test.id), { status: 200, body: "line 1" });
      assert.deepStrictEqual(yield* logOf(silent.id), { status: 200, body: "" });
      assert.strictEqual((yield* logOf(external.id)).status, 404);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] gives an issue and a pull request the number of the call", () =>
    Effect.gen(function* () {
      const { github, open } = yield* acquireFakeGitHub(makeFakeGitHub);
      const title = "An issue";
      const given = yield* Effect.promise(() => github.openIssue({ number: 12, title }));
      assert.strictEqual(given.number, 12);
      assert.strictEqual((yield* open("next")).number, 13);
      const pull = yield* Effect.promise(() => github.openPullRequest({ number: 5, title, branch: "low" }));
      assert.strictEqual(pull.number, 5);
      assert.strictEqual((yield* openIssue(github)).number, 14);

      const inUse = "The fake GitHub has an issue or pull request #12 already";
      yield* checkRejection(() => github.openIssue({ number: 12, title }), inUse);
      yield* checkRejection(() => github.openPullRequest({ number: 12, title, branch: "no" }), inUse);
      for (const number of [0, 1.5])
        yield* checkRejection(
          () => github.openIssue({ number, title }),
          `An issue or a pull request cannot have the number ${number}`,
        );
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});

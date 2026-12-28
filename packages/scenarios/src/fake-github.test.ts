import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, FileSystem } from "effect";

import { acquireFakeNetwork } from "./acquire-fake-network.ts";
import { clockFileOf, writeOffset } from "./clock.mjs";
import { makeFakeGitHub } from "./fake-github.mjs";
import { gitOf } from "./instance-git.mjs";
import { sendRequests } from "./proxy-requests.mjs";
import { rejectionOf } from "./rejection-of.ts";

const acquireFakeGitHub = Effect.fn("acquireFakeGitHub")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* fs.makeTempDirectoryScoped();
  const home = `${folder}/home`;
  yield* fs.makeDirectory(home);
  writeOffset(clockFileOf(folder), 0);
  const github = yield* Effect.promise(() => makeFakeGitHub(folder, home));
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
  return { folder, home, github, send };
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
      const { folder, home, github } = yield* acquireFakeGitHub();
      const { checkout } = github;
      const remote = `${folder}/github/acme/example.git`;
      const git = (...args: Parameters<ReturnType<typeof gitOf>>) =>
        Effect.promise(() => gitOf(home)(...args));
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
});

import { assert } from "@effect/vitest";
import { Effect, FileSystem } from "effect";

import { clockFileOf, writeOffset } from "./clock.mjs";
import type { FakeGitHub } from "./fake-github.mjs";
import { askHost } from "./fake-http-probe.mjs";
import { gitOf } from "./instance-git.mjs";
import { rejectionOf } from "./rejection-of.ts";

type Make = (root: string, home: string) => Promise<FakeGitHub>;

/** The fake GitHub with no app and no proxy: `ask` sends a request to it in this process. */
export const acquireFakeGitHub = Effect.fn("acquireFakeGitHub")(function* (make: Make) {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* fs.makeTempDirectoryScoped();
  const home = `${folder}/home`;
  yield* fs.makeDirectory(home);
  writeOffset(clockFileOf(folder), 0);
  const github = yield* Effect.promise(() => make(folder, home));
  const remote = `${folder}/github/acme/example.git`;
  const git = (...args: Parameters<ReturnType<typeof gitOf>>) => Effect.promise(() => gitOf(home)(...args));
  const ask = (path: string, options: { method?: string; body?: unknown; authorization?: string } = {}) =>
    Effect.promise(() =>
      askHost(github.handle, { path, authorization: `Bearer ${github.token}`, ...options }),
    );
  const open = (branch: string) =>
    Effect.promise(() => github.openPullRequest({ title: `The ${branch}`, branch }));
  const read = (path: string) => Effect.map(ask(`/repos/acme/example${path}`), ({ body }) => body);
  return { folder, github, remote, git, ask, read, open };
});

export const instanceAccount = { login: "cogwork-scenario", type: "User" };
export const writer = { login: "ada", type: "User" };
export const reader = { login: "rob", type: "User" };
export const bot = { login: "lint[bot]", type: "Bot" };

export const addPeople = Effect.fn("addPeople")(function* (github: FakeGitHub) {
  yield* Effect.promise(() => github.person({ login: writer.login }));
  yield* Effect.promise(() => github.person({ login: reader.login, permission: "read" }));
  yield* Effect.promise(() => github.person({ login: bot.login, type: "Bot" }));
});

export const acquirePeople = Effect.fn("acquirePeople")(function* (make: Make) {
  const setup = yield* acquireFakeGitHub(make);
  yield* addPeople(setup.github);
  return setup;
});

export const checkRejection = <A>(start: () => Promise<A>, message: string) =>
  Effect.map(rejectionOf(start), (error) => assert.propertyVal(error, "message", message));

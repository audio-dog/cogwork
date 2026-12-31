import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import { Effect } from "effect";

import { acquireFolder } from "./live-folder.ts";
import {
  connectThrough,
  filesIn,
  linkTarget,
  prepareLiveInstance,
  readText,
  stubAppBuild,
} from "./live-probe.mjs";

const signIn = ".codex/auth.json";

const personFiles = {
  [signIn]: "{}",
  ".codex/config.toml": "",
  ".gitconfig": "[user]\n\tname = The person\n",
  ".claude/settings.json": "{}",
};

const prepare = (home: string) =>
  Effect.promise(() =>
    prepareLiveInstance({
      name: "codex",
      label: "Codex",
      cli: "codex",
      cliPath: "/usr/bin/false",
      cliVersion: "codex-cli 1.0.0",
      home,
      signIn: [signIn],
      hosts: ["localhost"],
      variables: {},
    }),
  );

const acquireInstance = Effect.fn("acquireInstance")(function* (home: string) {
  vi.stubEnv("COGWORK_SCENARIO_APP_DIR", yield* acquireFolder(stubAppBuild));
  return yield* Effect.acquireRelease(prepare(home), ({ remove }) => Effect.promise(() => remove()));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("the instance of a live run", () => {
  it.live(
    "has an empty home with only the sign-in and the fake GitHub, not the home of the person [LJ-01]",
    () =>
      Effect.gen(function* () {
        const personHome = yield* acquireFolder(personFiles);
        const { folder, launch } = yield* acquireInstance(personHome);
        const home = `${folder}/home`;

        assert.strictEqual(launch.env.HOME, home);
        assert.deepStrictEqual(yield* Effect.promise(() => filesIn(home)), [signIn, ".gitconfig"]);
        assert.strictEqual(
          yield* Effect.promise(() => linkTarget(`${home}/${signIn}`)),
          `${personHome}/${signIn}`,
        );
        const gitConfig = yield* Effect.promise(() => readText(`${home}/.gitconfig`));
        assert.include(gitConfig, `[url "${folder}/github/"]\n\tinsteadOf = https://github.com/`);
        assert.notInclude(gitConfig, "The person");
      }),
  );

  it.live("reaches a host of the model through its proxy, and no other host [LJ-05]", () =>
    Effect.gen(function* () {
      const { launch, network } = yield* acquireInstance(yield* acquireFolder(personFiles));
      const connect = (address: string) =>
        Effect.promise(() => connectThrough(String(launch.env.HTTPS_PROXY), address));

      assert.strictEqual(yield* connect("localhost:443"), 200);
      assert.strictEqual(yield* connect("other.example:443"), 403);
      assert.deepStrictEqual(network.refused, ["CONNECT other.example:443"]);
    }),
  );
});

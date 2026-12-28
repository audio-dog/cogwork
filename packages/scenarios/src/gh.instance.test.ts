import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import { startCommand } from "./abilities/command.mjs";
import type { GhOptions, GhVerbs } from "./abilities/gh.mjs";
import type { ProgramsVerbs } from "./abilities/programs.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { checkRejection } from "./acquire-fake-github.ts";
import { daemonEnvironment } from "./daemon-environment.mjs";
import { askHost } from "./fake-http-probe.mjs";
import { foldersWith } from "./folders-with.ts";
import type { Cogwork, CogworkOptions } from "./start-cogwork.mjs";

const noLogin = "You are not logged into any GitHub hosts. To log in, run: gh auth login\n";
const statusAsJson = ["auth", "status", "--json", "hosts"];
const decodeJson = Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Unknown));

const acquire = (options: CogworkOptions & GhOptions) => acquireCogwork<GhVerbs & ProgramsVerbs>(options);

const readGh = Effect.fn("readGh")(function* ({ dataFolder, homeFolder, send }: Cogwork) {
  yield* Effect.promise(() => send("GetStatus"));
  // The script of `NODE_OPTIONS` writes the ID of its process as the ID of the daemon. The daemon gives it to no program.
  const { NODE_OPTIONS: _, ...env } = yield* Effect.promise(() => daemonEnvironment(dataFolder));
  const run = Effect.fn("run")(function* (args: ReadonlyArray<string>) {
    const command = startCommand("gh", args, { cwd: "/", env });
    const exitCode = yield* Effect.promise(() => command.exitCode);
    return { exitCode, output: command.output(), errors: command.errors() };
  });
  const checkRun = Effect.fn("checkRun")(function* (
    args: ReadonlyArray<string>,
    expected: { exitCode?: number; output?: string; errors?: string },
  ) {
    assert.deepStrictEqual(yield* run(args), { exitCode: 0, output: "", errors: "", ...expected });
  });
  return {
    run,
    checkRun,
    folders: env.PATH?.split(":") ?? [],
    hostsFile: `${homeFolder}/.config/gh/hosts.yml`,
  };
});

describe("the `gh` of an instance", () => {
  it.live("[AS-2349] has the account of the fake GitHub, and changes its state while the app runs", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({});
      const { github, gh, instanceFolder, program } = cogwork;
      const { run, checkRun, folders, hostsFile } = yield* readGh(cogwork);
      assert.deepStrictEqual(yield* foldersWith(folders, "gh"), [`${instanceFolder}/bin`]);
      yield* checkRun(["--version"], {
        output: "gh version 2.101.0 (2026-09-15)\nhttps://github.com/cli/cli/releases/tag/v2.101.0\n",
      });
      yield* checkRun(["auth", "status"], {
        output: [
          "github.com",
          `  ✓ Logged in to github.com account cogwork-scenario (${hostsFile})`,
          "  - Active account: true",
          "  - Git operations protocol: https",
          "  - Token: ********",
          "",
        ].join("\n"),
      });
      yield* checkRun(["auth", "token"], { output: `${github.token}\n` });

      const token = "token-of-octocat";
      yield* Effect.promise(() => github.person({ login: "octocat", token }));
      const other = { name: "other", token: "t2", valid: false };
      const listed = { host: "github.com", tokenSource: hostsFile, gitProtocol: "https" };
      const listedOctocat = {
        ...listed,
        state: "success",
        active: true,
        login: "octocat",
        scopes: "repo, read:org, workflow",
      };
      const listedOther = { ...listed, state: "error", active: false, login: "other" };
      for (const reason of [{ error: "token expired" }, {}]) {
        yield* Effect.promise(() =>
          gh({
            logins: [
              { name: "octocat", token },
              { ...other, ...reason },
            ],
          }),
        );
        const { output, ...status } = yield* run(statusAsJson);
        assert.deepStrictEqual(status, { exitCode: 0, errors: "" });
        assert.deepStrictEqual(yield* decodeJson(output), {
          hosts: { "github.com": [listedOctocat, { ...listedOther, ...reason }] },
        });
      }

      const { output } = yield* run(["auth", "token", "--hostname", "github.com", "--user", "octocat"]);
      assert.strictEqual(output, `${token}\n`);
      const { body } = yield* Effect.promise(() =>
        askHost(github.handle, { path: "/user", authorization: `Bearer ${output.trim()}` }),
      );
      assert.propertyVal(body, "login", "octocat");
      yield* checkRun(["auth", "token", "--user", "nobody"], {
        exitCode: 1,
        errors: "no oauth token found for github.com account nobody\n",
      });
      yield* checkRun([...statusAsJson, "--jq", "."], {
        exitCode: 1,
        errors: "The `gh` of the fixture does not answer the command `gh auth status --json hosts --jq .`.\n",
      });

      yield* Effect.promise(() => gh({ logins: [] }));
      yield* checkRun(["auth", "status"], { exitCode: 1, errors: noLogin });
      yield* checkRun(statusAsJson, { output: '{"hosts":{}}\n', errors: noLogin });
      yield* checkRun(["auth", "token"], {
        exitCode: 1,
        errors: "no oauth token found for github.com\n",
      });

      yield* Effect.promise(() => gh({ output: "unexpected" }));
      yield* checkRun(["auth", "status"], { output: "unexpected" });
      yield* checkRun(statusAsJson, { output: "unexpected" });
      yield* Effect.promise(() => gh({ output: null }));
      yield* checkRun(["auth", "status"], { exitCode: 1, errors: noLogin });

      yield* Effect.promise(() => program("gh", false));
      assert.deepStrictEqual(yield* foldersWith(folders, "gh"), []);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2349] starts with the state of the option `gh`, and selects a login by its host", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({
        gh: {
          version: "2.40.1",
          logins: [
            { name: "octocat", token: "t1" },
            { name: "hubot", token: "t2", active: true },
            { host: "example.com", name: "ada", token: "t3", valid: false, error: "token expired" },
          ],
        },
      });
      const { run, checkRun, hostsFile } = yield* readGh(cogwork);
      assert.match((yield* run(["--version"])).output, /^gh version 2\.40\.1 /);
      yield* checkRun(["auth", "token"], { output: "t2\n" });
      yield* checkRun(["auth", "token", "-h", "example.com"], { output: "t3\n" });

      const failed = [
        "example.com",
        `  X Failed to log in to example.com account ada (${hostsFile})`,
        "  - Active account: true",
        "  - token expired",
        "",
      ].join("\n");
      yield* checkRun(["auth", "status", "--hostname", "example.com"], { exitCode: 1, errors: failed });
      const { errors, ...status } = yield* run(["auth", "status"]);
      assert.deepStrictEqual(status, { exitCode: 1, output: "" });
      assert.include(errors, `  ✓ Logged in to github.com account octocat (${hostsFile})`);
      assert.include(errors, failed);

      const twoActive = ["ada", "bob"].map((name) => ({ name, token: name, active: true }));
      yield* checkRejection(
        () => cogwork.gh({ logins: twoActive }),
        "The host github.com has more than one active login: ada, bob.",
      );
      yield* checkRun(["auth", "token"], { output: "t2\n" });
    }),
  );
});

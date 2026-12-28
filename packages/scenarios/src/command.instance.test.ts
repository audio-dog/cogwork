import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { CommandHandle, CommandOptions, CommandVerbs } from "./abilities/command.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import {
  callWithNoList,
  echoProgram,
  leavingProgram,
  packageFolder,
  parentProgram,
  printedValue,
  questionProgram,
  resultOf,
  startedProcesses,
  startNode,
  uptimeOf,
  waitForProcessEnd,
  waitForStatus,
  waitForText,
} from "./command-probe.mjs";
import {
  type PreparedCommandVerbs,
  processesLeft,
  removeFolder,
  writeAbilityFolder,
} from "./start-cogwork-probe.mjs";
import type { Cogwork } from "./start-cogwork.mjs";

type CommandCogwork = Cogwork & CommandVerbs;

const noDaemon = "daemon: needs a daemon";

const run = ({ command }: CommandVerbs, args: ReadonlyArray<string>, options?: CommandOptions) =>
  Effect.promise(() => resultOf(command(args, options)));

const exitCodeOf = ({ exitCode }: CommandHandle) => Effect.promise(() => exitCode);

const startProgram = (...options: Parameters<typeof startNode>) =>
  Effect.promise(() => startNode(...options));

const acquireProgram = (...options: Parameters<typeof startNode>) =>
  Effect.acquireRelease(startProgram(...options), ({ end }) => Effect.promise(end));

const checkRunningApp = Effect.fn("checkRunningApp")(function* (cogwork: CommandCogwork) {
  // The window can load before the daemon listens, and this call waits for the daemon.
  yield* Effect.promise(() => cogwork.send("GetStatus"));
  const status = yield* run(cogwork, ["status"]);
  assert.strictEqual(status.exitCode, 0);
  assert.match(status.firstLine, /^daemon: .*uptime/);
  const usage = yield* run(cogwork, []);
  assert.strictEqual(usage.exitCode, 0);
  assert.include(usage.output, "USAGE");

  const watch = cogwork.command(["watch"]);
  yield* Effect.promise(() => waitForText(watch.output, "scheduler: "));
  watch.interrupt();
  assert.strictEqual(yield* exitCodeOf(watch), 130);
});

const checkRefusals = (cogwork: CommandVerbs) => {
  assert.throws(() => callWithNoList(cogwork), "`args` is a list of texts");
  assert.throws(
    () => cogwork.command(["status"], { cwd: "/nonexistent" }),
    '`cwd` is the absolute path of a folder that exists. It is "/nonexistent".',
  );
};

const checkDaemonIdStays = Effect.fn("checkDaemonIdStays")(function* ({ send, stopDaemon }: Cogwork) {
  const before = yield* Effect.promise(() => send("GetStatus"));
  yield* Effect.promise(() => stopDaemon());
  const after = yield* Effect.promise(() => send("GetStatus"));
  assert.isAbove(after.startedAtMillis, before.startedAtMillis);
});

const checkNoDaemon = Effect.fn("checkNoDaemon")(function* (cogwork: CommandCogwork) {
  // The second call shows that the first one started no daemon.
  for (const call of ["first", "second"]) {
    assert.include(yield* run(cogwork, ["status"]), { exitCode: 0, firstLine: noDaemon }, call);
  }
  const otherFolder = { COGWORK_HOME: `${cogwork.instanceFolder}/scenario/other-data` };
  assert.strictEqual((yield* run(cogwork, ["status"], { env: otherFolder })).exitCode, 1);
});

const checkDaemonCommand = Effect.fn("checkDaemonCommand")(function* (cogwork: CommandCogwork) {
  const daemon = cogwork.command(["daemon"]);
  yield* Effect.promise(() => waitForStatus(cogwork, (line) => uptimeOf(line) >= 0));
  yield* Effect.promise(() => cogwork.moveClock({ minutes: 61 }));
  yield* Effect.promise(() => waitForStatus(cogwork, (line) => uptimeOf(line) >= 3660));
  daemon.interrupt();
  yield* exitCodeOf(daemon);
  assert.strictEqual((yield* run(cogwork, ["status"])).firstLine, noDaemon);
});

const writeAbilities = () => Effect.promise(() => writeAbilityFolder(["prepared-command.mjs"]));

const acquireAbilityFolder = () =>
  Effect.acquireRelease(writeAbilities(), (folder) => Effect.promise(() => removeFolder(folder)));

const checkPreparedCommand = (cogwork: Cogwork & PreparedCommandVerbs) => {
  const { exitCode, output, environment } = cogwork.preparedCommand();
  assert.strictEqual(exitCode, 0);
  assert.include(output, "USAGE");
  assert.include(environment, {
    COGWORK_HOME: cogwork.dataFolder,
    HOME: cogwork.homeFolder,
    HTTPS_PROXY: "http://127.0.0.1:1",
  });
};

const leaveWatchOpen = Effect.fn("leaveWatchOpen")(function* (abilityFolder: string) {
  const cogwork = yield* acquireCogwork<CommandVerbs & PreparedCommandVerbs>({ abilityFolder });
  checkPreparedCommand(cogwork);
  const before = yield* Effect.promise(startedProcesses);
  const watch = cogwork.command(["watch"]);
  yield* Effect.promise(() => waitForText(watch.output, "scheduler: "));
  const started = yield* Effect.promise(startedProcesses);
  return { watch, processes: started.filter((id) => !before.includes(id)) };
}, Effect.scoped);

describe("the command `cogwork` of an instance", () => {
  it.live("[AS-2337] runs while the app runs, and after `quit` with no daemon or with its own", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork<CommandVerbs>();
      yield* checkRunningApp(cogwork);
      checkRefusals(cogwork);
      yield* checkDaemonIdStays(cogwork);
      yield* Effect.promise(() => cogwork.quit());
      yield* checkNoDaemon(cogwork);
      yield* checkDaemonCommand(cogwork);
    }),
  );

  it.live("[AS-2337] runs before the first start of the app, and ends with the instance", () =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireAbilityFolder();
      const { watch, processes } = yield* leaveWatchOpen(abilityFolder);
      // An open command also ends by itself, with an error, when the instance folder is gone.
      assert.isNull(yield* exitCodeOf(watch));
      assert.strictEqual(watch.signal, "SIGKILL");
      // `tsx` starts the CLI in a second process.
      assert.isAtLeast(processes.length, 2);
      assert.deepStrictEqual(yield* Effect.promise(() => processesLeft(processes)), []);
    }),
  );

  it.live("[AS-2337] gives a program its folder, its variables, its input and each answer", () =>
    Effect.gen(function* () {
      const program = yield* acquireProgram(echoProgram, { env: { VALUE: "given" }, input: "first\n" });
      yield* Effect.promise(() => waitForText(program.errors, "read first"));
      assert.deepStrictEqual(printedValue(program), {
        cwd: packageFolder,
        value: "given",
        home: "none",
      });
      program.answer("end");
      assert.strictEqual(yield* exitCodeOf(program), 3);
      assert.strictEqual(program.errors(), "read first\nread end\n");
      assert.isNull(program.signal);
    }),
  );

  it.live("[AS-2337] ends a program and the process that it started", () =>
    Effect.gen(function* () {
      const program = yield* acquireProgram(parentProgram);
      yield* Effect.promise(() => waitForText(program.output, "\n"));
      yield* Effect.promise(() => program.end());
      yield* Effect.promise(() => waitForProcessEnd(printedValue(program)));
      assert.strictEqual(program.signal, "SIGKILL");
    }),
  );

  it.live("[AS-2337] ends an open program when the process of the test ends early", () =>
    Effect.gen(function* () {
      const program = yield* acquireProgram(leavingProgram);
      assert.strictEqual(yield* exitCodeOf(program), 0);
      yield* Effect.promise(() => waitForProcessEnd(printedValue(program)));
    }),
  );

  it.live("[AS-2337] answers a question of `effect/cli/Prompt`", () =>
    Effect.gen(function* () {
      const program = yield* acquireProgram(questionProgram);
      yield* Effect.promise(() => waitForText(program.output, "Go on?"));
      program.answer("y");
      assert.strictEqual(yield* exitCodeOf(program), 0);
      assert.include(program.output(), "goes on: true");
    }),
  );
});

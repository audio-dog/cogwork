import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { ProgramCall, SystemCall } from "./abilities/system-calls.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import type { Instance } from "./instance.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { readMainProcess } from "./start-cogwork-probe.mjs";
import { applicationOf, type Cogwork, startCogwork } from "./start-cogwork.mjs";
import {
  actInMainProcess,
  actInWindow,
  makeOtherCalls,
  makeProbePrograms,
  readMachine,
  readOpenAtLogin,
  readPermissions,
  runCaffeinateForProcess,
  startProgram,
  writeTextAndHtml,
  written,
} from "./system-calls-probe.mjs";
import { waitUntil } from "./wait-until.mjs";

const machineOf = (cogwork: Cogwork) => Effect.promise(() => readMachine(applicationOf(cogwork)));

const systemCalls = (cogwork: Cogwork) => Effect.promise(() => cogwork.systemCalls());

const withoutClick = (entry: SystemCall) => {
  if (entry.kind !== "notification") return entry;
  const { click: _click, ...values } = entry;
  return values;
};

const clickNotification = (cogwork: Cogwork) =>
  cogwork
    .systemCalls()
    .then((entries) => entries.find((entry) => entry.kind === "notification"))
    .then((entry) => entry?.click());

const windowEntries: ReadonlyArray<object> = [
  { kind: "openExternal", url: "https://example.com/" },
  { kind: "clipboard", text: written.text },
  { kind: "notification", title: "The title", body: "The body" },
];

const checkWindow = Effect.fn("checkWindow")(function* (cogwork: Cogwork) {
  const statuses = yield* Effect.promise(() => actInWindow(cogwork.window));
  assert.deepStrictEqual(statuses, ["ready", "ready"]);
  assert.deepStrictEqual<ReadonlyArray<object>>(
    (yield* systemCalls(cogwork)).map(withoutClick),
    windowEntries,
  );
  assert.deepStrictEqual(yield* Effect.promise(() => readPermissions(cogwork.window)), [
    "granted",
    "granted",
  ]);
});

const checkClick = Effect.fn("checkClick")(function* (cogwork: Cogwork) {
  yield* Effect.promise(() => cogwork.closeWindow());
  assert.isFalse(yield* Effect.promise(() => cogwork.windowShows()));
  yield* Effect.promise(() => clickNotification(cogwork));
  yield* Effect.promise(() =>
    waitUntil(cogwork.windowShows, "10 seconds", "The click did not show the window"),
  );
});

const checkMainProcess = Effect.fn("checkMainProcess")(function* (cogwork: Cogwork) {
  const { openAtLogin, png } = yield* Effect.promise(() => actInMainProcess(applicationOf(cogwork)));
  assert.deepStrictEqual(openAtLogin, [false, true]);
  yield* Effect.promise(() => writeTextAndHtml(cogwork.window));
  const entries = (yield* systemCalls(cogwork)).slice(windowEntries.length);
  assert.deepStrictEqual(entries, [
    { kind: "badge", count: 3 },
    { kind: "loginItem", openAtLogin: true },
    { kind: "clipboard", image: { type: "image/png", bytes: Buffer.from(png, "base64") } },
    { kind: "clipboard", text: written.text, html: written.html, types: ["text/plain", "text/html"] },
  ]);
});

const checkOtherCalls = Effect.fn("checkOtherCalls")(function* (cogwork: Cogwork) {
  const listed = (yield* systemCalls(cogwork)).length;
  assert.strictEqual(yield* Effect.promise(() => makeOtherCalls(applicationOf(cogwork))), "");
  assert.deepStrictEqual((yield* systemCalls(cogwork)).slice(listed), [
    { kind: "openPath", path: "/nonexistent/a file.md" },
    { kind: "showItemInFolder", path: "/nonexistent/a folder" },
    { kind: "clipboard", text: written.text },
    { kind: "clipboard", text: written.text, html: written.html, types: ["text/plain", "text/html"] },
  ]);
});

const checkRestart = Effect.fn("checkRestart")(function* (cogwork: Cogwork) {
  const before = (yield* systemCalls(cogwork)).map(withoutClick);
  yield* Effect.promise(() => cogwork.restart());
  assert.isTrue(yield* Effect.promise(() => readOpenAtLogin(applicationOf(cogwork))));
  assert.propertyVal(
    yield* rejectionOf(() => clickNotification(cogwork)),
    "message",
    'The notification "The title" is of an earlier run of the app.',
  );
  yield* Effect.promise(() => writeTextAndHtml(cogwork.window));
  assert.deepStrictEqual((yield* systemCalls(cogwork)).map(withoutClick), [...before, before.at(-1)]);
});

const programEntries = (program: string, args: ReadonlyArray<string>): Array<ProgramCall> => [
  { kind: "program", program, event: "start", args, cwd: "/" },
  { kind: "program", program, event: "end", args, cwd: "/" },
];

const waitForEntries = (cogwork: Cogwork, count: number) =>
  waitUntil(
    () => cogwork.systemCalls().then(({ length }) => length >= count),
    "10 seconds",
    `The list did not get ${count} entries`,
  );

const checkCaffeinate = Effect.fn("checkCaffeinate")(function* (cogwork: Cogwork, env: NodeJS.ProcessEnv) {
  const { child, ended } = startProgram(env, "caffeinate", ["-i"]);
  yield* Effect.promise(() => waitForEntries(cogwork, 1));
  child.kill();
  assert.propertyVal(yield* Effect.promise(() => ended), "signal", "SIGTERM");
  assert.deepStrictEqual(yield* systemCalls(cogwork), programEntries("caffeinate", ["-i"]));

  const forProcess = yield* Effect.promise(() =>
    runCaffeinateForProcess(env, () => waitForEntries(cogwork, 3)),
  );
  assert.include(forProcess, { ranWithProcess: true, exitCode: 0 });
  assert.deepStrictEqual(
    (yield* systemCalls(cogwork)).slice(2),
    programEntries("caffeinate", forProcess.args),
  );
});

const checkOtherPrograms = Effect.fn("checkOtherPrograms")(function* (
  cogwork: Cogwork,
  instance: Instance,
  env: NodeJS.ProcessEnv,
) {
  const listed = (yield* systemCalls(cogwork)).length;
  const run = (command: string, args: ReadonlyArray<string>) =>
    Effect.promise(() => startProgram(env, command, args).ended);
  const inhibitArgs = ["--what=sleep", "sh", "-c", "echo held"];
  assert.include(yield* run("systemd-inhibit", inhibitArgs), { output: "held\n", exitCode: 0 });
  yield* Effect.promise(() => makeProbePrograms(instance));
  assert.include(yield* run("probe-editor", ["a file.md"]), { output: "", exitCode: 0 });
  assert.include(yield* run("probe-work", ["first", "second"]), { output: "first\n", exitCode: 3 });
  assert.deepStrictEqual<ReadonlyArray<object>>((yield* systemCalls(cogwork)).slice(listed), [
    ...programEntries("systemd-inhibit", inhibitArgs),
    { kind: "editor", program: "probe-editor", args: ["a file.md"], cwd: "/" },
    ...programEntries("probe-work", ["first", "second"]),
  ]);
});

// `startProgram` also sends SIGTERM, after 30 seconds. The command ends by itself before that.
const commandWithTrap = "trap 'echo ended; kill $!; exit' TERM; sleep 20 > /dev/null & wait";

const startInstance = () => Effect.promise(() => startCogwork());

const checkPrograms = Effect.fn("checkPrograms")(function* () {
  const { cogwork, instance } = yield* Effect.acquireRelease(startInstance(), ({ stop }) =>
    Effect.promise(() => stop()),
  );
  const { environment } = yield* Effect.promise(() => readMainProcess(applicationOf(cogwork)));
  yield* checkCaffeinate(cogwork, environment);
  yield* checkOtherPrograms(cogwork, instance, environment);
  const listed = (yield* systemCalls(cogwork)).length;
  const last = startProgram(environment, "systemd-inhibit", ["sh", "-c", commandWithTrap]);
  yield* Effect.promise(() => waitForEntries(cogwork, listed + 1));
  return last;
});

describe("the calls of an instance that leave the window", () => {
  it.live("[AS-2321] lists each call of the window and of the main process, and changes no machine", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      const { openAtLogin } = yield* machineOf(cogwork);
      yield* checkWindow(cogwork);
      yield* checkClick(cogwork);
      yield* checkMainProcess(cogwork);
      yield* checkOtherCalls(cogwork);
      yield* checkRestart(cogwork);
      assert.deepStrictEqual(yield* machineOf(cogwork), { openAtLogin, clipboardHasWritten: false });
    }),
  );

  it.live("[AS-2321] lists the programs of the fixture, and ends one that runs at the end", () =>
    Effect.gen(function* () {
      const { ended } = yield* checkPrograms().pipe(Effect.scoped);
      assert.include(yield* Effect.promise(() => ended), { output: "ended\n", signal: "SIGTERM" });
    }),
  );
});

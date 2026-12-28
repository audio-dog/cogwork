import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { acquireCogwork } from "./acquire-cogwork.ts";
import { sendRequests } from "./proxy-requests.mjs";
import {
  exists,
  liveHarness,
  probeHost,
  type ProbeVerbs,
  processesLeft,
  processTree,
  readEvents,
  readMainProcess,
  removeFolder,
  scriptsBeforeProbe,
  writeAbilityFolder,
} from "./start-cogwork-probe.mjs";
import { applicationOf } from "./start-cogwork.mjs";

type AbilityFiles = Parameters<typeof writeAbilityFolder>[0];

const writeAbilities = (names: AbilityFiles) => Effect.promise(() => writeAbilityFolder(names));

const acquireAbilityFolder = (names: AbilityFiles) =>
  Effect.acquireRelease(writeAbilities(names), (folder) => Effect.promise(() => removeFolder(folder)));

const checkRunningInstance = Effect.fn("checkRunningInstance")(function* (abilityFolder: string) {
  const cogwork = yield* acquireCogwork<ProbeVerbs>({ abilityFolder });
  const { pid, environment } = yield* Effect.promise(() => readMainProcess(applicationOf(cogwork)));
  const processes = yield* Effect.promise(() => processTree(pid));
  assert.isAbove(processes.length, 1);
  assert.strictEqual(yield* Effect.promise(() => cogwork.window.title()), "cogwork");
  assert.isTrue(yield* Effect.promise(() => exists(cogwork.dataFolder)));

  assert.strictEqual(environment.COGWORK_PROBE, "prepared");
  assert.deepStrictEqual(cogwork.probeHosts(), [probeHost]);
  assert.deepStrictEqual(
    yield* Effect.promise(() => sendRequests(environment, [{ url: `https://${probeHost}/` }])),
    [{ status: 200, body: "the probe host" }],
  );
  assert.strictEqual(yield* Effect.promise(() => scriptsBeforeProbe(cogwork.window)), 0);
  const events = yield* Effect.promise(() => readEvents(abilityFolder));
  assert.deepStrictEqual(events.slice(1), [
    { part: "onStart", seen: { ready: false, windows: 0 } },
    { part: "onWindow", seen: "about:blank" },
    { part: "onReady", seen: { readyState: "complete", title: "cogwork" } },
  ]);
  return processes;
});

const failedStarts = [
  {
    reason: "a verb that cogwork has",
    names: ["probe.mjs", "same-verb.mjs"],
    live: undefined,
    message: "`cogwork` has the verb `probeTitle` already.",
  },
  {
    reason: "a host that the proxy has",
    names: ["probe.mjs", "same-host.mjs"],
    live: undefined,
    message: "The proxy of the instance has the host api.github.com already.",
  },
  {
    reason: "a real host of a live run",
    names: ["probe.mjs"],
    live: { ...liveHarness, hosts: [".example"] },
    message: `The proxy of the instance has the host ${probeHost} already.`,
  },
  {
    reason: "an onReady that rejects",
    names: ["failed-ready.mjs", "probe.mjs"],
    live: undefined,
    message: "The probe is not ready.",
  },
] as const;

describe("startCogwork", () => {
  it.live("gives a test the instance and each part of an ability its moment, then removes all of it", () =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireAbilityFolder(["probe.mjs"]);
      const processes = yield* checkRunningInstance(abilityFolder).pipe(Effect.scoped);

      const events = yield* Effect.promise(() => readEvents(abilityFolder));
      assert.deepStrictEqual(events.at(-1), { part: "stop", seen: 1 });
      const folder = String(events[0]?.seen);
      assert.match(folder, /cogwork-scenario-/);
      assert.isFalse(yield* Effect.promise(() => exists(folder)));
      assert.deepStrictEqual(yield* Effect.promise(() => processesLeft(processes)), []);
    }),
  );

  it.live.each(failedStarts)("rejects and keeps no instance folder: $reason", ({ names, live, message }) =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireAbilityFolder(names);
      const defect = yield* acquireCogwork({ abilityFolder, live }).pipe(
        Effect.scoped,
        Effect.as({ message: "The app started." }),
        Effect.catchDefect(Effect.succeed),
      );
      assert.propertyVal(defect, "message", message);
      const [prepared] = yield* Effect.promise(() => readEvents(abilityFolder));
      assert.strictEqual(prepared?.part, "prepare");
      assert.isFalse(yield* Effect.promise(() => exists(String(prepared?.seen))));
    }),
  );
});

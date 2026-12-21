// PROTOTYPE (#1781), not for a pull request. The fake of the Cursor program:
// it replays a Recording in place of `@cursor/sdk`. The next call of the
// program must equal the next expected call (strict replay). It keeps the
// order of the entries and does not wait for their times. A call that comes
// before its turn waits, as a line waits in the pipe of the Fake Harness CLI.
import { appendFileSync, readFileSync, writeSync } from "node:fs";
import { PassThrough } from "node:stream";
import { setImmediate as nextTurn } from "node:timers/promises";

import { CALLS, callbacksOf, cursorSdkVersion, sdkModule, sdkObject, toJson } from "../cursor/sdk-surface.mjs";
import { sameLine } from "./format.mjs";

const MISMATCH_EXIT_CODE = 3;

const report = (value) => {
  if (process.env.FAKE_HARNESS_REPORT)
    appendFileSync(process.env.FAKE_HARNESS_REPORT, `${JSON.stringify({ pid: process.pid, ...value })}\n`);
};

const fail = (reason, detail) => {
  report({ result: "mismatch", reason, ...detail });
  writeSync(2, `fake cursor sdk: ${reason}\n${JSON.stringify(detail).slice(0, 2000)}\n`);
  process.exit(MISMATCH_EXIT_CODE);
};

const errorFrom = ({ message, ...fields }) => Object.assign(new Error(message), fields);

export const replayedSdk = (path, { toFixed, toMachine }) => {
  const [header, ...entries] = readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line));
  const installed = cursorSdkVersion();
  if (header.version !== installed)
    fail("the Recording is of a different SDK version", { recorded: header.version, installed });

  const remaining = [...entries];
  const open = new Map();
  const calls = new PassThrough({ objectMode: true });
  const arrivals = calls[Symbol.asyncIterator]();
  const machine = (value) => (value === undefined ? undefined : JSON.parse(toMachine(JSON.stringify(value))));
  const textOf = ({ call, on, args }) => JSON.stringify({ call, on, args }, toJson);

  const invoke = (name, on, args) => {
    const answer = Promise.withResolvers();
    calls.write({ call: name, on, args, answer });
    return answer.promise;
  };

  const steps = {
    out: async (expected) => {
      const { value: arrived } = await arrivals.next();
      const actual = toFixed(textOf(arrived));
      if (!sameLine(textOf(expected), actual)) fail("a different call", { expected: textOf(expected), actual });
      open.set(expected.id, {
        gives: CALLS[arrived.call].gives,
        callbacks: new Map(callbacksOf(arrived.args)),
        answer: arrived.answer,
      });
    },
    // Each return and each event gets its own turn of the event loop, as from
    // the real SDK: the program reacts to one before the next comes.
    in: async (entry) => {
      await nextTurn();
      if ("event" in entry) return open.get(entry.of).callbacks.get(entry.event)(...machine(entry.args));
      const { gives, answer } = open.get(entry.id);
      if ("throw" in entry) return answer.reject(errorFrom(entry.throw));
      const value = machine(entry.return);
      answer.resolve(gives ? sdkObject(gives, `${gives}#${entry.id}`, value, invoke) : value);
    },
  };

  const replay = async () => {
    while (remaining.length > 0) {
      await steps[remaining[0].type](remaining[0]);
      remaining.shift();
    }
    const { value: extra } = await arrivals.next();
    fail("a call after the last expected call", { actual: toFixed(textOf(extra)) });
  };
  replay().catch((error) => fail("the fake failed", { message: String(error?.stack ?? error) }));

  process.on("exit", () => {
    if (process.exitCode === MISMATCH_EXIT_CODE) return;
    if (remaining.length === 0) return report({ result: "replayed", entries: entries.length });
    report({ result: "mismatch", reason: "the program ended before the end of the Recording", next: remaining[0] });
    process.exitCode = MISMATCH_EXIT_CODE;
  });

  return sdkModule(invoke);
};

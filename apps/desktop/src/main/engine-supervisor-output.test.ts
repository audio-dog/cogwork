import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber, Logger } from "effect";

import { EngineSupervisor } from "./engine-supervisor";
import { collectStatuses, FakeChild, options, supervisorTestLayer } from "./engine-supervisor-fixtures";

const engineOutputLine = (entry: unknown) => {
  if (!Array.isArray(entry) || entry[0] !== "Engine output") return [];
  const fields: unknown = entry[1];
  if (!fields || typeof fields !== "object" || !("line" in fields)) return [];
  if (typeof fields.line !== "string") return [];
  return [fields.line];
};

const logsCompleteStdoutLines = () => {
  const child = new FakeChild();
  const entries: unknown[] = [];
  const capture = Logger.make(({ message }) => entries.push(message));

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    yield* supervisor.start;
    yield* Effect.yieldNow;
    child.stdout.write("split");
    yield* Effect.yieldNow;
    child.stdout.write(" line\nnext line\n");
    yield* Effect.yieldNow;

    assert.deepInclude(entries, ["Engine output", { line: "split line", stream: "stdout" }]);
    assert.deepInclude(entries, ["Engine output", { line: "next line", stream: "stdout" }]);
  }).pipe(
    Effect.provide(
      supervisorTestLayer(
        options({ spawn: () => child }),
        Logger.layer([capture], { mergeWithExisting: false }),
      ),
    ),
  );
};

const boundsStdoutLines = () => {
  const child = new FakeChild();
  const entries: unknown[] = [];
  const capture = Logger.make(({ message }) => entries.push(message));
  const output = "x".repeat(32_768);

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    yield* supervisor.start;
    yield* Effect.yieldNow;
    child.stdout.write(`${output}\n`);
    yield* Effect.yieldNow;

    const lines = entries.flatMap(engineOutputLine);
    assert.lengthOf(lines, 2);
    assert.isTrue(lines.every((line) => line.length <= 16_384));
    assert.strictEqual(lines.join(""), output);
  }).pipe(
    Effect.provide(
      supervisorTestLayer(
        options({ spawn: () => child }),
        Logger.layer([capture], { mergeWithExisting: false }),
      ),
    ),
  );
};

const logsOutputFlushedBeforeClose = () => {
  const child = new FakeChild();
  const entries: unknown[] = [];
  const capture = Logger.make(({ message }) => entries.push(message));

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    const statuses = yield* collectStatuses(supervisor, 4);
    yield* supervisor.start;
    yield* Effect.yieldNow;
    queueMicrotask(() => {
      child.stdout.end();
      child.stderr.end("last diagnostic\n");
      child.close(1);
    });

    yield* Fiber.join(statuses);
    assert.deepInclude(entries, ["Engine output", { line: "last diagnostic", stream: "stderr" }]);
  }).pipe(
    Effect.provide(
      supervisorTestLayer(
        options({ maxRestarts: 0, spawn: () => child }),
        Logger.layer([capture], { mergeWithExisting: false }),
      ),
    ),
  );
};

describe("EngineSupervisor", () => {
  it.live("logs complete stdout lines with structured fields", logsCompleteStdoutLines);
  it.live("bounds stdout lines before logging", boundsStdoutLines);
  it.live("logs output flushed before the child closes", logsOutputFlushedBeforeClose);
});

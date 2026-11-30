import { describe, expect, it } from "@effect/vitest";
import { Logger } from "effect";

import {
  collectStatuses,
  FakeChild,
  options,
  withSupervisor,
  yieldToSupervisor,
} from "./engine-supervisor-fixtures";

describe("EngineSupervisor", () => {
  it("logs complete stdout lines with structured fields", async () => {
    const child = new FakeChild();
    const entries: unknown[] = [];
    const capture = Logger.make(({ message }) => entries.push(message));

    await withSupervisor(
      options({ spawn: () => child }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);
        await yieldToSupervisor(runtime);
        child.stdout.write("split");
        await yieldToSupervisor(runtime);
        child.stdout.write(" line\nnext line\n");
        await yieldToSupervisor(runtime);

        expect(entries).toContainEqual(["Engine output", { line: "split line", stream: "stdout" }]);
        expect(entries).toContainEqual(["Engine output", { line: "next line", stream: "stdout" }]);
      },
      Logger.layer([capture], { mergeWithExisting: false }),
    );
  });

  it("bounds stdout lines before logging", async () => {
    const child = new FakeChild();
    const entries: unknown[] = [];
    const capture = Logger.make(({ message }) => entries.push(message));
    const output = "x".repeat(32_768);

    await withSupervisor(
      options({ spawn: () => child }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);
        await yieldToSupervisor(runtime);
        child.stdout.write(`${output}\n`);
        await yieldToSupervisor(runtime);

        const lines = entries.flatMap((entry) => {
          if (!Array.isArray(entry) || entry[0] !== "Engine output") return [];
          const fields: unknown = entry[1];
          if (!fields || typeof fields !== "object" || !("line" in fields)) return [];
          if (typeof fields.line !== "string") return [];
          return [fields.line];
        });
        expect(lines).toHaveLength(2);
        expect(lines.every((line) => line.length <= 16_384)).toBe(true);
        expect(lines.join("")).toBe(output);
      },
      Logger.layer([capture], { mergeWithExisting: false }),
    );
  });

  it("logs output flushed before the child closes", async () => {
    const child = new FakeChild();
    const entries: unknown[] = [];
    const capture = Logger.make(({ message }) => entries.push(message));

    await withSupervisor(
      options({ maxRestarts: 0, spawn: () => child }),
      async (runtime, supervisor) => {
        const statuses = collectStatuses(runtime, supervisor, 4);
        await runtime.runPromise(supervisor.start);
        await yieldToSupervisor(runtime);
        queueMicrotask(() => {
          child.stdout.end();
          child.stderr.end("last diagnostic\n");
          child.close(1);
        });

        await statuses;
        expect(entries).toContainEqual(["Engine output", { line: "last diagnostic", stream: "stderr" }]);
      },
      Logger.layer([capture], { mergeWithExisting: false }),
    );
  });
});

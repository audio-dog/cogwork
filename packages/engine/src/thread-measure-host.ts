import { appendFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createHarnessHost } from "@tanstack/ai-harness";
import { defineAIPersistence, type LogStore } from "@tanstack/ai-persistence";

import type { OpenThreadStore } from "./thread-measure-store";

type HostOptions = NonNullable<Parameters<typeof createHarnessHost>[0]>;

/** A host of `@tanstack/ai-harness` on the Thread store, with the default limits of the package. */
export const hostOn = (store: OpenThreadStore, log: LogStore = store.log, options: HostOptions = {}) =>
  createHarnessHost({
    ...options,
    persistence: defineAIPersistence({ stores: { log, sessions: store.sessions } }),
  });

/** The value of the argument `--<name>=<value>`. */
export const option = (name: string) =>
  process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);

/** The arguments that are not options. */
export const positionals = () => process.argv.slice(2).filter((argument) => !argument.startsWith("--"));

/** The folder of the store files: `--dir=`, or a temporary folder. */
export function workFolder() {
  const folder = option("dir") ?? join(tmpdir(), "cogwork-thread-measure");
  mkdirSync(folder, { recursive: true });
  return folder;
}

export const megabyte = 1_000_000;

/** One result as a JSON line: to the file of `--out=` when it is given, and to the terminal. */
export function report(value: unknown) {
  const line = JSON.stringify(value);
  const out = option("out");
  if (out !== undefined) appendFileSync(out, `${line}\n`);
  console.log(line);
}

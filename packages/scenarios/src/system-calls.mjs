import { appendFileSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const programRunner = path.join(import.meta.dirname, "program-of-the-fixture.mjs");

/** @param {string} instanceFolder */
export const systemCallsFileOf = (instanceFolder) => path.join(instanceFolder, "system-calls.jsonl");

/**
 * @param {string} file
 * @param {object} entry
 */
export const appendEntry = (file, entry) => appendFileSync(file, `${JSON.stringify(entry)}\n`);

// `JSON.stringify` writes a `Buffer` as `{ type: "Buffer", data: [...] }`.
const reviveBuffer = (_key, value) => (value?.type === "Buffer" ? Buffer.from(value.data) : value);

/** @param {string} file */
export const readEntries = (file) =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line, reviveBuffer));

/**
 * The entry of a `write` to the clipboard.
 *
 * @param {ReadonlyArray<{ type: string, bytes: Buffer }>} parts
 */
export const clipboardEntryOf = (parts) => {
  const bytesOf = (type) => parts.find((part) => part.type === type)?.bytes;
  const image = parts.find(({ type }) => type.startsWith("image/"));
  if (image !== undefined && parts.length === 1) return { kind: "clipboard", image };
  // `JSON.stringify` leaves out a key with the value `undefined`.
  return {
    kind: "clipboard",
    text: bytesOf("text/plain")?.toString(),
    html: bytesOf("text/html")?.toString(),
    types: parts.map(({ type }) => type),
    image,
  };
};

/**
 * Puts an entry at the end of the list of `cogwork.systemCalls()`.
 *
 * @param {{ folder: string }} instance
 * @param {{ kind: string }} entry
 */
export const addSystemCall = ({ folder }, entry) => appendEntry(systemCallsFileOf(folder), entry);

/**
 * Puts a program into the folder `bin` of the instance, which is in its `PATH`. The program writes one entry with
 * its arguments and its working folder at its start. A program of the kind `program` writes the entry with the
 * event `start`, and a second one with the event `end` when it ends, also by a signal that it can catch. The end of
 * the instance ends the program.
 *
 * It rejects when the folder has a program with the name.
 *
 * @param {{ folder: string, bin: string }} instance
 * @param {object} program
 * @param {string} program.name
 * @param {string} [program.kind] The kind of its entries: `program` when absent.
 * @param {string} [program.work] The absolute path of a `.mjs` file. The program calls its default export with the
 *   list of its arguments, in its own process, after the first entry. It ends when the Promise of that function
 *   ends, with the exit code in `process.exitCode`, or 0. When the function rejects, the program writes the error
 *   to its error output and ends with the exit code 1. With no `work` the program ends at once.
 */
export const makeProgram = ({ folder, bin }, { name, kind = "program", work = "" }) =>
  writeFile(
    path.join(bin, name),
    `#!/bin/sh\nexec '${process.execPath}' '${programRunner}' '${systemCallsFileOf(folder)}' '${name}' '${kind}' '${work}' "$@"\n`,
    // `bin` has links to programs of the person, and a write through one changes the program.
    { flag: "wx", mode: 0o755 },
  );

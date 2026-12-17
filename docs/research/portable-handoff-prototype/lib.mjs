// PROTOTYPE for cogwork issue 1744. Not for main. Helpers of the case scripts.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { openClaude, openCodex, openCursor } from "./harnesses.mjs";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const OUT = join(HERE, "out");
mkdirSync(OUT, { recursive: true });

export const HARNESSES = ["claude-code", "codex", "cursor"];

/** A new working folder with a git repository, outside each repository of the person. */
export function workFolder(name) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), `cogwork-1744-${name}-`)));
  execFileSync("git", ["init", "-q"], { cwd: folder });
  writeFileSync(join(folder, "README.md"), "# A test folder of the portable handoff prototype\n");
  execFileSync("git", ["add", "."], { cwd: folder });
  execFileSync(
    "git",
    [
      "-c",
      "user.name=prototype",
      "-c",
      "user.email=prototype@example.invalid",
      "commit",
      "-q",
      "-m",
      "start",
    ],
    { cwd: folder },
  );
  return folder;
}

export const newFolder = (name) => realpathSync(mkdtempSync(join(tmpdir(), `cogwork-1744-${name}-`)));

/** Each call of a Harness has a deadline. A turn that does not end is a result, not a wait. */
export function withDeadline(promise, ms, label) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error(`${label}: no result after ${ms} ms`), { code: "deadline" })),
      ms,
    );
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

const TURN_MS = 240_000;

/** Open a Session of one Harness. `label` names the wire log in `out/`. */
export async function open(harness, { label, cwd, ...options }) {
  const log = join(OUT, `${label}.${harness}.wire.jsonl`);
  const opener =
    harness === "claude-code"
      ? openClaude({ cwd, log, ...options })
      : harness === "codex"
        ? openCodex({ cwd, log, ...options })
        : openCursor({
            cwd,
            log,
            storeDir: options.storeDir ?? join(newFolder("cursor-store"), "store"),
            ...options,
          });
  const session = await withDeadline(opener, 60_000, `open ${harness}`);
  const turn = session.turn.bind(session);
  session.turn = (prompt, turnOptions) =>
    withDeadline(turn(prompt, turnOptions), TURN_MS, `turn on ${harness}`);
  return session;
}

/**
 * The stand-in for the session log: the items of a thread, with a reference for each one.
 * A reference has the form `<thread>:<turn>:<position>`, and it does not change.
 */
export function makeThread(id) {
  const items = [];
  let turnNumber = 0;
  return {
    id,
    items,
    /** Record one turn: the user message, then the items that the driver gave. */
    add(session, message, turn, { model } = {}) {
      turnNumber++;
      const base = { harness: session.harness, model: String(model ?? turn.model ?? "unknown") };
      const added = [{ kind: "user_message", text: message }, ...turn.items].map((item, position) => ({
        ...base,
        ...item,
        ref: `${id}:${turnNumber}:${position}`,
        turn: turnNumber,
      }));
      items.push(...added);
      return added;
    },
  };
}

export function record(name, data) {
  const file = join(OUT, `${name}.json`);
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  return file;
}

export const short = (text, length = 300) => (text.length <= length ? text : `${text.slice(0, length)}…`);

/** Run the cases of a script one by one. A case that throws is a result. */
export async function runCases(name, cases) {
  const results = [];
  const only = process.argv.slice(2);
  for (const [id, run] of Object.entries(cases)) {
    if (only.length > 0 && !only.some((prefix) => id.startsWith(prefix))) continue;
    const started = Date.now();
    let result;
    try {
      result = await run();
    } catch (error) {
      result = { pass: false, thrown: { name: error?.name, message: error?.message, code: error?.code } };
    }
    result = { id, seconds: Math.round((Date.now() - started) / 100) / 10, ...result };
    results.push(result);
    console.log(`${result.pass ? "PASS" : "FAIL"} ${id} (${result.seconds} s) ${result.note ?? ""}`);
    record(`${name}.${id}`, result);
  }
  return results;
}

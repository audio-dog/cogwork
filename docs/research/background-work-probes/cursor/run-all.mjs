// PROTOTYPE, not for a pull request. Runs each case of `real-cursor.mjs` in
// its own process, four at a time, and prints one line for each case. The
// full output of a case goes to `out/<title>.log`.
//
//   node run-all.mjs [title ...]      no title: each case
//   node run-all.mjs --no-q           each case except `Q`
//
// The environment of `real-cursor.mjs` applies (`PACKAGES_FROM`, `SDK_FROM`,
// `CURSOR_MODEL`). `Q` waits 330 s.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const skipQ = process.argv.includes("--no-q");
const only = process.argv.slice(2).filter((name) => name !== "--no-q");
/** The published TanStack AI packages with no patch (no live turn). */
const NO_PATCH = { PACKAGES_FROM: process.env.NO_PATCH_PACKAGES ?? "/tmp/cw1718/published" };
mkdirSync(join(here, "out"), { recursive: true });

/** Each run: the case, the environment that it adds, and its title (the name of the log). */
const runs = [
  ["11-published"],
  ["11"],
  ["11-mcp"],
  // The sandbox of the SDK is on: a custom tool runs, the SDK refuses the tool bridge.
  ["11", { SDK_SANDBOX: "1" }, "11-sdk-sandbox"],
  ["11-mcp", { SDK_SANDBOX: "1" }, "11-mcp-sdk-sandbox"],
  ["11-stop-one"],
  ["11b"],
  ["12-baseline"],
  ["12"],
  ["12-taken"],
  ["12-taken-late"],
  ["12-real"],
  ["12-delivered"],
  ["13"],
  ["14"],
  ["15"],
  ["15-published"],
  ["P-stdin"],
  ["P-term"],
  ["P-term-nostop"],
  ["P-kill"],
  ["P-kill-group"],
  // The wake turn through `session.send` with an input id that the layer above makes.
  ["11", { WAKE_VIA: "send" }, "11-via-send"],
  ["13", { WAKE_VIA: "send" }, "13-via-send"],
  // Choice 3: a Cogwork Tool starts the background command (the published SDK, no hook).
  ["background-tool"],
  // The cases that need no live turn, on the published TanStack AI packages with no patch.
  ["11", NO_PATCH, "no-patch-11"],
  ["11-stop-one", NO_PATCH, "no-patch-11-stop-one"],
  ["13", NO_PATCH, "no-patch-13"],
  ["14", NO_PATCH, "no-patch-14"],
  ["15", NO_PATCH, "no-patch-15"],
  ["P-kill", NO_PATCH, "no-patch-P-kill"],
  ["13", { ...NO_PATCH, WAKE_VIA: "send" }, "no-patch-13-via-send"],
  ["background-tool", NO_PATCH, "no-patch-background-tool"],
  ["Q"],
].filter(([name, , title = name]) => (only.length === 0 ? !(skipQ && name === "Q") : only.includes(title)));

function runCase([name, env = {}, title = name]) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(here, "real-cursor.mjs"), name], {
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => {
      writeFileSync(join(here, "out", `${title}.log`), output);
      const result =
        /\] (RESULT [^\n]*)/.exec(output)?.[1] ?? `NO RESULT (exit code ${code}): ${output.slice(-400)}`;
      const checks = output.split("\n").filter((line) => line.includes("ASSERT"));
      const failed = checks.filter((line) => line.includes("ASSERT FAILED")).length;
      console.log(`${title}: ${result} [${checks.length - failed}/${checks.length} checks]`);
      done();
    });
  });
}

// `Q` waits 330 s: it runs at the same time as the other cases, and it ends last.
const queue = [...runs];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await runCase(next);
  }),
);

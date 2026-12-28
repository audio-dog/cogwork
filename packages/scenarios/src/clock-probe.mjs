import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";

import { writeClock } from "./abilities/clock.mjs";

const tsx = path.resolve(import.meta.dirname, "../../../apps/cli/node_modules/tsx/dist/cli.mjs");

const timersProgram = `
import { setTimeout as setNodeTimeout } from "node:timers";

const minute = 60_000;
const ended = [];
const endAfter = (minutes, start = setTimeout) => start(() => ended.push(minutes + " minutes"), minutes * minute);
endAfter(60);
endAfter(50, setNodeTimeout);
endAfter(62).unref();
clearTimeout(endAfter(30));
setInterval(() => ended.push("each 20 minutes"), 20 * minute);
process.on("message", () =>
  process.send({ ended, now: Date.now(), created: new Date().getTime() }),
);
process.send("ready");
`;

// The type makes the program one that Node runs only through `tsx` or its own removal of types.
const engineProgram = `
import { execFileSync } from "node:child_process";

const print = "process.stdout.write(String(process.env.NODE_OPTIONS))";
const optionsOfProgram: string = execFileSync(process.execPath, ["--eval", print], { encoding: "utf8" });
console.log(JSON.stringify({ now: Date.now(), optionsOfProgram }));
`;

const startWithClock = async (offsetMillis, args, stdio) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-clock-"));
  const variables = await writeClock(folder, process.execPath, offsetMillis);
  const child = spawn(variables.COGWORK_NODE, args, { env: { ...process.env, ...variables }, stdio });
  return { child, folder, file: variables.COGWORK_SCENARIO_CLOCK };
};

const removeFolder = (folder) => rm(folder, { recursive: true, force: true });

/**
 * @typedef {object} TimersReport
 * @property {ReadonlyArray<string>} ended The timers that ended, in their order.
 * @property {number} now
 * @property {number} created The time of `new Date()`.
 */

/** Starts a Node program with the clock of an instance. It has some long timers, and it reports the ones that ended. */
export const startTimers = async () => {
  const { child, folder, file } = await startWithClock(
    0,
    ["--input-type=module", "--eval", timersProgram],
    ["ignore", "ignore", "pipe", "ipc"],
  );
  const errorOutput = text(child.stderr);
  await once(child, "message");
  return {
    file,
    /** @returns {Promise<TimersReport>} */
    report: async () => {
      child.send("report");
      const [report] = await once(child, "message");
      return report;
    },
    /** Ends the program, and gives the text of its error output. */
    end: async () => {
      child.kill();
      const written = await errorOutput;
      await removeFolder(folder);
      return written;
    },
  };
};

/**
 * Starts a program as the desktop app starts the engine: `tsx` starts it in a second Node process.
 *
 * @param {number} offsetMillis
 * @returns {Promise<{ now: number, optionsOfProgram: string }>}
 */
export const runThroughTsx = async (offsetMillis) => {
  const programs = await mkdtemp(path.join(os.tmpdir(), "cogwork-clock-program-"));
  const program = path.join(programs, "engine.mts");
  await writeFile(program, engineProgram);
  const { child, folder } = await startWithClock(offsetMillis, [tsx, program], ["ignore", "pipe", "inherit"]);
  const output = await text(child.stdout);
  await Promise.all([programs, folder].map(removeFolder));
  return JSON.parse(output);
};

/**
 * Asks the fake GitHub for the times of the comments on a pull request, as the app does.
 *
 * @param {import("./fake-github.mjs").FakeGitHub} github
 * @param {number} number
 * @returns {Promise<ReadonlyArray<string>>}
 */
export const commentTimes = async (github, number) => {
  const server = http.createServer(github.handle);
  await once(server.listen(0, "127.0.0.1"), "listening");
  const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());
  const answer = await fetch(
    `http://127.0.0.1:${port}/repos/${github.repository}/issues/${number}/comments`,
    { headers: { authorization: `Bearer ${github.token}` } },
  );
  const comments = await answer.json();
  server.closeAllConnections();
  server.close();
  return comments.map((comment) => comment.created_at);
};

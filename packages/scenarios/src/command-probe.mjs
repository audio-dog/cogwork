import path from "node:path";

import { startCommand } from "./abilities/command.mjs";
import { isRunning } from "./is-running.mjs";
import { processTree } from "./start-cogwork-probe.mjs";
import { waitUntil } from "./wait-until.mjs";

export const packageFolder = path.resolve(import.meta.dirname, "..");

const deadline = "30 seconds";

/** Prints its folder and its variables, repeats each line on the standard error, and ends after the line "end". */
export const echoProgram = `
import { createInterface } from "node:readline";

console.log(JSON.stringify({ cwd: process.cwd(), value: process.env.VALUE, home: process.env.HOME }));
for await (const line of createInterface({ input: process.stdin })) {
  console.error("read " + line);
  if (line === "end") process.exit(3);
}
`;

export const questionProgram = `
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Console, Effect } from "effect";
import * as Prompt from "effect/cli/Prompt";

Prompt.Confirm({ message: "Go on?" }).pipe(
  Effect.flatMap((goesOn) => Console.log("goes on: " + goesOn)),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
`;

/** Starts a second process, prints its ID, and ends after it. */
export const parentProgram = `
import { spawn } from "node:child_process";

console.log(spawn("/bin/sleep", ["60"], { stdio: "ignore" }).pid);
`;

/**
 * Starts a Node program from its text with `startCommand`.
 *
 * @param {string} program
 * @param {{ cwd?: string, env?: Record<string, string>, input?: string }} [options]
 */
export const startNode = async (program, { cwd = packageFolder, env = {}, input } = {}) =>
  startCommand(process.execPath, ["--input-type=module", "-e", program], { cwd, env, input });

/**
 * @param {() => string} read `output` or `errors` of a handle.
 * @param {string} text
 */
export const waitForText = (read, text) =>
  waitUntil(() => read().includes(text), deadline, `The command did not write ${JSON.stringify(text)}`);

/** @param {unknown} id */
export const waitForProcessEnd = (id) =>
  waitUntil(() => !isRunning(id), deadline, `The process ${id} did not end`);

/** @param {import("./abilities/command.mjs").CommandVerbs} cogwork */
export const callWithNoList = (cogwork) => cogwork.command();

/** @param {import("./abilities/command.mjs").CommandHandle} command */
export const resultOf = async ({ exitCode, output }) => {
  const code = await exitCode;
  return { exitCode: code, output: output(), firstLine: output().split("\n")[0] };
};

/**
 * Runs `cogwork status` until its first line has a text.
 *
 * @param {import("./abilities/command.mjs").CommandVerbs} cogwork
 * @param {(firstLine: string) => boolean} holds
 */
export const waitForStatus = (cogwork, holds) =>
  waitUntil(
    async () => holds((await resultOf(cogwork.command(["status"]))).firstLine),
    deadline,
    "`cogwork status` did not give the expected line",
  );

/**
 * The seconds of `daemon: running (uptime 3661s)`, or -1 for a different line.
 *
 * @param {string} firstLine
 */
export const uptimeOf = (firstLine) => Number(/\(uptime (\d+)s\)$/.exec(firstLine)?.[1] ?? -1);

/**
 * The value that a program printed as JSON.
 *
 * @param {import("./abilities/command.mjs").CommandHandle} command
 * @returns {unknown}
 */
export const printedValue = ({ output }) => JSON.parse(output());

/** The processes that this test process started, and their processes. */
export const startedProcesses = async () => (await processTree(process.pid)).slice(1);

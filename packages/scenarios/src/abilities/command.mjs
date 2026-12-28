import { spawn } from "node:child_process";
import { once } from "node:events";
import { statSync } from "node:fs";
import path from "node:path";

import { ability } from "../ability.mjs";

/**
 * @typedef {object} CommandHandle
 * @property {() => string} output The text of the standard output until now.
 * @property {() => string} errors The text of the standard error until now. Node also writes its warnings there.
 * @property {(text: string) => void} answer Writes the text and a line end to the standard input. After the end of
 *   the command it does nothing.
 * @property {() => void} interrupt Sends SIGINT, the signal of Ctrl+C, to the process that the fixture started. After
 *   the end of the command it does nothing.
 * @property {Promise<number | null>} exitCode The exit code, when the command ended and its output is complete. It is
 *   `null` for a command that a signal ended.
 * @property {NodeJS.Signals | null} signal The name of the signal that ended the command, and `null` for each other
 *   command.
 * @property {() => Promise<void>} end Sends SIGKILL to the command and to the processes that it started, and waits for
 *   the end of the command. After that end it does nothing. A process with a group of its own gets no signal, for
 *   example a Harness that `cogwork daemon` started.
 */

/**
 * @typedef {object} CommandOptions
 * @property {string} [cwd] The absolute path of a folder that exists. With no option it is the home folder of the
 *   instance.
 * @property {Record<string, string>} [env] Variables for this command only. They come after the environment of the
 *   instance, so they can replace a variable of it, for example `COGWORK_HOME`.
 * @property {string} [input] The text that the command gets on its standard input at its start. The standard input
 *   then stays open for `answer`.
 */

/**
 * @typedef {object} CommandVerbs
 * @property {(args: ReadonlyArray<string>, options?: CommandOptions) => CommandHandle} command Runs the `cogwork` of
 *   the app under test on the Data folder of the instance, for example `command(["workflow", "list", "--json"])`. An
 *   empty list is `cogwork` with no command. The call gives the handle and no Promise, after the process started. So a
 *   Scenario does its next step while a command such as `cogwork watch` runs. The command has the environment and
 *   the clock of the instance. The call works also between `quit` and `start`, when no daemon runs, and in a live
 *   run. It throws with no list, and for a `cwd` that is no folder. The end of the Scenario ends each command that is
 *   open.
 */

const clockScript = new URL("../clock-preload.mjs", import.meta.url).href;

// No program listens on this port, so a request fails and does not reach the real network.
const closedProxy = "http://127.0.0.1:1";

const commandsOfInstances = new WeakMap();

const requireFolder = (folder) => {
  const isFolder = path.isAbsolute(folder) && statSync(folder, { throwIfNoEntry: false })?.isDirectory();
  if (!isFolder)
    throw new Error(`\`cwd\` is the absolute path of a folder that exists. It is ${JSON.stringify(folder)}.`);
};

const textOf = (stream) => {
  const parts = [];
  stream.setEncoding("utf8").on("data", (part) => parts.push(part));
  return () => parts.join("");
};

/**
 * Starts a program, and gives the handle of `cogwork.command`. The caller ends the program.
 *
 * @param {string} file
 * @param {ReadonlyArray<string>} args
 * @param {{ cwd: string, env: Record<string, string>, input?: string }} options `env` is the full environment of the
 *   program.
 * @returns {CommandHandle}
 */
export const startCommand = (file, args, { cwd, env, input = "" }) => {
  requireFolder(cwd);
  // `end` sends its signal to the process group: `tsx` starts the CLI in a second process.
  const child = spawn(file, args, { cwd, env, detached: true });
  const killGroup = () => process.kill(-child.pid, "SIGKILL");
  // A process that ends early calls no `end`, and a signal of its terminal does not reach the group of the command.
  child.once("spawn", () => process.once("exit", killGroup));
  child.once("exit", () => process.off("exit", killGroup));
  const isOpen = () => child.exitCode === null && child.signalCode === null;
  // A command can end before it reads its input, and the write then fails.
  child.stdin.on("error", () => {});
  child.stdin.write(input);
  return {
    output: textOf(child.stdout),
    errors: textOf(child.stderr),
    answer: (text) => {
      child.stdin.write(`${text}\n`);
    },
    interrupt: () => {
      child.kill("SIGINT");
    },
    exitCode: once(child, "close").then(([code]) => code),
    get signal() {
      return child.signalCode;
    },
    end: async () => {
      if (!isOpen()) return;
      const ended = once(child, "exit");
      killGroup();
      await ended;
    },
  };
};

/**
 * The environment of a command. In the part `prepare` of an ability, it has the values that `instance` has at the
 * call. No host answers there, because the proxy does not run yet. Later it is the environment of the launch.
 *
 * @param {import("../instance.mjs").Instance} instance
 */
export const commandEnvironment = (instance) =>
  instance.launch?.env ?? {
    ...instance.env,
    HTTP_PROXY: closedProxy,
    HTTPS_PROXY: closedProxy,
    NO_PROXY: "localhost,127.0.0.1,::1",
    NODE_USE_ENV_PROXY: "1",
    COGWORK_HOME: instance.dataFolder,
    HOME: instance.home,
    PATH: instance.path.join(":"),
  };

/**
 * Runs `cogwork` as `cogwork.command` does, also in the part `prepare` of an ability. The name of the file of that
 * ability comes after `clock.mjs`, which makes the clock. Wait there for `exitCode`: `stop` ends an open command only
 * for an instance that started.
 *
 * @param {import("../instance.mjs").Instance} instance
 * @param {ReadonlyArray<string>} args
 * @param {CommandOptions} [options]
 */
export const startCogworkCommand = (instance, args, { cwd = instance.home, env, input } = {}) => {
  if (!Array.isArray(args))
    throw new TypeError(
      `\`args\` is a list of texts, for example ["status"]. It is ${JSON.stringify(args)}.`,
    );
  const cli = path.join(instance.args[0], "../cli");
  // The variable `COGWORK_NODE` has the wrapper of the daemon of the app, which writes the ID of that daemon.
  const command = startCommand(
    process.execPath,
    [path.join(cli, "node_modules/tsx/dist/cli.mjs"), path.join(cli, "src/main.ts"), ...args],
    {
      cwd,
      env: { ...commandEnvironment(instance), NODE_OPTIONS: `--import=${clockScript}`, ...env },
      input,
    },
  );
  commandsOfInstances.set(instance, [...(commandsOfInstances.get(instance) ?? []), command]);
  return command;
};

export default ability({
  verbs: ({ instance }) => ({
    command: (args, options) => startCogworkCommand(instance, args, options),
  }),
  stop: async ({ instance }) => {
    await Promise.all((commandsOfInstances.get(instance) ?? []).map(({ end }) => end()));
  },
});

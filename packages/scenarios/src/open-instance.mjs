import { spawn } from "node:child_process";
import { once } from "node:events";
import { connect } from "node:net";
import path from "node:path";
import { createInterface } from "node:readline";

// Chromium writes one of these lines to stderr when it tries to open the port. When the port is busy,
// the app continues to run without the port.
const portOpen = /^DevTools listening on ws:/;
const portBusy = /Cannot start http server for devtools/;

const portInUse = (port) =>
  new Promise((resolve) => {
    const socket = connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

/**
 * @param {object} options
 * @param {number} options.port
 * @param {() => Promise<Pick<import("./instance.mjs").Instance, "dataFolder" | "launch" | "remove">>} options.prepare
 * @param {Pick<import("node:events").EventEmitter, "on">} options.signals
 * @param {(text: string) => void} options.log
 * @param {(text: string) => void} options.logError
 * @returns {Promise<number>} The exit code of the command.
 */
export const openInstance = async ({ port, prepare, signals, log, logError }) => {
  const reportBusy = () =>
    logError(
      `Port ${port} is in use. Another instance is open, or a different program uses the port. Stop it, then start again.`,
    );

  if (await portInUse(port)) {
    reportBusy();
    return 2;
  }

  const instance = await prepare();
  const app = spawn(
    instance.launch.executablePath,
    [...instance.launch.args, `--remote-debugging-port=${port}`],
    // The app also writes its log to stdout and stderr. The desktop log in the Data folder holds the same lines.
    { cwd: instance.launch.cwd, env: instance.launch.env, stdio: ["ignore", "ignore", "pipe"] },
  );

  // The app can ignore a SIGTERM that comes while it starts. A second signal then stops it, so each
  // signal goes to the app.
  const stop = () => app.kill("SIGTERM");
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) signals.on(signal, stop);

  const state = { open: false };

  const reportOpen = () => {
    state.open = true;
    log(
      [
        "The instance is open. Stop it with Ctrl+C or SIGTERM. The command then removes the instance folder.",
        `  Debug port:  http://127.0.0.1:${port} (the cogwork-instance MCP server attaches to it)`,
        `  Data folder: ${instance.dataFolder}`,
        `  Desktop log: ${path.join(instance.dataFolder, "cache/logs/main.log")}`,
      ].join("\n"),
    );
  };

  const stderr = createInterface({ input: app.stderr });
  stderr.on("line", (line) => {
    if (state.open) return;
    if (portOpen.test(line)) reportOpen();
    if (!portBusy.test(line)) return;
    reportBusy();
    stop();
  });

  const [code] = await once(app, "exit");
  await instance.remove();
  if (state.open) return code ?? 1;
  logError("The instance did not open its debug port.");
  return 2;
};

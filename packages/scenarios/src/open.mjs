// Starts one instance of the built desktop app with a Chrome DevTools Protocol port, and keeps it open
// until the command gets SIGINT, SIGTERM or SIGHUP. See packages/scenarios/AGENTS.md.
import { spawn } from "node:child_process";
import { connect } from "node:net";
import path from "node:path";
import { createInterface } from "node:readline";

import { prepareInstance } from "./instance.mjs";

// The `cogwork-instance` server in `.mcp.json` attaches to this port. The app of the person uses 9333.
const port = 9334;

// Chromium writes one of these lines to stderr when it tries to open the port. When the port is busy,
// the app continues to run without the port.
const portOpen = /^DevTools listening on ws:/;
const portBusy = /Cannot start http server for devtools/;

const portInUse = () =>
  new Promise((resolve) => {
    const socket = connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

const reportBusy = () =>
  console.error(
    `Port ${port} is in use. Another instance is open, or a different program uses the port. Stop it, then start again.`,
  );

const openInstance = async () => {
  const instance = await prepareInstance();
  const app = spawn(
    instance.launch.executablePath,
    [...instance.launch.args, `--remote-debugging-port=${port}`],
    // The app also writes its log to stdout and stderr. The desktop log in the Data folder holds the same lines.
    { cwd: instance.launch.cwd, env: instance.launch.env, stdio: ["ignore", "ignore", "pipe"] },
  );

  // The app can ignore a SIGTERM that comes while it starts. A second signal then stops it, so each
  // signal goes to the app.
  const stop = () => app.kill("SIGTERM");
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, stop);

  const state = { open: false };

  const reportOpen = () => {
    state.open = true;
    console.log(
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

  app.once("exit", async (code) => {
    await instance.remove();
    if (!state.open) {
      console.error("The instance did not open its debug port.");
      process.exitCode = 2;
      return;
    }
    process.exitCode = code ?? 1;
  });
};

if (await portInUse()) {
  reportBusy();
  process.exitCode = 2;
} else {
  await openInstance();
}

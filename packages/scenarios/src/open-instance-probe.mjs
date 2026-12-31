import { EventEmitter, once } from "node:events";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";

import { openInstance } from "./open-instance.mjs";

// The program ignores its first SIGTERM, as the app can while it starts. The wait before the DevTools
// line gives a command that reports too early the time to do it. The program stops when the file
// `running` is gone, so a failed test leaves no process.
const program = `
const { appendFileSync, watchFile } = require("node:fs");
const record = (event) => appendFileSync("events", event + "\\n");
const received = { signals: 0 };
process.on("SIGTERM", () => {
  received.signals += 1;
  record("SIGTERM");
  if (received.signals === 2) process.exit(0);
});
process.on("exit", () => record("stop"));
watchFile("running", { interval: 100 }, ({ nlink }) => {
  if (nlink === 0) process.exit(1);
});
record("start");
process.stderr.write("The program starts.\\n");
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
record("DevTools");
process.stderr.write("DevTools listening on ws://127.0.0.1/devtools/browser\\n");
`;

// No program listens on the port of tcpmux, and the system gives it to no client.
const unusedPort = 1;

export const openOnUsedPort = async () => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  const errors = [];
  try {
    const exitCode = await openInstance({
      port,
      prepare: () => Promise.reject(new Error("The command prepared an instance.")),
      signals: new EventEmitter(),
      log: () => {},
      logError: (text) => errors.push(text),
    });
    return { port, exitCode, errors };
  } finally {
    server.close();
  }
};

export const openProgram = () => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "cogwork-open-instance-"));
  const dataFolder = path.join(folder, "data");
  const eventsFile = path.join(folder, "events");
  const runningFile = path.join(folder, "running");
  writeFileSync(eventsFile, "");
  writeFileSync(runningFile, "");
  const events = () => readFileSync(eventsFile, "utf8").split("\n").slice(0, -1);
  const signals = new EventEmitter();
  const opened = Promise.withResolvers();

  const ended = openInstance({
    port: unusedPort,
    prepare: () =>
      Promise.resolve({
        dataFolder,
        launch: {
          executablePath: process.execPath,
          args: ["--eval", program, "--"],
          cwd: folder,
          env: {},
        },
        remove: async () => appendFileSync(eventsFile, "remove\n"),
      }),
    signals,
    log: (text) => opened.resolve({ text, events: events() }),
    logError: (text) => opened.reject(new Error(text)),
  });

  return {
    dataFolder,
    events,
    signals,
    opened: opened.promise,
    ended,
    close: async () => {
      rmSync(runningFile);
      await ended;
      rmSync(folder, { recursive: true });
    },
  };
};

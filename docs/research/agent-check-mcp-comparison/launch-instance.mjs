// Starts the built desktop app on a new Data folder, with a Chrome DevTools Protocol port.
// Usage: node launch-instance.mjs <port> <info-file>
// It stops the app and removes the instance folder on SIGTERM or SIGINT.
import { spawn } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";

import { desktop, electronBinary, prepareInstance } from "./instance.mjs";

const [port, infoFile] = process.argv.slice(2);
const instance = await prepareInstance();
const app = spawn(electronBinary(), [desktop, "--use-mock-keychain", `--remote-debugging-port=${port}`], {
  cwd: desktop,
  env: instance.environment,
  stdio: "ignore",
});
await writeFile(
  infoFile,
  JSON.stringify(
    { root: instance.root, pid: app.pid, port: Number(port), environment: instance.environment },
    null,
    2,
  ),
);

const stop = async () => {
  app.kill("SIGTERM");
  await new Promise((resolve) => app.once("exit", resolve));
  await rm(instance.root, { recursive: true, force: true });
  process.exit(0);
};
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
app.once("exit", async (code) => {
  await rm(instance.root, { recursive: true, force: true });
  process.exit(code ?? 0);
});

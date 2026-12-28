// `makeProgram` of `system-calls.mjs` writes the command that starts this file.
import { existsSync, watchFile } from "node:fs";
import { pathToFileURL } from "node:url";

import { appendEntry, catchableSignals } from "./system-calls.mjs";

const [file, name, kind, work, ...args] = process.argv.slice(2);

const isProgram = kind === "program";

const writeEntry = (event) => appendEntry(file, { kind, program: name, ...event, args, cwd: process.cwd() });

const writeEnd = () => {
  // A new file in a folder that `Instance.remove` removes makes that call fail.
  if (isProgram && existsSync(file)) writeEntry({ event: "end" });
};

const endBySignal = (signal) => {
  for (const each of catchableSignals) process.off(each, endBySignal);
  process.off("exit", writeEnd);
  writeEnd();
  // The listeners of the `work` get the signal first. With no listener, the second signal ends the process.
  setImmediate(() => {
    process.removeAllListeners(signal);
    process.kill(process.pid, signal);
  });
};

const flush = (stream) => new Promise((resolve) => stream.write("", resolve));

// The listeners come first: a reader of the first entry can send a signal at once.
process.on("exit", writeEnd);
for (const signal of catchableSignals) process.on(signal, endBySignal);
writeEntry(isProgram ? { event: "start" } : {});
watchFile(file, { interval: 200 }, ({ nlink }) => {
  if (nlink === 0) process.kill(process.pid, "SIGTERM");
});

try {
  if (work !== "") await (await import(pathToFileURL(work).href)).default(args);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
await Promise.all([process.stdout, process.stderr].map(flush));
process.exit();

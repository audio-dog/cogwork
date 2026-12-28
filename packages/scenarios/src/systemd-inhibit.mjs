import { spawn } from "node:child_process";
import { once } from "node:events";

/** @param {ReadonlyArray<string>} args */
export default async (args) => {
  const [command, ...rest] = args.slice(args.findIndex((arg) => !arg.startsWith("-")));
  const child = spawn(command, rest, { stdio: "inherit" });
  for (const signal of ["SIGHUP", "SIGINT", "SIGQUIT", "SIGTERM"])
    process.on(signal, () => child.kill(signal));
  const [exitCode] = await once(child, "exit");
  process.exitCode = exitCode ?? 1;
};

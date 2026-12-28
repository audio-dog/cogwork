import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

const readWords = async (file) => (await readFile(file, "utf8")).split("\0");

const readLinuxProcess = async (id) => ({
  args: await readWords(`/proc/${id}/cmdline`),
  variables: await readWords(`/proc/${id}/environ`),
});

const readLinuxProcesses = async () => {
  const ids = (await readdir("/proc")).filter((name) => /^\d+$/.test(name));
  // A process can end during the read, and a process of a different user refuses it.
  const reads = await Promise.allSettled(ids.map(readLinuxProcess));
  return reads.filter(({ status }) => status === "fulfilled").map(({ value }) => value);
};

// `ps` writes the arguments and then the variables, with one space between them.
const readMacProcesses = async () => {
  const { stdout } = await run("ps", ["-axEww", "-o", "command="], {
    timeout: 30_000,
    maxBuffer: 64 * 1024 * 1024,
  }).catch(({ code, signal }) => {
    // The error of `execFile` holds the output, which has the variables of each process of the person.
    throw new Error(`\`ps\` ended with ${code ?? signal}.`);
  });
  return stdout.split("\n").map((line) => {
    const words = line.split(" ");
    return { args: words, variables: words };
  });
};

const readProcesses = process.platform === "linux" ? readLinuxProcesses : readMacProcesses;

/**
 * Reads the variables that the daemon process of an instance got at its start. It rejects when no daemon runs on the
 * Data folder: call `cogwork.send("GetStatus")` first, which waits for the daemon. On macOS, the value of a variable
 * with a space is not complete.
 *
 * @param {string} dataFolder
 * @returns {Promise<Record<string, string>>}
 */
export const daemonEnvironment = async (dataFolder) => {
  const processes = await readProcesses();
  // `tsx` starts a second process with the same arguments and the same variables.
  const daemon = processes.find(
    ({ args, variables }) => args.includes("daemon") && variables.includes(`COGWORK_HOME=${dataFolder}`),
  );
  if (daemon === undefined) throw new Error(`No daemon runs on the Data folder ${dataFolder}.`);
  return Object.fromEntries(
    daemon.variables.flatMap((word) => {
      const [, name, value] = word.match(/^(\w+)=(.*)$/s) ?? [];
      return name === undefined ? [] : [[name, value]];
    }),
  );
};

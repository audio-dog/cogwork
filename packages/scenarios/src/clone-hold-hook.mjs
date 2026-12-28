// The Git settings of the instance home start this file as `uploadpack.packObjectsHook`.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";

import { cloneHoldFiles } from "./clone-hold-files.mjs";

const [folder, command, ...args] = process.argv.slice(2);
const files = cloneHoldFiles(folder);
const claimed = files.claimedBy(process.pid);
const parent = process.ppid;

// `process.stdout.fd` opens the stream, and Node then makes the pipe non-blocking: a large pack ends with `EAGAIN`.
const [standardInput, standardOutput, standardError] = [0, 1, 2];

// The end of the last object and the checksum of the pack. With no such rest, the clone shows 100 % at once.
const lastBytes = 40;

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const input = readFileSync(standardInput, "utf8");

const isClone = () => {
  const [, commitsOfClient] = input.split("--not\n");
  return commitsOfClient?.trim() === "";
};

const claimHold = () => {
  try {
    renameSync(files.hold, claimed);
    return true;
  } catch {
    return false;
  }
};

const isOnHold = () => process.ppid === parent && existsSync(claimed) && !existsSync(files.release);

const waitAtHold = async () => {
  // Each fetch of the daemon starts this program, and only a hold needs the time of this import.
  const { Effect, Schedule } = await import("effect");
  await Effect.sync(isOnHold).pipe(
    Effect.repeat({ while: (waits) => waits, schedule: Schedule.spaced("100 millis") }),
    Effect.runPromise,
  );
  const release = existsSync(files.release) ? readJson(files.release) : undefined;
  rmSync(files.release, { force: true });
  rmSync(claimed, { force: true });
  if (release === undefined) process.exit(1);
  if (release.error === undefined) return;
  writeFileSync(standardError, `${release.error}\n`);
  process.exit(1);
};

const packObjects = (output) => {
  const { status, stdout } = spawnSync(command, args, {
    input,
    stdio: ["pipe", output, "inherit"],
    maxBuffer: Number.POSITIVE_INFINITY,
  });
  if (status !== 0) process.exit(status ?? 1);
  return stdout;
};

const answers = {
  noHold: () => packObjects("inherit"),
  start: async () => {
    await waitAtHold();
    packObjects("inherit");
  },
  part: async () => {
    const pack = packObjects("pipe");
    writeFileSync(standardOutput, pack.subarray(0, -lastBytes));
    await waitAtHold();
    writeFileSync(standardOutput, pack.subarray(-lastBytes));
  },
};

// The claim comes before the first part of the pack: a Scenario that sees the percent can cancel the clone at once.
const { after } = isClone() && claimHold() ? readJson(claimed) : { after: "noHold" };
await answers[after]();

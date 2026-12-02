#!/usr/bin/env node
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import * as net from "node:net";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { scheduler } from "node:timers/promises";

import * as Predicate from "effect/Predicate";

import {
  campaignDirectory,
  daemonHome,
  describe,
  manifestPath,
  readManifest,
  say,
  stamp,
} from "./perf-campaign-context.mjs";
import { readout } from "./perf-campaign-readout.mjs";

const repoRoot = resolve(import.meta.dirname, "../..");
const socketPath = join(daemonHome, "cogwork.sock");
const telemetryPath = join(daemonHome, "telemetry.db");
const csvPath = join(campaignDirectory, "process-pressure.csv");
const samplerPath = join(import.meta.dirname, "process-pressure-sampler.mjs");
const preferencesPath = join(
  homedir(),
  "Library",
  "Application Support",
  "@cogwork",
  "desktop",
  "window-preferences.json",
);

const windowPlan = [6, 8];
const socketPollMillis = 5_000;

const capture = (file, args) => {
  try {
    return execFileSync(file, args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).trim();
  } catch (error) {
    return Predicate.isString(error?.stdout) ? error.stdout.trim() : "";
  }
};

const daemonListening = async () => {
  const socket = net.connect({ path: socketPath });
  const connection = new Promise((resolve) => {
    socket.once("connect", () => resolve(true));
    socket.once("error", () => resolve(false));
  });
  return Promise.race([connection, scheduler.wait(500).then(() => false)]).finally(() => socket.destroy());
};

const writeManifest = (manifest) => {
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
};

const rollAside = (path) => {
  if (!existsSync(path)) return null;
  const moved = join(campaignDirectory, `superseded-${Date.now()}-${path.split("/").pop()}`);
  renameSync(path, moved);
  return moved;
};

const samplerCommand = (pid) => capture("ps", ["-p", String(pid), "-o", "command="]);

const isCampaignSampler = (pid) => {
  const command = samplerCommand(pid);
  return command.includes("process-pressure-sampler.mjs") && command.includes(csvPath);
};

const waitForSamplerExit = (pid, attempts = 50) => {
  if (!isCampaignSampler(pid)) return;
  if (attempts === 0) throw new Error(`sampler ${pid} did not stop`);
  spawnSync("sleep", ["0.1"]);
  return waitForSamplerExit(pid, attempts - 1);
};

const stopSampler = (manifest) => {
  const pid = manifest?.samplerPid;
  if (!Number.isSafeInteger(pid) || pid <= 0 || !isCampaignSampler(pid)) return;
  process.kill(pid, "SIGINT");
  waitForSamplerExit(pid);
};

// These controls go over the daemon socket, so the daemon must already be listening. Calling the
// CLI entry directly skips the several seconds `pnpm --filter` costs on every invocation.
const runCli = (...args) => {
  const tsx = join(repoRoot, "apps", "cli", "node_modules", "tsx", "dist", "cli.mjs");
  const entry = join(repoRoot, "apps", "cli", "src", "main.ts");
  return execFileSync(process.execPath, [tsx, entry, ...args], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  }).trim();
};

const setLimit = (limit, value) => runCli("limits", "set", limit, String(value));

const parseLimit = (output, limit) => {
  const value = new RegExp(`^${limit}: (\\d+)$`, "m").exec(output)?.[1];
  if (value === undefined) throw new Error(`could not read ${limit}`);
  return Number(value);
};

const readLimits = () => {
  const output = runCli("limits", "show");
  return {
    globalConcurrency: parseLimit(output, "global-concurrency"),
    perWorkspaceConcurrency: parseLimit(output, "per-workspace-concurrency"),
  };
};

const setCampaignLimits = (agents) => {
  setLimit("per-workspace-concurrency", agents);
  setLimit("global-concurrency", agents);
};

const preflight = async (profiling) => {
  if (await daemonListening()) {
    say("a daemon is listening — stop the app first, then run preflight again");
    process.exitCode = 1;
    return;
  }
  mkdirSync(campaignDirectory, { recursive: true });
  stopSampler(readManifest());
  const supersededTelemetry = rollAside(telemetryPath);
  for (const suffix of ["-wal", "-shm"]) rollAside(`${telemetryPath}${suffix}`);
  const supersededCsv = rollAside(csvPath);

  mkdirSync(dirname(preferencesPath), { recursive: true });
  const preferences = existsSync(preferencesPath)
    ? JSON.parse(readFileSync(preferencesPath, "utf8"))
    : { closeToHide: true };
  // The V8 CPU profiler keeps its samples in the daemon heap and adds latency to the event loop —
  // the two signals a campaign exists to measure. Crash forensics (the fatal-error report and the
  // near-heap-limit snapshot) are unconditional in engine-command.ts and do not need this flag, so
  // a measurement run leaves it off and only a diagnostic run asks for it.
  writeFileSync(preferencesPath, JSON.stringify({ ...preferences, profiling }));

  const sampler = spawn(process.execPath, [samplerPath, csvPath], {
    detached: true,
    stdio: ["ignore", "ignore", "ignore"],
  });
  sampler.unref();

  writeManifest({
    repoRoot,
    commit: capture("git", ["-C", repoRoot, "rev-parse", "HEAD"]),
    fileDescriptorLimit: capture("sh", ["-c", "ulimit -n"]),
    profiling,
    preflightAt: stamp(),
    samplerPid: sampler.pid,
    processPressureCsv: csvPath,
    telemetryStore: telemetryPath,
    supersededTelemetry,
    supersededCsv,
    windows: [],
  });

  say(
    `profiling ${profiling ? "ON — the profiler perturbs loop delay and daemon heap" : "off"}, sampler running as pid ${sampler.pid}, manifest at ${manifestPath}`,
  );
  say("now do the two things only a human can do:");
  say(`  1. start the app:  cd ${repoRoot} && pnpm dev`);
  say("  2. open one item tab and leave it open");
  say("then run:  node configs/sensor/perf-campaign.mjs run");
};

class CampaignInterrupted extends Error {}

const throwIfInterrupted = (signal) => {
  if (signal.aborted) throw new CampaignInterrupted("campaign interrupted");
};

const holdWindow = async (manifest, agents, minutes, signal) => {
  throwIfInterrupted(signal);
  say(`${agents} agents: setting global and per-workspace limits`);
  setCampaignLimits(agents);
  runCli("scheduling", "resume");
  const record = { agents, startedAt: stamp(), endedAt: null, daemonLostAt: null };
  manifest.windows.push(record);
  writeManifest(manifest);
  say(`${agents} agents: window open, holding ${minutes} minutes`);

  const deadline = Date.now() + minutes * 60_000;
  try {
    while (Date.now() < deadline) {
      await scheduler.wait(socketPollMillis);
      throwIfInterrupted(signal);
      if (record.daemonLostAt) continue;
      if (await daemonListening()) continue;
      record.daemonLostAt = stamp();
      writeManifest(manifest);
      say(`${agents} agents: the daemon stopped answering at ${record.daemonLostAt}`);
    }
  } finally {
    record.endedAt = signal.reason ?? stamp();
    writeManifest(manifest);
  }
  say(`${agents} agents: window closed`);
};

const attemptCleanup = (description, cleanup) => {
  try {
    cleanup();
  } catch (error) {
    say(`could not ${description}: ${describe(error)}`);
    process.exitCode ||= 1;
  }
};

const restoreDaemonState = (limits) => {
  attemptCleanup("pause scheduling", () => runCli("scheduling", "pause"));
  attemptCleanup(`restore the global limit to ${limits.globalConcurrency}`, () =>
    setLimit("global-concurrency", limits.globalConcurrency),
  );
  attemptCleanup(`restore the per-workspace limit to ${limits.perWorkspaceConcurrency}`, () =>
    setLimit("per-workspace-concurrency", limits.perWorkspaceConcurrency),
  );
};

const run = async (minutes) => {
  const manifest = readManifest();
  if (!manifest) {
    say("no manifest — run preflight first");
    process.exitCode = 1;
    return;
  }
  say("waiting for the daemon (start the app now if you have not)");
  while (!(await daemonListening())) await scheduler.wait(socketPollMillis);
  say("daemon is up");

  const originalLimits = readLimits();
  manifest.windows = [];
  manifest.originalLimits = originalLimits;
  writeManifest(manifest);
  const interrupt = new AbortController();
  const handleInterrupt = () => interrupt.abort(stamp());
  process.once("SIGINT", handleInterrupt);
  try {
    for (const agents of windowPlan) {
      await holdWindow(manifest, agents, minutes, interrupt.signal);
    }
    throwIfInterrupted(interrupt.signal);
  } catch (error) {
    if (!(error instanceof CampaignInterrupted)) throw error;
    say(error.message);
    process.exitCode = 130;
    return;
  } finally {
    restoreDaemonState(originalLimits);
    process.off("SIGINT", handleInterrupt);
  }
  manifest.finishedAt = stamp();
  writeManifest(manifest);
  say("campaign complete — stop the app, then run: node configs/sensor/perf-campaign.mjs readout");
};

const command = process.argv[2];
const flags = process.argv.slice(3).filter((argument) => argument.startsWith("--"));
const positional = process.argv.slice(3).filter((argument) => !argument.startsWith("--"));

const minutesFrom = (argument) => {
  if (argument === undefined) return 20;
  const parsed = Number.parseInt(argument, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const main = async () => {
  if (command === "preflight") return preflight(flags.includes("--profile"));
  if (command === "readout") return readout();
  if (command !== "run") {
    say("usage: perf-campaign.mjs preflight [--profile] | run [minutes] | readout");
    process.exitCode = 1;
    return;
  }
  const minutes = minutesFrom(positional[0]);
  // A NaN deadline compares false, so an unvalidated argument would close both windows at once and
  // report a complete campaign over two empty windows.
  if (minutes === null) {
    say(`not a positive number of minutes: ${positional[0]}`);
    process.exitCode = 1;
    return;
  }
  return run(minutes);
};

await main();

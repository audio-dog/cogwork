import type { Path } from "effect";

export interface EngineCommand {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
}

export interface ResolveEngineCommandInput {
  readonly socketPath: string;
  readonly packaged: boolean;
  readonly baseDir: string;
  readonly drainGraceSeconds?: number;
  readonly nodeBinary?: string;
  readonly engineEntry?: string;
  readonly profiling?: boolean;
  readonly performanceWorkspace?: string;
}

const daemonArgs = (
  socketPath: string,
  drainGraceSeconds: number,
  performanceWorkspace: string | undefined,
): readonly string[] => [
  "daemon",
  "--socket",
  socketPath,
  "--drain-grace",
  String(drainGraceSeconds),
  ...(performanceWorkspace ? ["--performance-workspace", performanceWorkspace] : []),
];

const diagnosticArgs = (directory: string, profiling: boolean): readonly string[] => [
  "--report-on-fatalerror",
  `--diagnostic-dir=${directory}`,
  "--heapsnapshot-near-heap-limit=3",
  ...(profiling ? ["--cpu-prof", "--heap-prof"] : []),
];
const defaultDrainGraceSeconds = 5;
const terminateMarginMillis = 5_000;

export const resolveEngineShutdownBudgets = (drainGraceSeconds = defaultDrainGraceSeconds) => ({
  drainGraceSeconds,
  terminateTimeoutMillis: drainGraceSeconds * 1_000 + terminateMarginMillis,
});

export const resolveEngineCommand = (path: Path.Path, input: ResolveEngineCommandInput): EngineCommand => {
  const drainGraceSeconds = input.drainGraceSeconds ?? defaultDrainGraceSeconds;
  const args = daemonArgs(input.socketPath, drainGraceSeconds, input.performanceWorkspace);
  const diagnostics = diagnosticArgs(path.dirname(input.socketPath), input.profiling ?? false);

  if (input.packaged) {
    const entry = input.engineEntry ?? path.join(input.baseDir, "engine", "index.js");
    return {
      command: input.nodeBinary ?? "node",
      args: [...diagnostics, entry, ...args],
      cwd: input.baseDir,
    };
  }

  const cliDir = path.join(input.baseDir, "apps", "cli");
  const tsx = path.join(cliDir, "node_modules", "tsx", "dist", "cli.mjs");
  const cliEntry = path.join(cliDir, "src", "main.ts");
  return {
    command: input.nodeBinary ?? "node",
    args: [...diagnostics, tsx, cliEntry, ...args],
    cwd: cliDir,
  };
};

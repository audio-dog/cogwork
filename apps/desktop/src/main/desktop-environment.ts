import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Result from "effect/Result";
import * as Stream from "effect/Stream";

export interface DesktopEnvironmentInput {
  readonly inherited: NodeJS.ProcessEnv;
  readonly platform: NodeJS.Platform;
}

const loginShellTimeout = "5 seconds";
const launchctlTimeout = "2 seconds";
const processTerminateGrace = "1 second";
const outputLimit = 65_536;
// A launcher that gives the complete environment sets this to "1". VS Code has the same rule: it
// reads no shell environment when its own CLI started it.
const skipLoginShellSetting = "COGWORK_SKIP_LOGIN_SHELL";
const startMarker = "__COGWORK_PATH_START__";
const endMarker = "__COGWORK_PATH_END__";
const printPathCommand = [
  `printf '%s\\n' '${startMarker}'`,
  "printenv PATH || true",
  `printf '%s\\n' '${endMarker}'`,
].join("; ");

const executableName = (command: ChildProcess.StandardCommand) => command.command.split("/").at(-1);

const warnProbe = (message: string, fields = {}) => Effect.logWarning(message, fields);

const collectOutput = (stream: Stream.Stream<Uint8Array, PlatformError.PlatformError>) =>
  Stream.runFoldEffect(
    stream,
    () => Buffer.alloc(0),
    (output, chunk) =>
      output.length + chunk.length > outputLimit
        ? Effect.fail("probe output exceeds 64 KiB")
        : Effect.succeed(Buffer.concat([output, chunk])),
  ).pipe(Effect.map((output) => output.toString("utf8")));

const capture = (command: ChildProcess.StandardCommand) =>
  Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    return yield* spawner.spawn(command).pipe(
      Effect.flatMap((handle) =>
        Effect.all(
          {
            stdout: collectOutput(handle.stdout),
            exitCode: handle.exitCode,
          },
          { concurrency: "unbounded" },
        ),
      ),
      Effect.scoped,
    );
  });

const runProbe = Effect.fn("DesktopEnvironment.runProbe")(function* (
  command: ChildProcess.StandardCommand,
  timeout: Duration.Input,
) {
  const result = yield* capture(command).pipe(Effect.timeoutOption(timeout), Effect.result);
  if (Result.isFailure(result)) {
    yield* warnProbe("Desktop PATH probe failed", {
      error: result.failure,
      executable: executableName(command),
    });
    return Option.none();
  }
  if (Option.isNone(result.success)) {
    yield* warnProbe("Desktop PATH probe timed out", {
      executable: executableName(command),
      timeout,
    });
    return Option.none();
  }
  if (result.success.value.exitCode !== 0) {
    yield* warnProbe("Desktop PATH probe exited unsuccessfully", {
      executable: executableName(command),
      exitCode: result.success.value.exitCode,
    });
    return Option.none();
  }
  return Option.some(result.success.value.stdout);
});

const extractLoginPath = (output: string) => {
  const start = output.indexOf(startMarker);
  if (start === -1) return undefined;
  const valueStart = start + startMarker.length;
  const end = output.indexOf(endMarker, valueStart);
  if (end === -1) return undefined;
  const value = output
    .slice(valueStart, end)
    .replace(/^\r?\n/, "")
    .replace(/\r?\n$/, "")
    .trim();
  return value || undefined;
};

const shellFor = (input: DesktopEnvironmentInput) => {
  const configured = input.inherited.SHELL?.trim();
  if (configured) return configured;
  return input.platform === "darwin" ? "/bin/zsh" : "/bin/bash";
};

const readLoginPath = Effect.fn("DesktopEnvironment.readLoginPath")(
  function* (input: DesktopEnvironmentInput) {
    const shell = shellFor(input);
    const output = yield* runProbe(
      ChildProcess.make(shell, ["-ilc", printPathCommand], {
        stdin: "ignore",
        stdout: "pipe",
        stderr: "ignore",
        killSignal: "SIGTERM",
        forceKillAfter: processTerminateGrace,
      }),
      loginShellTimeout,
    );
    if (Option.isNone(output)) return undefined;
    const path = extractLoginPath(output.value);
    if (path) return path;
    yield* warnProbe("Desktop PATH probe returned no PATH", {
      executable: shell.split("/").at(-1),
    });
    return undefined;
  },
  (effect) =>
    effect.pipe(
      Effect.annotateLogs({ component: "desktop-environment", probe: "login-shell" }),
      Effect.annotateSpans({ component: "desktop-environment", probe: "login-shell" }),
    ),
);

const readLaunchctlPath = Effect.fn("DesktopEnvironment.readLaunchctlPath")(
  function* () {
    const output = yield* runProbe(
      ChildProcess.make("/bin/launchctl", ["getenv", "PATH"], {
        stdin: "ignore",
        stdout: "pipe",
        stderr: "ignore",
        killSignal: "SIGTERM",
        forceKillAfter: processTerminateGrace,
      }),
      launchctlTimeout,
    );
    const path = Option.getOrUndefined(output)?.trim();
    if (path) return path;
    if (Option.isSome(output)) yield* warnProbe("Desktop PATH probe returned no PATH");
    return undefined;
  },
  (effect) =>
    effect.pipe(
      Effect.annotateLogs({ component: "desktop-environment", probe: "launchctl" }),
      Effect.annotateSpans({ component: "desktop-environment", probe: "launchctl" }),
    ),
);

const mergePaths = (paths: ReadonlyArray<string | undefined>) => {
  const entries = paths.flatMap((path) => path?.split(":") ?? []).map((entry) => entry.trim());
  return [...new Set(entries.filter(Boolean))].join(":");
};

const withPath = (inherited: NodeJS.ProcessEnv, discovered: string | undefined) => {
  const path = mergePaths([discovered, inherited.PATH]);
  if (!path) return inherited;
  return { ...inherited, PATH: path };
};

export const resolveDesktopEnvironment = Effect.fn("DesktopEnvironment.resolve")(function* (
  input: DesktopEnvironmentInput,
) {
  if (input.platform !== "darwin" && input.platform !== "linux") return input.inherited;
  if (input.inherited[skipLoginShellSetting] === "1") return input.inherited;
  const loginPath = yield* readLoginPath(input);
  if (loginPath || input.platform === "linux") return withPath(input.inherited, loginPath);
  const launchctlPath = yield* readLaunchctlPath();
  return withPath(input.inherited, launchctlPath);
});

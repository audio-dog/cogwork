import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";

import { type HarnessCommand, HarnessCommandError, makeHarnessProcess } from "./harness-command";
import { scratchPaths } from "./scratch";

const signInDeadline = "20 minutes";

/** The address of a sign-in page with the names of its parameters, and no value of a parameter. */
const describeUrl = (text: string) => {
  const url = URL.parse(text.trim());
  if (url === null) return undefined;
  return {
    origin: url.origin,
    pathname: url.pathname,
    parameters: [...url.searchParams.keys()],
    redirectUri: url.searchParams.get("redirect_uri"),
  };
};

/**
 * Starts `claude auth login --claudeai` for one folder, as Cogwork must (HA-08). The script reads no
 * credential: it shows the link, it passes a code from the code file to the CLI, and it reads the
 * exit code. `BROWSER` names a helper that records the link in place of a browser that opens.
 */
export const signInToClaude = Effect.fn("signInToClaude")(function* (configDir: string) {
  const spawner = yield* ChildProcessSpawner;
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const paths = yield* scratchPaths;
  const helperFolder = yield* fileSystem.makeTempDirectoryScoped({ prefix: "cogwork-1747-claude-sign-in-" });
  const openedUrlFile = path.join(helperFolder, "url");
  const helper = path.join(helperFolder, "browser");
  yield* fileSystem.writeFileString(helper, `#!/bin/sh\nprintf '%s\\n' "$1" > '${openedUrlFile}'\n`, {
    mode: 0o700,
  });
  const codeFile = path.join(paths.out, "claude-code.txt");
  yield* fileSystem.remove(codeFile, { force: true });

  const command: HarnessCommand = {
    command: "claude",
    args: ["auth", "login", "--claudeai"],
    env: { CLAUDE_CONFIG_DIR: configDir, BROWSER: helper },
    cwd: helperFolder,
    deadline: signInDeadline,
  };
  const child = yield* spawner
    .spawn(makeHarnessProcess(command, "pipe"))
    .pipe(
      Effect.mapError(
        (cause) => new HarnessCommandError({ reason: "spawn", command: "claude auth login", cause }),
      ),
    );

  const printedUrls = yield* Ref.make<ReadonlyArray<string>>([]);
  const outputLines = yield* Ref.make(0);
  yield* child.stdout.pipe(
    Stream.decodeText(),
    Stream.splitLines,
    Stream.runForEach((line) =>
      Effect.gen(function* () {
        yield* Ref.update(outputLines, (count) => count + 1);
        yield* Console.error(`[claude stdout] ${line}`);
        const address = line.trim();
        if (address.startsWith("https://")) yield* Ref.update(printedUrls, (urls) => [...urls, address]);
      }),
    ),
    Effect.ignore,
    Effect.forkScoped,
  );
  yield* child.stderr.pipe(
    Stream.decodeText(),
    Stream.splitLines,
    Stream.runForEach((line) => Console.error(`[claude stderr] ${line}`)),
    Effect.ignore,
    Effect.forkScoped,
  );

  const openedUrl = yield* Ref.make<string | undefined>(undefined);
  yield* fileSystem.readFileString(openedUrlFile).pipe(
    Effect.retry(Schedule.spaced("500 millis")),
    Effect.tap((url) => Ref.set(openedUrl, url.trim())),
    Effect.tap((url) => Console.error(`[link for the browser] ${url.trim()}`)),
    Effect.ignore,
    Effect.forkScoped,
  );

  const codeWasSent = yield* Ref.make(false);
  const code = fileSystem.readFileString(codeFile).pipe(
    Effect.retry(Schedule.spaced("1 second")),
    Effect.tap(() => Ref.set(codeWasSent, true)),
    Effect.tap(() => Console.error("[code file] a code was passed to the CLI")),
    Effect.map((text) => `${text.trim()}\n`),
  );
  yield* Stream.fromEffect(code).pipe(
    Stream.encodeText,
    Stream.run(child.stdin),
    Effect.ignore,
    Effect.forkScoped,
  );
  yield* Console.error(`[code file] write the code of the page to ${codeFile} if the page shows one`);

  const exitCode = yield* child.exitCode.pipe(
    Effect.map(Number),
    Effect.mapError(
      (cause) => new HarnessCommandError({ reason: "spawn", command: "claude auth login", cause }),
    ),
    Effect.timeoutOrElse({
      duration: signInDeadline,
      orElse: () => Effect.fail(new HarnessCommandError({ reason: "timeout", command: "claude auth login" })),
    }),
  );
  yield* fileSystem.remove(codeFile, { force: true });
  const opened = yield* Ref.get(openedUrl);
  return {
    exitCode,
    stdoutLines: yield* Ref.get(outputLines),
    linkThatTheCliOpens: opened === undefined ? undefined : describeUrl(opened),
    linksThatTheCliPrints: (yield* Ref.get(printedUrls)).map(describeUrl),
    codeWasSentOnStdin: yield* Ref.get(codeWasSent),
  };
}, Effect.scoped);

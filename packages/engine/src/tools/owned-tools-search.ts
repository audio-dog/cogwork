import type { SandboxFsStat, SpawnHandle } from "@tanstack/ai-sandbox";
import { rgPath } from "@vscode/ripgrep";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import createIgnore, { type Ignore } from "ignore";

import { confine } from "./confinement";
import { readFailure, type ToolError, toolError } from "./errors";
import type { WorktreeSandbox } from "./sandbox";

const MAX_MATCHES = 1000;
const searchDeadline = "30 seconds";
const processReleaseDeadline = "1 second";
const stderrMaxBytes = 64 * 1024;
const outputRecordMaxBytes = 1024 * 1024;
const grepLineMaxBytes = outputRecordMaxBytes / 2;
const omittedLongMatchingLine = "[Omitted long matching line]";

const globToken = (
  globstarSlash: string,
  globstar: string,
  star: string,
  question: string,
  special: string,
) => {
  if (globstarSlash) return "(?:.*/)?";
  if (globstar) return ".*";
  if (star) return "[^/]*";
  if (question) return "[^/]";
  return `\\${special}`;
};

const globToRegExp = (glob: string): RegExp => {
  const source = glob.replace(
    /(\*\*\/)|(\*\*)|(\*)|(\?)|([.+^${}()|[\]\\])/g,
    (_match, globstarSlash, globstar, star, question, special) =>
      globToken(globstarSlash, globstar, star, question, special),
  );
  return new RegExp(`^${source}$`);
};

const shellQuote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;

const searchCommand = (args: ReadonlyArray<string>) => [rgPath, ...args].map(shellQuote).join(" ");

const relativeSearchPath = (path: string) => (path.startsWith("./") ? path.slice(2) : path);

const pathWithinBase = (base: string, path: string) => {
  const relative = relativeSearchPath(path);
  if (base === "") return Option.some(relative);
  if (relative === base) return Option.some(relative.slice(relative.lastIndexOf("/") + 1));
  if (!relative.startsWith(`${base}/`)) return Option.none<string>();
  return Option.some(relative.slice(base.length + 1));
};

const searchTarget = (base: string) => (base === "" ? "." : base);

const searchArgs = ["--hidden", "--no-config", "--no-follow", "--path-separator=/"];

const searchExclusions = [
  "--glob=!.git",
  "--glob=!.git/**",
  "--glob=!node_modules",
  "--glob=!node_modules/**",
];
const searchIgnoreFiles = [".gitignore", ".ignore", ".rgignore"];

const processFailure = (cause: unknown) =>
  toolError("exec-failed", `search process failed: ${String(cause)}`);

const processCommand = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: processFailure,
  });

const pathPrefixes = (path: string) =>
  path.split("/").map((_segment, index, segments) => segments.slice(0, index + 1).join("/"));

const rejectUnsafeSearchPath = (base: string, path: string) => (stat: SandboxFsStat | undefined) => {
  if (stat === undefined) {
    return Effect.fail(toolError("not-found", `search path not found: ${base}`, base));
  }
  if (stat.type === "symlink") {
    return Effect.fail(toolError("out-of-bounds", `search path contains a symbolic link: ${path}`, path));
  }
  return Effect.void;
};

const validateSearchBase = Effect.fn("Tools.search.validateBase")(function* (
  sandbox: WorktreeSandbox,
  base: string,
) {
  if (base === "") return;
  const exists = yield* Effect.tryPromise({
    try: () => sandbox.handle.fs.exists(base),
    catch: (cause) => readFailure(base, cause),
  });
  if (!exists) return yield* toolError("not-found", `search path not found: ${base}`, base);
  const lstat = sandbox.handle.fs.lstat;
  if (lstat === undefined) {
    return yield* toolError(
      "out-of-bounds",
      `search path cannot be checked for symbolic links: ${base}`,
      base,
    );
  }
  yield* Effect.forEach(
    pathPrefixes(base),
    (path) =>
      Effect.tryPromise({
        try: () => lstat(path),
        catch: (cause) => readFailure(path, cause),
      }).pipe(Effect.flatMap(rejectUnsafeSearchPath(base, path))),
    { concurrency: 1 },
  );
});

const readSearchIgnoreFile = Effect.fn("Tools.search.readIgnoreFile")(function* (
  sandbox: WorktreeSandbox,
  path: string,
) {
  const exists = yield* Effect.tryPromise({
    try: () => sandbox.handle.fs.exists(path),
    catch: (cause) => readFailure(path, cause),
  });
  if (!exists) return "";
  return yield* Effect.tryPromise({
    try: () => sandbox.handle.fs.read(path),
    catch: (cause) => readFailure(path, cause),
  });
});

const loadSearchIgnore = Effect.fn("Tools.search.loadIgnore")(function* (
  sandbox: WorktreeSandbox,
  base: string,
) {
  const contents = yield* Effect.forEach(
    searchIgnoreFiles,
    (name) => readSearchIgnoreFile(sandbox, base === "" ? name : `${base}/${name}`),
    { concurrency: 1 },
  );
  return { base, matcher: createIgnore().add(contents) };
});

interface SearchIgnoreScope {
  readonly base: string;
  readonly matcher: Ignore;
}

const scopeIgnoreDecision = (path: string) => (decision: boolean | null, scope: SearchIgnoreScope) => {
  const relative = scope.base === "" ? path : path.slice(scope.base.length + 1);
  const result = scope.matcher.test(`${relative}/`);
  if (result.ignored) return true;
  if (result.unignored) return false;
  return decision;
};

const searchIgnoreDecision = (scopes: ReadonlyArray<SearchIgnoreScope>, path: string) =>
  scopes.reduce<boolean | null>(scopeIgnoreDecision(path), null);

const isGitIgnored = Effect.fn("Tools.search.isGitIgnored")(function* (
  sandbox: WorktreeSandbox,
  path: string,
) {
  const result = yield* Effect.tryPromise({
    try: (signal) =>
      sandbox.handle.process.exec(`git check-ignore --no-index -q -- ${shellQuote(path)}`, { signal }),
    catch: processFailure,
  }).pipe(
    Effect.timeoutOrElse({
      duration: searchDeadline,
      orElse: () => Effect.fail(toolError("timeout", `search timed out after ${searchDeadline}`, path)),
    }),
  );
  if (result.exitCode === 0) return true;
  if (result.exitCode === 1) return false;
  return yield* toolError(
    "exec-failed",
    `search ignore check exited ${result.exitCode}: ${result.stderr.trim()}`,
    path,
  );
});

const isSearchBaseIgnored = Effect.fn("Tools.search.isBaseIgnored")(function* (
  sandbox: WorktreeSandbox,
  base: string,
) {
  const segments = base.split("/");
  const rootScope = yield* loadSearchIgnore(sandbox, "");
  const result = yield* Effect.reduce(
    segments,
    () => ({ ignored: false, scopes: [rootScope] }),
    (state, _segment, index) =>
      Effect.gen(function* () {
        if (state.ignored) return state;
        const path = segments.slice(0, index + 1).join("/");
        const decision = searchIgnoreDecision(state.scopes, path);
        const ignored = decision ?? (yield* isGitIgnored(sandbox, path));
        if (ignored || index === segments.length - 1) return { ...state, ignored };
        const scope = yield* loadSearchIgnore(sandbox, path);
        return { ignored: false, scopes: state.scopes.concat(scope) };
      }),
  );
  return result.ignored;
});

const prepareSearchBase = Effect.fn("Tools.search.prepareBase")(function* (
  sandbox: WorktreeSandbox,
  base: string,
) {
  yield* validateSearchBase(sandbox, base);
  if (base === "") return false;
  return yield* isSearchBaseIgnored(sandbox, base);
});

interface SearchProcess {
  readonly process: SpawnHandle;
  readonly completed: Deferred.Deferred<void>;
  readonly exit: Promise<number>;
}

const awaitSearchExit = (running: SearchProcess) => Effect.interruptible(processCommand(() => running.exit));

const signalSearchProcess = (running: SearchProcess, signal: NodeJS.Signals) =>
  processCommand(() => running.process.kill(signal)).pipe(
    Effect.ignore,
    Effect.andThen(awaitSearchExit(running)),
  );

const killSearchProcess = (running: SearchProcess) =>
  signalSearchProcess(running, "SIGKILL").pipe(Effect.timeout(processReleaseDeadline), Effect.ignore);

const terminateSearchProcess = (running: SearchProcess) =>
  signalSearchProcess(running, "SIGTERM").pipe(
    Effect.timeoutOrElse({
      duration: processReleaseDeadline,
      orElse: () => killSearchProcess(running),
    }),
    Effect.ignore,
  );

const stopSearchProcess = (running: SearchProcess) =>
  Deferred.isDone(running.completed).pipe(
    Effect.flatMap((completed) => (completed ? Effect.void : terminateSearchProcess(running))),
  );

const startSearchProcess = Effect.fn("Tools.search.start")(function* (
  sandbox: WorktreeSandbox,
  command: string,
) {
  const process = yield* Effect.tryPromise({
    try: (signal) => sandbox.handle.process.spawn(command, { signal }),
    catch: processFailure,
  });
  const completed = yield* Deferred.make<void>();
  return { process, completed, exit: process.wait() };
});

const acquireSearchProcess = (sandbox: WorktreeSandbox, command: string) =>
  Effect.acquireRelease(startSearchProcess(sandbox, command), stopSearchProcess, {
    interruptible: true,
  });

const processStream = (chunks: AsyncIterable<string>) => Stream.fromAsyncIterable(chunks, processFailure);

const collectStderr = (chunks: AsyncIterable<string>) =>
  processStream(chunks).pipe(
    Stream.runFold(
      () => "",
      (output, chunk) => `${output}${chunk}`.slice(0, stderrMaxBytes),
    ),
  );

interface CollectedOutput<A> {
  readonly matches: ReadonlyArray<A>;
  readonly buffered: string;
}

const splitRecords = (buffered: string, next: IteratorResult<string>, separator: string) => {
  const records = `${buffered}${next.done ? "" : next.value}`.split(separator);
  if (next.done || records.at(-1) === "") return { buffered: "", records };
  return { buffered: records.at(-1) ?? "", records: records.slice(0, -1) };
};

const collectRecords = <A>(
  records: ReadonlyArray<string>,
  parse: (record: string) => Effect.Effect<Option.Option<A>, ToolError>,
  matches: ReadonlyArray<A>,
  index = 0,
): Effect.Effect<ReadonlyArray<A>, ToolError> => {
  if (matches.length === MAX_MATCHES || index === records.length) return Exit.succeed(matches);
  const record = records[index];
  if (record === undefined || record === "") return collectRecords(records, parse, matches, index + 1);
  if (Buffer.byteLength(record) > outputRecordMaxBytes) {
    return Effect.fail(toolError("exec-failed", "ripgrep output record exceeded the parsing limit"));
  }
  return parse(record).pipe(
    Effect.flatMap((match) =>
      collectRecords(records, parse, matches.concat(Option.toArray(match)), index + 1),
    ),
  );
};

const collectDelimitedOutput = <A>(
  chunks: AsyncIterator<string>,
  separator: string,
  parse: (record: string) => Effect.Effect<Option.Option<A>, ToolError>,
  output: CollectedOutput<A> = { matches: [], buffered: "" },
): Effect.Effect<CollectedOutput<A>, ToolError> =>
  Effect.gen(function* () {
    const next = yield* processCommand(() => chunks.next());
    const { buffered, records } = splitRecords(output.buffered, next, separator);
    if (Buffer.byteLength(buffered) > outputRecordMaxBytes) {
      return yield* toolError("exec-failed", "ripgrep output record exceeded the parsing limit");
    }
    const matches = yield* collectRecords(records, parse, output.matches);
    const collected = { buffered, matches };
    if (next.done || matches.length === MAX_MATCHES) return collected;
    return yield* collectDelimitedOutput(chunks, separator, parse, collected);
  });

const parseGrepMatch = (base: string, include: RegExp | null, matcher: RegExp, record: string) =>
  Effect.gen(function* () {
    const pathSeparator = record.indexOf("\0");
    const lineSeparator = record.indexOf(":", pathSeparator + 1);
    if (pathSeparator <= 0 || lineSeparator === -1) {
      return yield* toolError("exec-failed", "invalid ripgrep output");
    }
    const line = Number(record.slice(pathSeparator + 1, lineSeparator));
    if (!Number.isSafeInteger(line) || line < 1) {
      return yield* toolError("exec-failed", "invalid ripgrep line number");
    }
    const text = record.slice(lineSeparator + 1);
    if (text === omittedLongMatchingLine) return Option.none<GrepMatch>();
    const path = relativeSearchPath(record.slice(0, pathSeparator));
    const included = Option.exists(
      pathWithinBase(base, path),
      (relative) => include === null || include.test(relative),
    );
    if (!included) return Option.none<GrepMatch>();
    if (!matcher.test(text)) return Option.none<GrepMatch>();
    return Option.some({
      path,
      line,
      text,
    } satisfies GrepMatch);
  });

const stopProcessAtMatchLimit = (process: SpawnHandle, matchCount: number) =>
  matchCount < MAX_MATCHES ? Effect.void : Effect.ignore(processCommand(() => process.kill("SIGTERM")));

const stopAtMatchLimit = <A>(process: SpawnHandle, matches: ReadonlyArray<A>) =>
  Effect.as(stopProcessAtMatchLimit(process, matches.length), matches);

const globMatch = (base: string, matcher: RegExp, record: string) => {
  const path = relativeSearchPath(record);
  return pathWithinBase(base, path).pipe(
    Option.filter((relative) => matcher.test(relative)),
    Option.map(() => path),
  );
};

const collectGlobMatches = (process: SpawnHandle, base: string, matcher: RegExp) =>
  collectDelimitedOutput(process.stdout[Symbol.asyncIterator](), "\0", (record) =>
    Effect.succeed(globMatch(base, matcher, record)),
  ).pipe(Effect.flatMap((output) => stopAtMatchLimit(process, output.matches)));

const collectGrepOutput = (process: SpawnHandle, base: string, include: RegExp | null, matcher: RegExp) =>
  collectDelimitedOutput(process.stdout[Symbol.asyncIterator](), "\n", (record) =>
    parseGrepMatch(base, include, matcher, record),
  ).pipe(Effect.flatMap((output) => stopAtMatchLimit(process, output.matches)));

const runSearch = <A>(
  sandbox: WorktreeSandbox,
  command: string,
  base: string,
  collect: (process: SpawnHandle) => Effect.Effect<ReadonlyArray<A>, ToolError>,
) =>
  Effect.gen(function* () {
    const running = yield* acquireSearchProcess(sandbox, command);
    const result = yield* Effect.all(
      {
        matches: collect(running.process),
        stderr: collectStderr(running.process.stderr),
        exitCode: processCommand(() => running.exit),
      },
      { concurrency: "unbounded" },
    );
    yield* Deferred.succeed(running.completed, undefined);
    return { ...result, limitReached: result.matches.length === MAX_MATCHES };
  }).pipe(
    Effect.scoped,
    Effect.timeoutOrElse({
      duration: searchDeadline,
      orElse: () => Effect.fail(toolError("timeout", `search timed out after ${searchDeadline}`, base)),
    }),
  );

const failedSearch = (name: "glob" | "grep", base: string, stderr: string, exitCode: number) =>
  toolError("exec-failed", `${name} search exited ${exitCode}: ${stderr.trim()}`, base);

const searchSucceeded = (limitReached: boolean, exitCode: number) =>
  limitReached || exitCode === 0 || exitCode === 1;

export const GlobArgs = Schema.Struct({
  pattern: Schema.String,
  path: Schema.optional(Schema.String),
});
export type GlobArgs = typeof GlobArgs.Type;

export const runGlob = Effect.fn("Tools.glob")(function* (sandbox: WorktreeSandbox, args: GlobArgs) {
  const base = args.path === undefined ? "" : yield* confine(args.path);
  if (yield* prepareSearchBase(sandbox, base)) return { matches: [] };
  const matcher = globToRegExp(args.pattern);
  const command = searchCommand([
    "--files",
    "--null",
    ...searchArgs,
    ...searchExclusions,
    "--",
    searchTarget(base),
  ]);
  const result = yield* runSearch(sandbox, command, base, (process) =>
    collectGlobMatches(process, base, matcher),
  );
  if (!searchSucceeded(result.limitReached, result.exitCode)) {
    return yield* failedSearch("glob", base, result.stderr, result.exitCode);
  }
  return { matches: result.matches };
});

export const GrepArgs = Schema.Struct({
  pattern: Schema.String,
  path: Schema.optional(Schema.String),
  include: Schema.optional(Schema.String),
});
export type GrepArgs = typeof GrepArgs.Type;

interface GrepMatch {
  readonly path: string;
  readonly line: number;
  readonly text: string;
}

export const runGrep = Effect.fn("Tools.grep")(function* (sandbox: WorktreeSandbox, args: GrepArgs) {
  const compiled = yield* compileRegExp(args.pattern);
  const base = args.path === undefined ? "" : yield* confine(args.path);
  if (yield* prepareSearchBase(sandbox, base)) return { matches: [] };
  const include = args.include === undefined ? null : globToRegExp(args.include);
  const command = searchCommand([
    "--line-number",
    "--with-filename",
    "--null",
    "--no-heading",
    "--color=never",
    `--max-columns=${grepLineMaxBytes}`,
    "--pcre2",
    ...searchArgs,
    ...searchExclusions,
    "--regexp",
    compiled.searchPattern,
    "--",
    searchTarget(base),
  ]);
  const result = yield* runSearch(sandbox, command, base, (process) =>
    collectGrepOutput(process, base, include, compiled.matcher),
  );
  if (searchSucceeded(result.limitReached, result.exitCode)) {
    return { matches: result.matches };
  }
  if (result.stderr.includes("regex parse error") || result.stderr.includes("PCRE2:")) {
    return yield* toolError("invalid-args", `invalid grep pattern: ${result.stderr.trim()}`, base);
  }
  return yield* failedSearch("grep", base, result.stderr, result.exitCode);
});

const javascriptEscapeLetters = "bBcdDfknrsStuvwWx";

const translateJavascriptEscape =
  (pattern: string) => (sequence: string, escaped: string | undefined, offset: number) => {
    if (escaped === undefined) return sequence;
    if (escaped === "v") return "\\x0B";
    if (escaped === "u" && pattern[offset + 2] === "{") return "u";
    if (escaped === "k" && pattern[offset + 2] !== "<") return "k";
    if (!javascriptEscapeLetters.includes(escaped)) return escaped;
    return sequence;
  };

const translateJavascriptPattern = (pattern: string) =>
  pattern.replace(/\\\\|\\([A-Za-z])/g, translateJavascriptEscape(pattern));

const requiresJavascriptFiltering = (pattern: string) =>
  /(?:^|[^\\])(?:\\\\)*(?:\.|\[|\\[1-9bBdDkKsSuWw])/.test(pattern);

const compileRegExp = (pattern: string) =>
  Effect.try({
    try: () => {
      const matcher = RegExp(pattern);
      const searchPattern = requiresJavascriptFiltering(pattern) ? ".*" : translateJavascriptPattern(pattern);
      return { matcher, searchPattern };
    },
    catch: (cause) => toolError("invalid-args", `invalid grep pattern: ${String(cause)}`),
  });

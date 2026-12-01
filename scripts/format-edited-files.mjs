import { spawnSync } from "node:child_process";
import { realpath, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const decodeJson = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown));
const decodeToolEvent = Schema.decodeUnknownOption(
  Schema.Struct({
    hook_event_name: Schema.Literal("PostToolUse"),
    tool_name: Schema.optional(Schema.Unknown),
    tool_input: Schema.optional(Schema.Unknown),
  }),
);
const decodeFilePath = Schema.decodeUnknownOption(Schema.Struct({ file_path: Schema.String }));
const decodePatch = Schema.decodeUnknownOption(Schema.Struct({ command: Schema.String }));
const decodeWorkingDirectory = Schema.decodeUnknownOption(Schema.Struct({ cwd: Schema.String }));

const patchPaths = (patch) =>
  [...patch.matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm)].map((match) => match[1]);

const singleFilePath = (value) =>
  Option.match(decodeFilePath(value), { onNone: () => [], onSome: ({ file_path }) => [file_path] });

const codexPaths = (event) => {
  if (event.tool_name === "apply_patch") {
    return Option.match(decodePatch(event.tool_input), {
      onNone: () => [],
      onSome: ({ command }) => patchPaths(command),
    });
  }
  if (event.tool_name !== "Edit" && event.tool_name !== "Write") return [];
  return singleFilePath(event.tool_input);
};

const pathsFromPayload = (payload) =>
  Option.match(decodeToolEvent(payload), { onNone: () => singleFilePath(payload), onSome: codexPaths });

const within = (path, root) => {
  const fromRoot = relative(root, path);
  return fromRoot !== ".." && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot);
};

// Canonicalize first so a symlink cannot smuggle a write outside the checkout. realpath does not
// resolve hard links, so a second link is the only signal that the file also lives outside.
const eligibleFile = async (path, root, workingDirectory) => {
  try {
    const canonical = await realpath(resolve(workingDirectory, path));
    if (!within(canonical, root)) return null;
    const info = await stat(canonical);
    return info.isFile() && info.nlink === 1 ? canonical : null;
  } catch {
    return null;
  }
};

const eligibleFiles = async (paths, root, workingDirectory) => {
  const candidates = await Promise.all(paths.map((path) => eligibleFile(path, root, workingDirectory)));
  return [...new Set(candidates.filter((path) => path !== null))];
};

const readPayload = async () => {
  if (process.stdin.isTTY) return Option.none();
  try {
    process.stdin.setEncoding("utf8");
    return decodeJson((await Array.fromAsync(process.stdin)).join(""));
  } catch {
    return Option.none();
  }
};

const runTool = (checkout, tool, args) => {
  const result = spawnSync(join(checkout, "node_modules", ".bin", tool), args, {
    cwd: checkout,
    stdio: "inherit",
  });
  if (result.error) {
    console.error(result.error.message);
    return 1;
  }
  return result.status ?? 1;
};

const tidyFiles = (checkout, files) => {
  const lintStatus = runTool(checkout, "oxlint", ["--fix", "--no-error-on-unmatched-pattern", ...files]);
  const formatStatus = runTool(checkout, "oxfmt", [
    "--write",
    "--disable-nested-config",
    "--no-error-on-unmatched-pattern",
    ...files,
  ]);
  return lintStatus || formatStatus;
};

// The hook runs wherever the harness left the agent, so the checkout comes from this file's own
// location rather than the working directory.
const run = async () => {
  const checkout = await realpath(join(import.meta.dirname, ".."));
  const payload = await readPayload();
  if (Option.isNone(payload)) return;
  const paths = pathsFromPayload(payload.value);
  if (paths.length === 0) return;

  const workingDirectory = Option.match(decodeWorkingDirectory(payload.value), {
    onNone: () => process.cwd(),
    onSome: ({ cwd }) => cwd,
  });
  const files = await eligibleFiles(paths, checkout, workingDirectory);
  if (files.length === 0) return;
  process.exitCode = tidyFiles(checkout, files);
};

if (import.meta.main) await run();

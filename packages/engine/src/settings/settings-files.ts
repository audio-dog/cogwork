import type { SettingsFileFault, SettingValues } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as PlatformError from "effect/PlatformError";
import * as Result from "effect/Result";
import type * as Schema from "effect/Schema";

import { type JsoncFault, parseJsoncArray, parseJsoncObject } from "./jsonc-text";

interface ContentsOfRoot {
  readonly object: { readonly values: SettingValues; readonly lines: ReadonlyMap<string, number> };
  readonly list: { readonly values: ReadonlyArray<Schema.Json>; readonly lines: ReadonlyArray<number> };
}

type Root = keyof ContentsOfRoot;

type ParserOfRoot = {
  readonly [R in Root]: (text: string) => Result.Result<ContentsOfRoot[R], JsoncFault>;
};

const contentsOf = <Values, Lines>({ value, lines }: { readonly value: Values; readonly lines: Lines }) => ({
  values: value,
  lines,
});

const parsers: ParserOfRoot = {
  object: (text) => Result.map(parseJsoncObject(text), contentsOf),
  list: (text) => Result.map(parseJsoncArray(text), contentsOf),
};

const noContents: ContentsOfRoot = {
  object: { values: {}, lines: new Map() },
  list: { values: [], lines: [] },
};

const settingsFileRead = <R extends Root>(
  exists: boolean,
  contents: ContentsOfRoot[R],
  fault: SettingsFileFault | null,
) => ({ exists, ...contents, fault });

const readText = <R extends Root>(root: R, text: string) =>
  Result.match(parsers[root](text), {
    onFailure: ({ line, message }) =>
      settingsFileRead<R>(true, noContents[root], { kind: "NotParsed", line, message }),
    onSuccess: (contents) => settingsFileRead<R>(true, contents, null),
  });

const readRegularFile = Effect.fn("readRegularFile")(function* (path: string) {
  const fs = yield* FileSystem.FileSystem;
  const { type } = yield* fs.stat(path);
  if (type === "File") return yield* fs.readFileString(path);
  // A read of a device or of a pipe can have no end, and a link in a Git repository can point to one.
  return yield* PlatformError.badArgument({
    module: "FileSystem",
    method: "readFileString",
    description: `The path is not a file, but a ${type}`,
  });
});

export const readSettingsFile = Effect.fn("readSettingsFile")(<R extends Root>(path: string, root: R) =>
  readRegularFile(path).pipe(
    Effect.map((text) => readText(root, text)),
    Effect.catchReason("PlatformError", "NotFound", () =>
      Effect.succeed(settingsFileRead<R>(false, noContents[root], null)),
    ),
    Effect.tapError((error) => Effect.logWarning("Cogwork cannot read a Settings file", { path, error })),
    Effect.orElseSucceed(() => settingsFileRead<R>(true, noContents[root], { kind: "NotReadable" })),
  ),
);

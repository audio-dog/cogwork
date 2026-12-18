import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { DecisionsError } from "./decisions-error.ts";
import { namesInScenarioListing, namesInText, ScenarioListing, textProofPlaces } from "./proof-names.ts";
import type { SpecFile } from "./report.ts";
import { indexRows, specFolders, specNames } from "./row-index.ts";
import { ResultFile, RowFile } from "./row.ts";
import { runCommand } from "./subprocess.ts";

const rowsFolder = "docs/decisions/rows";
const resultsFolder = "docs/decisions/results";
const scenariosFolder = "packages/scenarios";

const cannotRead = (file: string) => (cause: { readonly message: string }) =>
  new DecisionsError({ message: `${file}: ${cause.message}` });

const strict = { onExcessProperty: "error" } as const;
const decodeRowFile = Schema.decodeUnknownEffect(RowFile, strict);
const decodeResultFile = Schema.decodeUnknownEffect(ResultFile, strict);
const decodeScenarioListing = Schema.decodeUnknownEffect(ScenarioListing);

const readFiles = Effect.fn("Decisions.readFiles")(function* (
  root: string,
  folder: string,
  extension: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const absolute = path.join(root, folder);
  const exists = yield* fs.exists(absolute).pipe(Effect.mapError(cannotRead(folder)));
  if (!exists) return [];
  const names = yield* fs.readDirectory(absolute).pipe(Effect.mapError(cannotRead(folder)));
  const files = names
    .values()
    .filter((name) => name.endsWith(extension))
    .map((name) => path.join(folder, name))
    .toArray()
    .toSorted();
  return yield* Effect.forEach(
    files,
    (file) =>
      fs.readFileString(path.join(root, file)).pipe(
        Effect.map((text) => ({ path: file, text })),
        Effect.mapError(cannotRead(file)),
      ),
    { concurrency: 16 },
  );
});

export const readRowIndex = Effect.fn("Decisions.readRowIndex")(function* (root: string) {
  const files = yield* readFiles(root, rowsFolder, ".json");
  const rows = yield* Effect.forEach(
    files,
    ({ path, text }) => decodeRowFile(text).pipe(Effect.mapError(cannotRead(path))),
    { concurrency: "unbounded" },
  );
  return indexRows(rows.flat());
});

export const readResults = Effect.fn("Decisions.readResults")(function* (root: string) {
  const files = yield* readFiles(root, resultsFolder, ".json");
  const results = yield* Effect.forEach(
    files,
    ({ path, text }) => decodeResultFile(text).pipe(Effect.mapError(cannotRead(path))),
    { concurrency: "unbounded" },
  );
  return results.flat();
});

export const readSpecFiles = Effect.fn("Decisions.readSpecFiles")(function* (root: string) {
  const files = yield* Effect.forEach(
    specNames,
    (spec) =>
      Effect.map(readFiles(root, specFolders[spec], ".md"), (found) =>
        found.map((file): SpecFile => ({ spec, path: file.path, text: file.text })),
      ),
    { concurrency: "unbounded" },
  );
  return files.flat();
});

const readTextProofNames = Effect.fn("Decisions.readTextProofNames")(function* (
  root: string,
  place: (typeof textProofPlaces)[number],
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const listed = yield* runCommand(
    "git ls-files",
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--deduplicate", "--", ...place.pathspecs],
    root,
  );
  const names = yield* Effect.forEach(
    listed.split("\n").filter((file) => file !== ""),
    (file) =>
      // The index lists a file that the working tree no longer has.
      fs.readFileString(path.join(root, file)).pipe(
        Effect.map((text) => namesInText(place, file, text)),
        Effect.catchTag("PlatformError", () => Effect.succeed([])),
      ),
    { concurrency: 16 },
  );
  return names.flat();
});

const readScenarioProofNames = Effect.fn("Decisions.readScenarioProofNames")(function* (root: string) {
  const path = yield* Path.Path;
  const folder = path.join(root, scenariosFolder);
  const listing = yield* runCommand(
    "playwright test --list",
    path.join(folder, "node_modules/.bin/playwright"),
    ["test", "--list", "--reporter=json"],
    folder,
  );
  const decoded = yield* decodeScenarioListing(listing).pipe(
    Effect.mapError(cannotRead("the list of the Scenarios")),
  );
  return namesInScenarioListing(decoded);
});

export const readProofNames = Effect.fn("Decisions.readProofNames")(function* (root: string) {
  const [scenarioNames, textNames] = yield* Effect.all(
    [
      readScenarioProofNames(root),
      Effect.forEach(textProofPlaces, (place) => readTextProofNames(root, place), {
        concurrency: "unbounded",
      }),
    ],
    { concurrency: "unbounded" },
  );
  return [...scenarioNames, ...textNames.flat()];
});

export const writeFile = Effect.fn("Decisions.writeFile")(function* (
  root: string,
  file: string,
  text: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.writeFileString(path.join(root, file), text).pipe(Effect.mapError(cannotRead(file)));
});

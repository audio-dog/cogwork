import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import { AreaFile, AuditFile, type Root, RootFile } from "./area.ts";
import { DecisionsError } from "./decisions-error.ts";
import type { SpecFile } from "./printed-view.ts";
import { namesInScenarioListing, namesInText, ScenarioListing, textProofPlaces } from "./proof-names.ts";
import { indexRows, specFolders, specNames } from "./row-index.ts";
import { ResultFile, RowFile } from "./row.ts";
import { type RunCommand, runCommandWith } from "./subprocess.ts";

const rowsFolder = "docs/decisions/rows";
const resultsFolder = "docs/decisions/results";
const areasFolder = "docs/decisions/areas";
const auditsFolder = "docs/decisions/audits";
const referenceFolder = "docs/decisions/reference";
const scenariosFolder = "packages/scenarios";

const cannotRead = (file: string) => (cause: { readonly message: string }) =>
  new DecisionsError({ message: `${file}: ${cause.message}` });

const strict = { onExcessProperty: "error" } as const;
const decodeRowFile = Schema.decodeUnknownEffect(RowFile, strict);
const decodeResultFile = Schema.decodeUnknownEffect(ResultFile, strict);
const decodeAreaFile = Schema.decodeUnknownEffect(AreaFile, strict);
const decodeAuditFile = Schema.decodeUnknownEffect(AuditFile, strict);
const decodeRootFile = Schema.decodeUnknownEffect(RootFile, strict);
const decodeScenarioListing = Schema.decodeUnknownEffect(ScenarioListing);

const linesOf = (text: string) => text.split("\n").filter((line) => line !== "");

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

const readJsonFiles = Effect.fn("Decisions.readJsonFiles")(function* <A>(
  root: string,
  folder: string,
  decode: (text: string) => Effect.Effect<ReadonlyArray<A>, Schema.SchemaError>,
) {
  const files = yield* readFiles(root, folder, ".json");
  const decoded = yield* Effect.forEach(
    files,
    ({ path, text }) => decode(text).pipe(Effect.mapError(cannotRead(path))),
    { concurrency: "unbounded" },
  );
  return decoded.flat();
});

export const readRowIndex = (root: string) =>
  Effect.map(readJsonFiles(root, rowsFolder, decodeRowFile), indexRows);

export const readResults = (root: string) => readJsonFiles(root, resultsFolder, decodeResultFile);

export const readAreas = (root: string) => readJsonFiles(root, areasFolder, decodeAreaFile);

export const readAudits = (root: string) => readJsonFiles(root, auditsFolder, decodeAuditFile);

const checkoutFolder = Effect.fn("Decisions.checkoutFolder")(function* (
  run: RunCommand,
  root: string,
  folder: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const exists = (place: string) => fs.exists(place).pipe(Effect.mapError(cannotRead(folder)));
  const inThisCheckout = path.join(root, folder);
  if (yield* exists(inThisCheckout)) return inThisCheckout;
  // A Git worktree does not have the ignored folders of the main checkout.
  const gitFolder = yield* run(
    "git rev-parse --git-common-dir",
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir"],
    root,
  );
  const inMainCheckout = path.join(path.dirname(gitFolder.trim()), folder);
  if (yield* exists(inMainCheckout)) return inMainCheckout;
  return yield* new DecisionsError({ message: `${folder}: the checkout of the reference is not there` });
});

const filesOfRoot = Effect.fn("Decisions.filesOfRoot")(function* (run: RunCommand, root: string, each: Root) {
  if (each.checkout === undefined) return { root: each, files: [] };
  const { folder, commit } = each.checkout;
  const place = yield* checkoutFolder(run, root, folder);
  const head = yield* run(`git rev-parse HEAD in ${folder}`, "git", ["rev-parse", "HEAD"], place);
  if (head.trim() !== commit) {
    return yield* new DecisionsError({
      message: `${folder} is at ${head.trim()}, and ${each.name} names the commit ${commit}`,
    });
  }
  // With `-z`, Git does not put a path with a special character into quotation marks.
  const listed = yield* run(`git ls-files in ${folder}`, "git", ["ls-files", "-z"], place);
  return { root: each, files: listed.split("\0").filter((file) => file !== "") };
});

export const readRootFiles = Effect.fn("Decisions.readRootFiles")(function* (root: string) {
  const run = runCommandWith(yield* ChildProcessSpawner.ChildProcessSpawner);
  const roots = yield* readJsonFiles(root, referenceFolder, decodeRootFile);
  return yield* Effect.forEach(roots, (each) => filesOfRoot(run, root, each), { concurrency: "unbounded" });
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
  run: RunCommand,
  root: string,
  place: (typeof textProofPlaces)[number],
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const listed = yield* run(
    "git ls-files",
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--deduplicate", "--", ...place.pathspecs],
    root,
  );
  const names = yield* Effect.forEach(
    linesOf(listed),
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

const readScenarioProofNames = Effect.fn("Decisions.readScenarioProofNames")(function* (
  run: RunCommand,
  root: string,
) {
  const path = yield* Path.Path;
  const folder = path.join(root, scenariosFolder);
  const listing = yield* run(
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
  const run = runCommandWith(yield* ChildProcessSpawner.ChildProcessSpawner);
  const [scenarioNames, textNames] = yield* Effect.all(
    [
      readScenarioProofNames(run, root),
      Effect.forEach(textProofPlaces, (place) => readTextProofNames(run, root, place), {
        concurrency: "unbounded",
      }),
    ],
    { concurrency: "unbounded" },
  );
  return [...scenarioNames, ...textNames.flat()];
});

export const readCommitsHeldBy = Effect.fn("Decisions.readCommitsHeldBy")(function* (
  root: string,
  runs: ReadonlyArray<{ readonly journey: string; readonly commit: string }>,
) {
  const run = runCommandWith(yield* ChildProcessSpawner.ChildProcessSpawner);
  const historyOf = ([commit, ofCommit]: readonly [string, ReadonlyArray<{ readonly journey: string }>]) => {
    const journeys = ofCommit.map(({ journey }) => journey).join(", ");
    const label = `git rev-list ${commit} (a live run of ${journeys} in docs/decisions/results; \`git fetch\`, or run the journey again)`;
    return run(label, "git", ["rev-list", commit], root).pipe(
      Effect.map((listed) => [commit, new Set(linesOf(listed))] as const),
    );
  };
  const histories = yield* Effect.forEach(
    Map.groupBy(runs, ({ commit }) => commit),
    historyOf,
    {
      concurrency: 4,
    },
  );
  return new Map(histories);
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

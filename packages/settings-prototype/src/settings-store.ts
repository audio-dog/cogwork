import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import type * as JsonSchema from "effect/JsonSchema";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import {
  appendListItem,
  parseJsoncArray,
  parseJsoncObject,
  removeObjectKey,
  setObjectKey,
} from "./jsonc-text";
import { KeybindingRule } from "./keybinding-rule";
import {
  settingsFileOfScope,
  type SettingDefinition,
  type SettingRegistry,
  type SettingsFileKind,
} from "./setting-definition";
import {
  commandTextHash,
  resolveSetting,
  settingsFileProblems,
  type Resolved,
  type SettingValues,
} from "./setting-resolution";
import { makeSettingsFileIo, type JsoncFileSpec, type JsoncFileState } from "./settings-file-io";
import { watchFileBelow } from "./settings-file-watch";
import { jsonSchemaText, keybindingsJsonSchema, settingsJsonSchema } from "./settings-json-schema";
import {
  emptyProjectSettingsFiles,
  emptySettingsFile,
  layersOf,
  type KeybindingsFile,
  type ProjectId,
  type ProjectSettingsFiles,
  type SettingsFile,
  type SettingsSnapshot,
} from "./settings-snapshot";

export interface SettingsProject {
  readonly id: ProjectId;
  readonly folder: string;
}

export interface SettingsStoreConfig {
  readonly dataFolder: string;
  readonly projects: ReadonlyArray<SettingsProject>;
  readonly registry: SettingRegistry;
}

/** Where the daemon writes a value. The Project file is not a target: the daemon never writes it. */
export type SettingsTarget =
  | { readonly _tag: "Machine" }
  | { readonly _tag: "Project"; readonly project: ProjectId };

export class SettingsWriteRefused extends Schema.TaggedError<
  SettingsWriteRefused,
  { readonly brand: unique symbol }
>()("SettingsWriteRefused", {
  reason: Schema.Literals(["file-not-valid", "value-not-valid", "scope-not-permitted", "unknown-project"]),
  message: Schema.String,
}) {}

type WriteError = SettingsWriteRefused | PlatformError.PlatformError;

export interface SettingsStoreService {
  /** The files as Cogwork has them now. `SubscriptionRef.changes` gives each later state. */
  readonly snapshot: SubscriptionRef.SubscriptionRef<SettingsSnapshot>;
  /** The value of a setting and its source, for one Project or for a thread with no Project. */
  readonly get: <A>(definition: SettingDefinition<A>, project?: ProjectId) => Effect.Effect<Resolved<A>>;
  readonly set: <A>(
    definition: SettingDefinition<A>,
    value: A,
    target: SettingsTarget,
  ) => Effect.Effect<void, WriteError>;
  readonly reset: <A>(
    definition: SettingDefinition<A>,
    target: SettingsTarget,
  ) => Effect.Effect<void, WriteError>;
  readonly addKeybindingRule: (rule: KeybindingRule) => Effect.Effect<void, WriteError>;
  /** In the build, only the app window does this, and the row is in the Control store (ADR 0069). */
  readonly turnOn: (project: ProjectId, key: string, text: string) => Effect.Effect<void>;
}

export class SettingsStore extends Context.Service<SettingsStore, SettingsStoreService>()(
  "@cogwork/settings-prototype/settings-store/SettingsStore",
) {}

const debounce = "100 millis";

interface Watched<A> {
  readonly spec: JsoncFileSpec<A>;
  readonly put: (snapshot: SettingsSnapshot, state: JsoncFileState<A>) => SettingsSnapshot;
}

const decodeRule = Schema.decodeUnknownResult(KeybindingRule);

const keybindingsOf = (state: JsoncFileState<ReadonlyArray<unknown>>): KeybindingsFile => {
  const decoded = state.value.map((rule) => decodeRule(rule));
  return {
    rules: decoded.flatMap((rule) => (Result.isSuccess(rule) ? [rule.success] : [])),
    fault: state.fault,
    ignored: decoded.flatMap((rule, index) => (Result.isFailure(rule) ? [index] : [])),
  };
};

const withProject = (
  snapshot: SettingsSnapshot,
  project: ProjectId,
  change: (files: ProjectSettingsFiles) => ProjectSettingsFiles,
): SettingsSnapshot => ({
  ...snapshot,
  projects: new Map(snapshot.projects).set(
    project,
    change(snapshot.projects.get(project) ?? emptyProjectSettingsFiles),
  ),
});

const refuse = (reason: SettingsWriteRefused["reason"], message: string) =>
  new SettingsWriteRefused({ reason, message });

export const make = Effect.fn("SettingsStore.make")(function* (config: SettingsStoreConfig) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const io = makeSettingsFileIo(fs, path);
  const { dataFolder, registry } = config;
  const cache = path.join(dataFolder, "cache");
  const schemas = path.join(cache, "schemas");

  const settingsFileOf = (kind: SettingsFileKind, state: JsoncFileState<SettingValues>): SettingsFile => ({
    values: state.value,
    fault: state.fault,
    problems: settingsFileProblems(registry, kind, state.value),
  });

  const machine: Watched<SettingValues> = {
    spec: {
      anchor: dataFolder,
      segments: ["settings.jsonc"],
      lastGood: path.join(cache, "settings", "machine.json"),
      parse: parseJsoncObject,
      empty: {},
    },
    put: (snapshot, state) => ({ ...snapshot, machine: settingsFileOf("machine", state) }),
  };

  const keybindings: Watched<ReadonlyArray<unknown>> = {
    spec: {
      anchor: dataFolder,
      segments: ["keybindings.jsonc"],
      lastGood: path.join(cache, "settings", "keybindings.json"),
      parse: parseJsoncArray,
      empty: [],
    },
    put: (snapshot, state) => ({ ...snapshot, keybindings: keybindingsOf(state) }),
  };

  const projectOverlay = (project: ProjectId): Watched<SettingValues> => ({
    spec: {
      anchor: dataFolder,
      segments: ["projects", project, "settings.jsonc"],
      lastGood: path.join(cache, "settings", "projects", project, "project.json"),
      parse: parseJsoncObject,
      empty: {},
    },
    put: (snapshot, state) =>
      withProject(snapshot, project, (files) => ({ ...files, project: settingsFileOf("project", state) })),
  });

  const projectFile = (project: SettingsProject): Watched<SettingValues> => ({
    spec: {
      anchor: project.folder,
      segments: [".cogwork", "settings.jsonc"],
      lastGood: path.join(cache, "settings", "projects", project.id, "project-file.json"),
      parse: parseJsoncObject,
      empty: {},
    },
    put: (snapshot, state) =>
      withProject(snapshot, project.id, (files) => ({
        ...files,
        projectFile: settingsFileOf("projectFile", state),
      })),
  });

  const lock = yield* Semaphore.make(1);
  const snapshot = yield* SubscriptionRef.make<SettingsSnapshot>({
    machine: emptySettingsFile,
    keybindings: { rules: [], fault: Option.none(), ignored: [] },
    projects: new Map(config.projects.map((project) => [project.id, emptyProjectSettingsFiles])),
  });

  const reload = <A>(watched: Watched<A>) =>
    Effect.flatMap(io.load(watched.spec), (state) =>
      SubscriptionRef.update(snapshot, (current) => watched.put(current, state)),
    );

  /** A change on the disk reaches the snapshot after the debounce: an editor can make more than one event for one save. */
  const follow = <A>(watched: Watched<A>) =>
    watchFileBelow(watched.spec.anchor, watched.spec.segments).pipe(
      Stream.debounce(debounce),
      Stream.runForEach(() => Semaphore.withPermit(lock)(reload(watched))),
      Effect.forkScoped,
    );

  const start = <A>(watched: Watched<A>) => Effect.andThen(follow(watched), reload(watched));

  const writeSchema = (name: string, schema: JsonSchema.JsonSchema) =>
    io.writeText(path.join(schemas, name), jsonSchemaText(schema));

  yield* fs.makeDirectory(dataFolder, { recursive: true });
  yield* writeSchema("settings.schema.json", settingsJsonSchema(registry, { file: "machine" }));
  yield* writeSchema("project-settings.schema.json", settingsJsonSchema(registry, { file: "project" }));
  yield* writeSchema("project-file.schema.json", settingsJsonSchema(registry, { file: "projectFile" }));
  yield* writeSchema("keybindings.schema.json", keybindingsJsonSchema());
  yield* start(machine);
  yield* start(keybindings);
  yield* Effect.forEach(
    config.projects,
    (project) => Effect.andThen(start(projectOverlay(project.id)), start(projectFile(project))),
    { concurrency: 1 },
  );

  const targetOf = (target: SettingsTarget) => {
    if (target._tag === "Machine") {
      return Effect.succeed({ kind: "machine" as const, watched: machine, schema: "settings.schema.json" });
    }
    if (!config.projects.some((project) => project.id === target.project)) {
      return Effect.fail(refuse("unknown-project", `Cogwork has no Project ${target.project}.`));
    }
    return Effect.succeed({
      kind: "project" as const,
      watched: projectOverlay(target.project),
      schema: "project-settings.schema.json",
    });
  };

  /** A new file names its schema, with a path from the file, so that an editor completes its keys. */
  const newFileText = (file: string, schema: string) => {
    const address = path.relative(path.dirname(file), path.join(schemas, schema)).split(path.sep).join("/");
    return setObjectKey("", "$schema", address.startsWith(".") ? address : `./${address}`);
  };

  /**
   * Reads the file again before the change, because the watch can be late. A file that does not
   * parse gets no write: the person repairs it first. The snapshot gets the fault before the
   * refusal, so the caller that is refused can show the line.
   */
  const edit = Effect.fn("SettingsStore.edit")(function* <A>(
    watched: Watched<A>,
    emptyText: string,
    change: (text: string) => string,
  ) {
    const file = io.fileOf(watched.spec);
    const text = Option.getOrElse(yield* io.readText(file), () => emptyText);
    const parsed = watched.spec.parse(text);
    if (parsed._tag === "NotValid") {
      const fault = parsed.faults[0];
      yield* reload(watched);
      return yield* refuse(
        "file-not-valid",
        `${file} does not parse (line ${fault?.line}: ${fault?.message}). Cogwork did not change it.`,
      );
    }
    const edited = change(text);
    if (edited !== text) yield* io.writeText(file, edited);
    yield* reload(watched);
  });

  const editSetting = <A>(
    definition: SettingDefinition<A>,
    target: SettingsTarget,
    change: (text: string) => string,
  ) =>
    Effect.gen(function* () {
      const { kind, watched, schema } = yield* targetOf(target);
      if (!definition.scopes.some((scope) => settingsFileOfScope[scope] === kind)) {
        return yield* refuse(
          "scope-not-permitted",
          `The setting ${definition.key} cannot have a value there.`,
        );
      }
      yield* edit(watched, newFileText(io.fileOf(watched.spec), schema), change);
    }).pipe(Semaphore.withPermit(lock));

  return SettingsStore.of({
    snapshot,
    get: (definition, project) =>
      Effect.map(SubscriptionRef.get(snapshot), (current) =>
        resolveSetting(definition, layersOf(current, Option.fromUndefinedOr(project))),
      ),
    set: (definition, value, target) =>
      Effect.gen(function* () {
        const checked = Schema.decodeUnknownResult(definition.schema)(value);
        if (Result.isFailure(checked)) return yield* refuse("value-not-valid", checked.failure.message);
        yield* editSetting(definition, target, (text) => setObjectKey(text, definition.key, checked.success));
      }),
    reset: (definition, target) =>
      editSetting(definition, target, (text) => removeObjectKey(text, definition.key)),
    addKeybindingRule: (rule) =>
      edit(keybindings, "", (text) => appendListItem(text, rule)).pipe(Semaphore.withPermit(lock)),
    turnOn: (project, key, text) =>
      SubscriptionRef.update(snapshot, (current) =>
        withProject(current, project, (files) => ({
          ...files,
          turnedOn: [...files.turnedOn, { key, sha256: commandTextHash(text) }],
        })),
      ),
  });
});

export const layer = (config: SettingsStoreConfig) => Layer.effect(SettingsStore, make(config));

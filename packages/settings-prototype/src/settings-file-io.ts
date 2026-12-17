import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import type * as Path from "effect/Path";

import type { JsoncFault, ParsedJsonc } from "./jsonc-text";

/** One file that a person can edit by hand, and the copy of its last good value in `cache/`. */
export interface JsoncFileSpec<A> {
  /** A folder that exists. The watch starts there. */
  readonly anchor: string;
  /** The file, below the anchor. */
  readonly segments: readonly [string, ...Array<string>];
  readonly lastGood: string;
  readonly parse: (text: string) => ParsedJsonc<A>;
  readonly empty: A;
}

/**
 * The value that applies. When the file does not parse, or Cogwork cannot read it, `fault` has the
 * first fault, and `value` is the last good value, or the empty value when there is no copy.
 */
export interface JsoncFileState<A> {
  readonly value: A;
  readonly fault: Option.Option<JsoncFault>;
}

const cannotRead: JsoncFault = { message: "Cogwork cannot read the file.", line: 1, column: 1 };

export const makeSettingsFileIo = (fs: FileSystem.FileSystem, path: Path.Path) => {
  const fileOf = <A>(spec: JsoncFileSpec<A>) => path.join(spec.anchor, ...spec.segments);

  const readText = (file: string) =>
    Effect.gen(function* () {
      if (!(yield* fs.exists(file))) return Option.none<string>();
      return Option.some(yield* fs.readFileString(file));
    });

  /**
   * Writes through a symbolic link, so that a Settings file that a person keeps in another folder
   * stays a link. The rename makes the write atomic: a reader never sees a part of the text.
   */
  const writeText = Effect.fn("SettingsFileIo.writeText")(function* (file: string, text: string) {
    yield* fs.makeDirectory(path.dirname(file), { recursive: true });
    const target = (yield* fs.exists(file)) ? yield* fs.realPath(file) : file;
    const temporary = `${target}.cogwork-write`;
    yield* fs.writeFileString(temporary, text);
    yield* fs.rename(temporary, target);
  });

  const readLastGood = <A>(spec: JsoncFileSpec<A>) =>
    readText(spec.lastGood).pipe(
      Effect.map(Option.map(spec.parse)),
      Effect.map((copy) =>
        Option.isSome(copy) && copy.value._tag === "Good" ? copy.value.value : spec.empty,
      ),
      Effect.orElseSucceed(() => spec.empty),
    );

  const keepLastGood = <A>(spec: JsoncFileSpec<A>, value: A) =>
    Effect.gen(function* () {
      const text = JSON.stringify(value);
      const copy = yield* readText(spec.lastGood);
      if (Option.isSome(copy) && copy.value === text) return;
      yield* writeText(spec.lastGood, text);
    });

  const faulty = <A>(spec: JsoncFileSpec<A>, fault: JsoncFault) =>
    Effect.map(readLastGood(spec), (value): JsoncFileState<A> => ({ value, fault: Option.some(fault) }));

  /**
   * The state of the file now. A file that does not exist is not a fault: the person removed each
   * value, so the empty value applies and the copy goes.
   */
  const load = <A>(spec: JsoncFileSpec<A>): Effect.Effect<JsoncFileState<A>> =>
    Effect.gen(function* () {
      const text = yield* readText(fileOf(spec));
      if (Option.isNone(text)) {
        yield* fs.remove(spec.lastGood, { force: true });
        return { value: spec.empty, fault: Option.none() };
      }
      const parsed = spec.parse(text.value);
      if (parsed._tag === "NotValid") return yield* faulty(spec, parsed.faults[0] ?? cannotRead);
      yield* keepLastGood(spec, parsed.value);
      return { value: parsed.value, fault: Option.none() };
    }).pipe(
      Effect.catch((error) =>
        Effect.logWarning("Cogwork cannot read a settings file", { file: fileOf(spec), error }).pipe(
          Effect.andThen(faulty(spec, cannotRead)),
        ),
      ),
    );

  return { fileOf, readText, writeText, load };
};

export type SettingsFileIo = ReturnType<typeof makeSettingsFileIo>;

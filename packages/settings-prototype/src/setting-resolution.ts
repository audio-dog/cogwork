import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import {
  settingsFileOfScope,
  type SettingDefinition,
  type SettingRegistry,
  type SettingsFileKind,
  type SettingSource,
} from "./setting-definition";

export type SettingValues = Readonly<Record<string, unknown>>;

/** The "on" state of a custom worktree command: a row of the Control store (ADR 0069). */
export interface TurnedOnCommand {
  readonly key: string;
  readonly sha256: string;
}

export interface ProjectSettingsLayers {
  readonly projectFile: SettingValues;
  readonly project: SettingValues;
  readonly turnedOn: ReadonlyArray<TurnedOnCommand>;
}

/** The values that apply to one read. A thread with no Project has only the machine. */
export interface SettingsLayers {
  readonly machine: SettingValues;
  readonly project: Option.Option<ProjectSettingsLayers>;
}

export type SettingProblem =
  | { readonly _tag: "UnknownKey"; readonly file: SettingsFileKind; readonly key: string }
  | { readonly _tag: "ScopeNotPermitted"; readonly file: SettingsFileKind; readonly key: string }
  | {
      readonly _tag: "ValueNotValid";
      readonly file: SettingsFileKind;
      readonly key: string;
      readonly message: string;
    };

export interface Resolved<A> {
  readonly value: A;
  readonly source: SettingSource;
  /** The value of the Project file, when that value is an Offer. It is `value` only while a person turned it on. */
  readonly offered: Option.Option<A>;
  readonly problems: ReadonlyArray<SettingProblem>;
}

export const commandTextHash = (text: string) => bytesToHex(sha256(new TextEncoder().encode(text)));

type Reading<A> =
  | { readonly _tag: "Absent" }
  | { readonly _tag: "Problem"; readonly problem: SettingProblem }
  | { readonly _tag: "Offer"; readonly value: A }
  | { readonly _tag: "Value"; readonly file: SettingsFileKind; readonly value: A };

const absent: Reading<never> = { _tag: "Absent" };

const permits = (definition: SettingDefinition<unknown>, file: SettingsFileKind) =>
  definition.scopes.some((scope) => settingsFileOfScope[scope] === file);

const isTurnedOn = (key: string, text: string, turnedOn: ReadonlyArray<TurnedOnCommand>) =>
  turnedOn.some((row) => row.key === key && row.sha256 === commandTextHash(text));

const readFile = <A>(
  definition: SettingDefinition<A>,
  file: SettingsFileKind,
  values: SettingValues,
  turnedOn: ReadonlyArray<TurnedOnCommand>,
): Reading<A> => {
  const { key } = definition;
  if (!Object.hasOwn(values, key)) return absent;
  if (!permits(definition, file))
    return { _tag: "Problem", problem: { _tag: "ScopeNotPermitted", file, key } };
  const decoded = Schema.decodeUnknownResult(definition.schema)(values[key]);
  if (Result.isFailure(decoded)) {
    return {
      _tag: "Problem",
      problem: { _tag: "ValueNotValid", file, key, message: decoded.failure.message },
    };
  }
  const value = decoded.success;
  if (file !== "projectFile" || definition.projectFileValue === "data") return { _tag: "Value", file, value };
  if (definition.projectFileValue === "offer-to-import") return { _tag: "Offer", value };
  if (!Predicate.isString(value) || isTurnedOn(key, value, turnedOn)) return { _tag: "Value", file, value };
  return { _tag: "Offer", value };
};

const readingsOf = <A>(
  definition: SettingDefinition<A>,
  layers: SettingsLayers,
): ReadonlyArray<Reading<A>> => {
  const machine = readFile(definition, "machine", layers.machine, []);
  return Option.match(layers.project, {
    onNone: () => [machine],
    onSome: (project) => [
      readFile(definition, "project", project.project, project.turnedOn),
      readFile(definition, "projectFile", project.projectFile, project.turnedOn),
      machine,
    ],
  });
};

/**
 * The value of a setting and the source of that value. The order of the sources, from high to low:
 * the Project, the Project file, the machine, the default. A higher source replaces the full value.
 * A value that is not valid is a problem, and the next source applies.
 */
export const resolveSetting = <A>(definition: SettingDefinition<A>, layers: SettingsLayers): Resolved<A> => {
  const readings = readingsOf(definition, layers);
  const problems = readings.flatMap((reading) => (reading._tag === "Problem" ? [reading.problem] : []));
  const fileValue = readings.find((reading) => reading._tag === "Value");
  const offer = readings.find((reading) => reading._tag === "Offer");
  const turnedOnOffer =
    fileValue?.file === "projectFile" && definition.projectFileValue !== "data" ? fileValue : offer;
  return {
    value: fileValue === undefined ? definition.default : fileValue.value,
    source: fileValue?.file ?? "default",
    offered: Option.fromUndefinedOr(turnedOnOffer).pipe(Option.map((reading) => reading.value)),
    problems,
  };
};

const keyProblem = (
  registry: SettingRegistry,
  file: SettingsFileKind,
  values: SettingValues,
  key: string,
): ReadonlyArray<SettingProblem> =>
  Option.match(registry.lookup(key), {
    onNone: () => [{ _tag: "UnknownKey", file, key }],
    onSome: (definition) => {
      const reading = readFile(definition, file, values, []);
      return reading._tag === "Problem" ? [reading.problem] : [];
    },
  });

/** Each problem of one Settings file, for the Settings pages. A `$schema` key is permitted (ADR 0069). */
export const settingsFileProblems = (
  registry: SettingRegistry,
  file: SettingsFileKind,
  values: SettingValues,
): ReadonlyArray<SettingProblem> =>
  Object.keys(values)
    .filter((key) => key !== "$schema")
    .flatMap((key) => keyProblem(registry, file, values, key));

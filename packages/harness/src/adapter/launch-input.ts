import * as Equal from "effect/Equal";
import type * as Redacted from "effect/Redacted";
import * as Struct from "effect/Struct";

type EnvironmentVariables = Readonly<Record<string, string | Redacted.Redacted<string>>>;

export interface HarnessAccount {
  readonly id: string;
  readonly folder: string | null;
  readonly binaryPath: string | null;
  readonly launchArguments: ReadonlyArray<string>;
  readonly variables: EnvironmentVariables;
}

export interface LaunchInput {
  readonly harness: "claude" | "codex" | "cursor";
  readonly account: HarnessAccount;
  readonly folder: string;
  readonly folders: ReadonlyArray<{ readonly path: string; readonly prefix: string }>;
  readonly environment: EnvironmentVariables;
  readonly cogworkEntry: { readonly address: string; readonly token: Redacted.Redacted<string> } | null;
  readonly model: string | null;
  readonly readsPersonSettings: boolean;
  /** Only Claude Code reads it, in place of `readsPersonSettings`. */
  readonly settingSources?: ReadonlyArray<"user" | "project" | "local">;
}

export type LaunchField = keyof LaunchInput;

export type CanChange = (atStart: LaunchInput, field: LaunchField) => boolean;

const comparedValue = (input: LaunchInput, field: LaunchField) =>
  field === "cogworkEntry" ? input.cogworkEntry?.address : input[field];

export const changedLaunchFields = (one: LaunchInput, other: LaunchInput): ReadonlyArray<LaunchField> =>
  [...new Set([...Struct.keys(one), ...Struct.keys(other)])].filter(
    (field) => !Equal.equals(comparedValue(one, field), comparedValue(other, field)),
  );

interface LiveProcessInputs {
  readonly atStart: LaunchInput;
  readonly current: LaunchInput;
}

export const compareLaunchInputs = (
  canChange: CanChange | undefined,
  { atStart, current }: LiveProcessInputs,
  next: LaunchInput,
) => {
  const fields = changedLaunchFields(current, next);
  if (fields.length === 0) return "same";
  return fields.every((field) => canChange?.(atStart, field)) ? "change-in-process" : "new-process";
};

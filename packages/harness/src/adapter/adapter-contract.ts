import type { StreamChunk } from "@tanstack/ai";
import * as Data from "effect/Data";
import type * as Effect from "effect/Effect";
import type * as PlatformError from "effect/PlatformError";
import type { ExitStatus } from "effect/process/ChildProcessSpawner";
import type * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import type * as Scope from "effect/Scope";
import type * as Stream from "effect/Stream";

import type { HarnessCapabilities } from "./capabilities";
import { RunErrorCode } from "./error-code";
import type { CanChange, EnvironmentVariables, LaunchInput } from "./launch-input";

export class HarnessConnectionError extends Schema.TaggedError<
  HarnessConnectionError,
  { readonly brand: unique symbol }
>()("HarnessConnectionError", { code: RunErrorCode, message: Schema.String }) {}

export interface ProcessCommand {
  readonly command: string;
  readonly arguments: ReadonlyArray<string | Redacted.Redacted<string>>;
  readonly folder: string;
  readonly environment: EnvironmentVariables;
}

export interface HarnessProcess {
  readonly output: Stream.Stream<Uint8Array, PlatformError.PlatformError>;
  readonly write: (bytes: Uint8Array) => Effect.Effect<void, PlatformError.PlatformError>;
  readonly endInput: Effect.Effect<void>;
  readonly exit: Effect.Effect<ExitStatus, PlatformError.PlatformError>;
}

export interface ConnectInput {
  readonly launchInput: LaunchInput;
  readonly nativeHandle: string | null;
  readonly startProcess: (
    command: ProcessCommand,
  ) => Effect.Effect<HarnessProcess, PlatformError.PlatformError, Scope.Scope>;
  /** The adapter calls it when the Harness gives the handle of the Session, and when the handle changes. */
  readonly onNativeHandle: (handle: string) => Effect.Effect<void>;
}

export interface Turn {
  readonly runId: string;
  readonly threadId: string;
  readonly inputId: string;
  readonly text: string;
  readonly signal: AbortSignal;
}

declare const emptyAnswer: unique symbol;
type EmptyAnswer = { readonly [emptyAnswer]?: never };

export type MessageAnswer = Data.TaggedEnum<{
  HarnessStartedTurn: EmptyAnswer;
  Fact: { readonly name: string; readonly value: Schema.Json };
  Nothing: EmptyAnswer;
}>;
export const MessageAnswer = Data.taggedEnum<MessageAnswer>();

export interface HarnessMessage {
  /** The message in the form of the Harness. Only the adapter that emits it reads it. */
  readonly content: unknown;
}

export interface HarnessConnection {
  readonly version: string | null;
  /** Each message of the Harness for the life of the connection. Only the owner of the connection reads it. */
  readonly messages: Stream.Stream<HarnessMessage, HarnessConnectionError>;
  readonly ready: Effect.Effect<void, HarnessConnectionError>;
  /** The owner gives it each message. It gives a message of the running turn to that turn, and answers `Nothing`. */
  readonly receive: (message: HarnessMessage) => Effect.Effect<MessageAnswer>;
  /**
   * Starts with `RUN_STARTED` and ends with one `RUN_FINISHED` or one `RUN_ERROR`. When the signal
   * aborts, it ends with neither.
   *
   * - Each chunk has a `timestamp`: it is the only time of a thread event.
   * - Each message id is unique in the thread, also across turns and across processes:
   *   `StreamProcessor` joins two messages with one id and gives no error.
   * - `RUN_ERROR` has a `RunErrorCode` as `code` and a message for a person, never the internal text
   *   that starts with `[ede_diagnostic]`.
   */
  readonly runTurn: (turn: Turn) => Stream.Stream<StreamChunk>;
  /** Applies the changed fields that `canChange` permits. */
  readonly change: (next: LaunchInput) => Effect.Effect<void, HarnessConnectionError>;
  readonly close: Effect.Effect<void>;
}

/**
 * One value for each Harness, for all threads: it holds no process and no state between calls, and it
 * gives no tool to `chat()`. It sets the options without which its Harness sends no events, for
 * example `includePartialMessages` on Claude Code.
 */
export interface HarnessAdapter {
  readonly harness: LaunchInput["harness"];
  readonly oldestVersion: string | null;
  /** With no connection: the capabilities that it declares before a process runs. */
  readonly capabilities: (connection: HarnessConnection | null) => HarnessCapabilities;
  /** Only a variable that breaks this Harness. The list is no protection. */
  readonly removedEnvironment: ReadonlyArray<string>;
  /** Absent: each change of the launch input needs a new process. */
  readonly canChange?: CanChange;
  readonly connect: (
    input: ConnectInput,
  ) => Effect.Effect<HarnessConnection, HarnessConnectionError, Scope.Scope>;
}

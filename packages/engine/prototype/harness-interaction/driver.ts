// PROTOTYPE (#1735), not for a pull request. What a Harness driver gives the
// Harness interaction module, and what the module gives it.
import { EventType, type StreamChunk } from "@tanstack/ai";
import type * as Deferred from "effect/Deferred";
import type * as Effect from "effect/Effect";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import type * as Scope from "effect/Scope";
import type * as Stream from "effect/Stream";

import type { HarnessProcess } from "./harness-process";

export type HarnessName = "codex" | "claude" | "cursor";
export type PermissionMode = "default" | "plan" | "bypassPermissions";

/** The launch inputs of a process are data (PO-22). */
export interface LaunchInputs {
  readonly harness: HarnessName;
  readonly cwd: string;
  readonly permissionMode: PermissionMode;
  readonly model?: string;
}

/** What the module does with a turn whose inputs differ from the live process (PO-23). */
export type ChangePlan = "same" | "live" | "restart";

export type BackgroundKind = "command" | "subagent" | "monitor";

export type Fact =
  | {
      readonly type: "background.started";
      readonly id: string;
      readonly kind: BackgroundKind;
      readonly label?: string;
    }
  | { readonly type: "background.ended"; readonly id: string; readonly outcome: string }
  /** A message of the Harness that came when no turn ran (PO-16). */
  | { readonly type: "between-turns"; readonly method: string; readonly detail?: unknown }
  | { readonly type: "native.session"; readonly id: string }
  /** The Harness took the input of the turn (PO-44). */
  | { readonly type: "input.taken"; readonly inputId: string }
  /** A request of a turn ended after its turn stream closed: the plugin writes the end (PO-61). */
  | { readonly type: "request.ended"; readonly id: string; readonly reason: string };

export interface HarnessRequest {
  readonly id: string;
  readonly kind: "approval" | "question";
  readonly message: string;
  readonly origin: "turn" | "no-turn" | "tool";
  readonly detail?: unknown;
}

export interface RequestAnswer {
  readonly approved: boolean;
  /** `session`: "Always allow this session". */
  readonly scope?: "once" | "session";
  readonly text?: string;
}

export interface SteerInput {
  readonly id: string;
  readonly text: string;
}

export class RequestEnded extends Error {
  constructor(readonly reason: string) {
    super(`The request ended: ${reason}`);
  }
}

/** What the live Session gives a driver. */
export interface DriverSink {
  readonly threadId: string;
  readonly fact: (fact: Fact) => void;
  /** The live Session holds the request (PO-60). It rejects with `RequestEnded`. */
  readonly request: (request: HarnessRequest) => Promise<RequestAnswer>;
  readonly wire: (direction: string, message: unknown) => void;
}

export interface TurnInput {
  readonly runId: string;
  readonly threadId: string;
  readonly inputId: string | undefined;
  readonly text: string;
  /** Send the continuation message in place of `text` (PO-44). */
  readonly continuation: boolean;
  readonly signal: AbortSignal | undefined;
}

/** A Harness process with its connection, in the scope of one live Session. */
export interface HarnessConnection {
  /** Done when the process started. The Claude SDK starts it a moment after `connect`. */
  readonly process: Deferred.Deferred<HarnessProcess>;
  /** Each message of the process, for the life of the process (PO-16). */
  readonly messages: Stream.Stream<unknown, unknown>;
  /** Called after the live Session reads `messages`: the Harness session is ready after it. */
  readonly start: () => Promise<void>;
  readonly dispatch: (message: unknown) => void;
  readonly runTurn: (turn: TurnInput) => AsyncIterable<StreamChunk>;
  readonly change: (next: LaunchInputs) => Promise<void>;
  /** It resolves when the Harness took the steer into the turn that runs (HI-20). */
  readonly steer: (steer: SteerInput) => Promise<void>;
  readonly interrupt: () => Promise<void>;
  readonly stopItem: (id: string) => Promise<void>;
  readonly stopAllItems: () => Promise<ReadonlyArray<string>>;
  /** The close of the adapter: a cancel of the turn, then the end of stdin (PO-34). */
  readonly closeInput: () => Promise<void>;
  /** Tell the driver that the process ended, so that a turn that runs fails. */
  readonly onProcessEnded: (reason: string) => void;
}

export interface HarnessDriver {
  readonly name: HarnessName;
  readonly plan: (live: LaunchInputs, next: LaunchInputs) => ChangePlan;
  readonly connect: (options: {
    readonly inputs: LaunchInputs;
    readonly resume: string | undefined;
    readonly env: Record<string, string>;
    readonly sink: DriverSink;
  }) => Effect.Effect<HarnessConnection, unknown, Scope.Scope | ChildProcessSpawner.ChildProcessSpawner>;
}

export const CONTINUATION_MESSAGE =
  "Continue where you left off. Your last turn was cut short, so a command or other action it started may have finished or may still be running. Before you repeat one that changes state, confirm it did not take effect and is not still running; if you cannot tell, say so instead of repeating it.";

/** An async queue that one turn reads: the reader of the process fills it. */
export const chunkQueue = () => {
  const items: Array<StreamChunk> = [];
  let wake: (() => void) | undefined;
  let ended = false;
  let failure: Error | undefined;
  const notify = () => {
    wake?.();
    wake = undefined;
  };
  return {
    push(chunk: StreamChunk) {
      if (ended) return;
      items.push(chunk);
      notify();
    },
    close() {
      ended = true;
      notify();
    },
    fail(error: Error) {
      if (ended) return;
      failure = error;
      ended = true;
      notify();
    },
    get isEnded() {
      return ended;
    },
    async *[Symbol.asyncIterator](): AsyncGenerator<StreamChunk> {
      for (;;) {
        while (items.length > 0) yield items.shift()!;
        if (ended) {
          if (failure) throw failure;
          return;
        }
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
      }
    },
  };
};

export type ChunkQueue = ReturnType<typeof chunkQueue>;

export const chunks = {
  runStarted: (turn: TurnInput): StreamChunk => ({
    type: EventType.RUN_STARTED,
    runId: turn.runId,
    threadId: turn.threadId,
  }),
  text: (messageId: string, delta: string): ReadonlyArray<StreamChunk> => [
    { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" },
    { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta },
    { type: EventType.TEXT_MESSAGE_END, messageId },
  ],
  custom: (name: string, value: unknown): StreamChunk =>
    ({ type: EventType.CUSTOM, name, value }) as StreamChunk,
  finished: (turn: TurnInput): StreamChunk => ({
    type: EventType.RUN_FINISHED,
    runId: turn.runId,
    threadId: turn.threadId,
    finishReason: "stop",
  }),
  toolStarted: (id: string, name: string): StreamChunk => chunks.custom("cogwork.tool.started", { id, name }),
  toolEnded: (id: string, ok: boolean): StreamChunk => chunks.custom("cogwork.tool.ended", { id, ok }),
  error: (message: string): StreamChunk =>
    ({ type: EventType.RUN_ERROR, message, error: { message } }) as StreamChunk,
};

export const textOfContent = (content: unknown): string => {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .flatMap((part: { type?: string; content?: string; text?: string }) =>
      part?.type === "text" ? [String(part.content ?? part.text ?? "")] : [],
    )
    .join("\n");
};

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A test seam for case 18: the adapter waits before it gives the input to the Harness. */
export const holdInputMs = () => Number(process.env.PROTOTYPE_HOLD_INPUT_MS ?? "0");

// PROTOTYPE (#1781), not for a pull request. Cursor has no Harness process,
// so the Harness process of this driver is the Cursor program of Cogwork.
import { join } from "node:path";

import type { StreamChunk } from "@tanstack/ai";
import { SHUTDOWN_REASON } from "@tanstack/ai-harness";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import {
  CONTINUATION_MESSAGE,
  type ChunkQueue,
  chunkQueue,
  chunks,
  type HarnessConnection,
  type HarnessDriver,
  type LaunchInputs,
  type TurnInput,
} from "./driver";
import { type HarnessProcess, spawnHarness } from "./harness-process";
import { cursorApiKey } from "./recordings";

const PROGRAM = join(import.meta.dirname, "cursor", "cursor-program.mjs");

interface RunResult {
  readonly status: string;
  readonly error?: { readonly message: string };
}

interface RpcMessage {
  readonly id?: number;
  readonly method?: string;
  readonly params?: {
    readonly update?: { readonly type: string; readonly text?: string };
    readonly result?: RunResult;
    readonly error?: { readonly message: string };
  };
  readonly result?: unknown;
  readonly error?: { readonly message: string };
}

interface Turn {
  readonly input: TurnInput;
  readonly out: ChunkQueue;
}

const failure = (error?: { readonly message: string }) => chunks.error(error?.message ?? "The Cursor run failed.");

const END_CHUNKS: Record<string, (input: TurnInput, result: RunResult) => ReadonlyArray<StreamChunk>> = {
  finished: (input) => [chunks.finished(input)],
  cancelled: () => [],
  error: (_input, result) => [failure(result.error)],
};

const hasSameAgentSetup = (live: LaunchInputs, next: LaunchInputs) => live.cwd === next.cwd && live.model === next.model;

export const cursorDriver: HarnessDriver = {
  name: "cursor",
  // The SDK agent takes its folder and its model when the program makes it.
  plan: (live, next) => (hasSameAgentSetup(live, next) ? "same" : "restart"),
  connect: ({ inputs, env, sink }) =>
    Effect.gen(function* () {
      const program = yield* spawnHarness({
        command: process.execPath,
        args: [PROGRAM],
        cwd: inputs.cwd,
        env,
      });
      const pending = new Map<number, PromiseWithResolvers<unknown>>();
      let nextId = 1;
      let ended: string | undefined;
      let turn: Turn | undefined;

      const call = (method: string, params: Record<string, unknown> = {}) => {
        if (ended) return Promise.reject(new Error(`The Cursor program ended: ${ended}`));
        const id = nextId++;
        const answer = Promise.withResolvers<unknown>();
        pending.set(id, answer);
        // The params of `open` hold the API key: the wire log gets the method only.
        sink.wire("out", { id, method });
        program.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
        return answer.promise;
      };

      const endTurn = (closing: ReadonlyArray<StreamChunk>) => {
        const active = turn;
        if (!active) return;
        turn = undefined;
        closing.forEach((chunk) => active.out.push(chunk));
        active.out.close();
      };

      const notices: Record<string, (params: NonNullable<RpcMessage["params"]>) => void> = {
        delta: ({ update }) => {
          const active = turn;
          const isReplyText = active !== undefined && update?.type === "text-delta";
          if (!isReplyText) return;
          chunks.text(active.input.runId, update.text ?? "").forEach((chunk) => active.out.push(chunk));
        },
        runDone: ({ result, error }) => {
          if (!turn) return;
          if (!result) return endTurn([failure(error)]);
          endTurn(END_CHUNKS[result.status]?.(turn.input, result) ?? [chunks.error(`Cursor run ${result.status}`)]);
        },
      };

      const answered = (id: number, message: RpcMessage) => {
        const answer = pending.get(id);
        pending.delete(id);
        if (message.error) return answer?.reject(new Error(message.error.message));
        answer?.resolve(message.result);
      };

      const dispatch = (raw: unknown) => {
        const message = raw as RpcMessage;
        sink.wire("in", message);
        if (message.id !== undefined) return answered(message.id, message);
        notices[message.method ?? ""]?.(message.params ?? {});
      };

      const interrupt = async () => {
        if (turn) await call("cancel").catch(() => undefined);
      };

      const runTurn = (input: TurnInput) => {
        const out = chunkQueue();
        turn = { input, out };
        out.push(chunks.runStarted(input));
        input.signal?.addEventListener(
          "abort",
          () => {
            // A daemon stop is not a cancel (PO-14, PO-42): the end of stdin stops the run.
            if (input.signal?.reason === SHUTDOWN_REASON) return endTurn([]);
            interrupt();
          },
          { once: true },
        );
        out.push(
          chunks.custom("cogwork.harness.input", { inputId: input.inputId, continuation: input.continuation }),
        );
        call("send", { prompt: input.continuation ? CONTINUATION_MESSAGE : input.text }).catch((error: Error) =>
          endTurn([chunks.error(error.message)]),
        );
        return out;
      };

      const started = yield* Deferred.make<HarnessProcess>();
      yield* Deferred.succeed(started, program);
      return {
        process: started,
        messages: program.lines.pipe(
          Stream.filter((line) => line.trim() !== ""),
          Stream.map((line) => JSON.parse(line)),
        ),
        start: async () => {
          const opened = (await call("open", {
            apiKey: cursorApiKey(),
            model: inputs.model,
            cwd: inputs.cwd,
            stateDir: env.COGWORK_CURSOR_STATE,
          })) as { readonly agentId: string };
          sink.fact({ type: "native.session", id: opened.agentId });
        },
        dispatch,
        runTurn,
        change: async () => undefined,
        interrupt,
        // The published SDK stops each background shell with its run and gives no event (BG-01).
        stopItem: async () => undefined,
        stopAllItems: async () => [],
        closeInput: async () => {
          await interrupt();
          await Effect.runPromise(program.endInput);
        },
        onProcessEnded: (reason) => {
          ended = reason;
          pending.forEach((answer) => answer.reject(new Error(`The Cursor program ended: ${reason}`)));
          pending.clear();
          turn?.out.fail(new Error(`The Harness process ended: ${reason}`));
          turn = undefined;
        },
      } satisfies HarnessConnection;
    }),
};

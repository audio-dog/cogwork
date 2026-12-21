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
  type HarnessRequest,
  type LaunchInputs,
  RequestEnded,
  type TurnInput,
} from "./driver";
import { type HarnessProcess, spawnHarness } from "./harness-process";
import { cursorApiKey } from "./recordings";

const PROGRAM = join(import.meta.dirname, "cursor", "cursor-program.mjs");

interface RunResult {
  readonly status: string;
  readonly error?: { readonly message: string };
}

interface ToolCallUpdate {
  readonly type: string;
  readonly text?: string;
  readonly callId?: string;
  readonly toolCall?: { readonly type?: string; readonly result?: { readonly status?: string } };
}

interface ApprovalRequest {
  readonly kind: string;
  readonly toolCallId?: string;
  readonly command?: string;
  readonly path?: string;
  readonly toolName?: string;
}

interface RpcMessage {
  readonly id?: number | string;
  readonly method?: string;
  readonly params?: {
    readonly update?: ToolCallUpdate;
    readonly result?: RunResult;
    readonly error?: { readonly message: string };
    readonly request?: ApprovalRequest;
    readonly event?: "started" | "ended";
    readonly id?: string;
    readonly command?: string;
    readonly stopped?: boolean;
    readonly exitCode?: number;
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

const TOOL_CHUNKS: Record<string, (update: ToolCallUpdate) => StreamChunk> = {
  "tool-call-started": (update) => chunks.toolStarted(update.callId ?? "", update.toolCall?.type ?? "tool"),
  "tool-call-completed": (update) => chunks.toolEnded(update.callId ?? "", update.toolCall?.result?.status === "success"),
};

const exitOutcome = (exitCode: number | undefined) => (exitCode === 0 ? "completed" : "failed");

const approvalOf = (request: ApprovalRequest, id: string, inTurn: boolean): HarnessRequest => ({
  id: `cursor-${request.toolCallId ?? id}`,
  kind: "approval",
  message: `Approve ${request.kind}: ${request.command ?? request.path ?? request.toolName ?? ""}`,
  origin: inTurn ? "turn" : "no-turn",
  detail: { kind: request.kind },
});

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

      const respond = (id: RpcMessage["id"], result: unknown) =>
        program.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);

      const onApproval = async (id: string, request: ApprovalRequest) => {
        const active = turn;
        const asked = approvalOf(request, id, active !== undefined);
        active?.out.push(chunks.custom("cogwork.request.opened", asked));
        const outcome = await sink.request(asked).then(
          (answer) => ({ approved: answer.approved, reason: "answered" }),
          (error) => ({ approved: false, reason: error instanceof RequestEnded ? error.reason : String(error) }),
        );
        const ended = { id: asked.id, reason: outcome.reason };
        if (active && !active.out.isEnded) active.out.push(chunks.custom("cogwork.request.ended", ended));
        else if (active) sink.fact({ type: "request.ended", ...ended });
        respond(id, {
          approved: outcome.approved,
          reason: outcome.reason === "answered" ? "The person denied this action." : "The turn stopped.",
        });
      };

      const asks: Record<string, (id: string, params: NonNullable<RpcMessage["params"]>) => void> = {
        approval: (id, { request }) => {
          if (request) onApproval(id, request);
        },
      };

      const notices: Record<string, (params: NonNullable<RpcMessage["params"]>) => void> = {
        delta: ({ update }) => {
          const active = turn;
          if (!active || !update) return;
          const toolChunk = TOOL_CHUNKS[update.type]?.(update);
          if (toolChunk) return active.out.push(toolChunk);
          if (update.type !== "text-delta") return;
          chunks.text(active.input.runId, update.text ?? "").forEach((chunk) => active.out.push(chunk));
        },
        background: ({ event, id = "", command, stopped, exitCode }) => {
          if (event === "started") return sink.fact({ type: "background.started", id, kind: "command", label: command });
          sink.fact({ type: "background.ended", id, outcome: stopped ? "stopped" : exitOutcome(exitCode) });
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
        if (typeof message.id === "string") return asks[message.method ?? ""]?.(message.id, message.params ?? {});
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
            permissionMode: inputs.permissionMode,
          })) as { readonly agentId: string };
          sink.fact({ type: "native.session", id: opened.agentId });
        },
        dispatch,
        runTurn,
        change: async () => undefined,
        steer: async ({ text }) => {
          const { outcome } = (await call("steer", { text })) as { readonly outcome: unknown };
          if (outcome !== "complete_delivered")
            throw new Error(`Cursor did not take the steer into the turn: ${JSON.stringify(outcome)}`);
        },
        interrupt,
        // The prototype stops the kept shells only at the close of the program.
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

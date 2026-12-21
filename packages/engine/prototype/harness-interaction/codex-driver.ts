// PROTOTYPE (#1735), not for a pull request. The Codex driver: `codex
// app-server` with JSON-RPC on its stdio. The wire shapes come from the probes
// of #1520 and #1718 (`docs/research/background-work-probes/codex/`).
import { SHUTDOWN_REASON } from "@tanstack/ai-harness";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import {
  CONTINUATION_MESSAGE,
  type ChunkQueue,
  chunkQueue,
  chunks,
  type DriverSink,
  type HarnessConnection,
  type HarnessDriver,
  holdInputMs,
  type LaunchInputs,
  RequestEnded,
  sleep,
  type TurnInput,
} from "./driver";
import { type HarnessProcess, spawnHarness } from "./harness-process";

interface RpcMessage {
  readonly id?: number | string | null;
  readonly method?: string;
  readonly params?: Record<string, any>;
  readonly result?: any;
  readonly error?: { readonly message: string };
}

const textInput = (text: string) => ({ type: "text", text, text_elements: [] });

const policyOf = (inputs: LaunchInputs) =>
  inputs.permissionMode === "bypassPermissions"
    ? { approvalPolicy: "never", sandboxPolicy: { type: "dangerFullAccess" } }
    : { approvalPolicy: "untrusted", sandboxPolicy: { type: "workspaceWrite" } };

export const codexDriver: HarnessDriver = {
  name: "codex",
  // The Permission mode and the model are fields of each turn [S, #1520].
  plan: (live, next) =>
    live.cwd !== next.cwd
      ? "restart"
      : live.permissionMode === next.permissionMode && live.model === next.model
        ? "same"
        : "live",
  connect: ({ inputs, resume, env, sink }) =>
    Effect.gen(function* () {
      const process = yield* spawnHarness({
        command: "codex",
        args: ["app-server"],
        cwd: inputs.cwd,
        env,
      });
      let current = inputs;
      let nextId = 1;
      const pending = new Map<
        number,
        { resolve: (value: any) => void; reject: (error: Error) => void; method: string }
      >();
      let ended: string | undefined;
      const send = (message: unknown) => {
        sink.wire("out", message);
        process.write(`${JSON.stringify(message)}\n`);
      };
      const call = (method: string, params: unknown) =>
        new Promise<any>((resolve, reject) => {
          if (ended) return reject(new Error(`The app-server ended: ${ended}`));
          const id = nextId++;
          pending.set(id, { resolve, reject, method });
          send({ id, method, params });
        });
      const respond = (id: RpcMessage["id"], result: unknown) => send({ id, result });
      const refuse = (id: RpcMessage["id"], message: string) =>
        send({ id, error: { code: -32601, message } });

      let codexThreadId: string | undefined;
      /** The turn of the session that runs, if any. */
      let turn:
        | {
            readonly input: TurnInput;
            readonly out: ChunkQueue;
            turnId?: string;
            readonly agentText: Map<string, string>;
            done: boolean;
            interrupted: boolean;
          }
        | undefined;
      const commands = new Map<string, { id: string; processId: string | null }>();
      const steers = new Map<string, PromiseWithResolvers<void>>();
      const failSteers = (reason: string) => {
        steers.forEach((taken) => taken.reject(new Error(reason)));
        steers.clear();
      };
      const subagents = new Map<string, { turnId?: string; running: boolean }>();

      const onRequest = async (message: RpcMessage) => {
        const params = message.params ?? {};
        const ofSession = params.threadId === undefined || params.threadId === codexThreadId;
        const inTurn = turn !== undefined && !turn.done;
        const method = message.method!;
        const requestId = `codex-${String(message.id)}`;
        const kind = method === "item/tool/requestUserInput" ? "question" : "approval";
        const text =
          method === "item/commandExecution/requestApproval"
            ? `Approve command: ${params.command ?? "(no command)"}`
            : method === "item/tool/requestUserInput"
              ? (params.questions ?? []).map((question: { question: string }) => question.question).join("\n")
              : `${method}: ${JSON.stringify(params).slice(0, 300)}`;
        const known = [
          "item/commandExecution/requestApproval",
          "item/fileChange/requestApproval",
          "item/tool/requestUserInput",
          "mcpServer/elicitation/request",
        ];
        if (!known.includes(method)) return refuse(message.id, `The prototype does not answer ${method}.`);
        const request = {
          id: requestId,
          kind,
          message: text,
          origin: inTurn ? "turn" : "no-turn",
          detail: { method, threadId: params.threadId, subagent: !ofSession },
        } as const;
        // In a turn the adapter emits the two events (PO-61).
        if (inTurn) turn!.out.push(chunks.custom("cogwork.request.opened", request));
        const owner = inTurn ? turn : undefined;
        let answer;
        let endReason: string | undefined;
        try {
          answer = await sink.request(request);
        } catch (error) {
          endReason = error instanceof RequestEnded ? error.reason : String(error);
        }
        const ended = { id: requestId, reason: endReason ?? "answered" };
        if (owner && !owner.out.isEnded) owner.out.push(chunks.custom("cogwork.request.ended", ended));
        else if (owner) sink.fact({ type: "request.ended", ...ended });
        if (method === "item/tool/requestUserInput") {
          const questions: Array<{ id: string }> = params.questions ?? [];
          return respond(message.id, {
            answers: Object.fromEntries(
              answer?.text ? questions.map((question) => [question.id, { answers: [answer.text] }]) : [],
            ),
          });
        }
        if (method === "mcpServer/elicitation/request") {
          return respond(
            message.id,
            endReason
              ? { action: "cancel" }
              : answer?.approved
                ? { action: "accept", content: {} }
                : { action: "decline" },
          );
        }
        return respond(message.id, {
          decision: endReason
            ? "cancel"
            : answer?.approved
              ? answer.scope === "session"
                ? "acceptForSession"
                : "accept"
              : "decline",
        });
      };

      const finishTurn = (status: string, error?: string) => {
        const active = turn;
        if (!active || active.done) return;
        active.done = true;
        if (status === "completed") active.out.push(chunks.finished(active.input));
        else if (status !== "interrupted") active.out.push(chunks.error(error ?? `Codex turn ${status}`));
        active.out.close();
        failSteers("The Codex turn ended before Codex took the steer.");
      };

      const dispatch = (raw: unknown) => {
        const message = raw as RpcMessage;
        sink.wire("in", message);
        const hasId = message.id !== undefined && message.id !== null;
        if (hasId && typeof message.method === "string") {
          void onRequest(message);
          return;
        }
        if (hasId) {
          const waiter = pending.get(Number(message.id));
          if (!waiter) return;
          pending.delete(Number(message.id));
          if (message.error) waiter.reject(new Error(`${waiter.method}: ${message.error.message}`));
          else waiter.resolve(message.result);
          return;
        }
        const method = message.method;
        const params = message.params ?? {};
        if (!method) return;
        const thread: string | undefined = params.threadId ?? params.thread?.id;
        const isRoot = thread === undefined || codexThreadId === undefined || thread === codexThreadId;
        const active = turn && !turn.done ? turn : undefined;
        if (!active)
          sink.fact({ type: "between-turns", method, detail: { threadId: thread, item: params.item?.type } });

        if (isRoot && (method === "item/started" || method === "item/completed")) {
          const item = params.item ?? {};
          if (item.type === "commandExecution") {
            if (method === "item/started") {
              const id = String(item.processId ?? item.id);
              commands.set(item.id, { id, processId: item.processId ?? null });
              sink.fact({ type: "background.started", id, kind: "command", label: item.command });
              active?.out.push(chunks.toolStarted(item.id, "command"));
            } else {
              active?.out.push(chunks.toolEnded(item.id, item.exitCode === 0));
              const known = commands.get(item.id);
              if (known) {
                commands.delete(item.id);
                sink.fact({
                  type: "background.ended",
                  id: known.id,
                  outcome: item.exitCode === 0 ? "completed" : String(item.status),
                });
              }
            }
          }
          const steer = item.type === "userMessage" ? steers.get(item.clientId) : undefined;
          if (steer) {
            // Codex wrote the steer into the turn (HI-20).
            steers.delete(item.clientId);
            steer.resolve();
          }
          if (active && !steer && item.type === "userMessage" && method === "item/started" && active.input.inputId) {
            // Codex recorded the input of the turn (PO-44).
            sink.fact({ type: "input.taken", inputId: active.input.inputId });
            active.out.push(chunks.custom("cogwork.input.taken", { inputId: active.input.inputId }));
          }
          if (active && item.type === "agentMessage" && method === "item/completed") {
            for (const chunk of chunks.text(item.id, item.text ?? "")) active.out.push(chunk);
          }
        }
        if (!isRoot && thread) {
          if (method === "turn/started") {
            const known = subagents.get(thread) ?? { running: false };
            known.turnId = params.turn?.id;
            if (!known.running) {
              known.running = true;
              sink.fact({ type: "background.started", id: thread, kind: "subagent" });
            }
            subagents.set(thread, known);
          }
          if (method === "turn/completed") {
            const known = subagents.get(thread);
            if (known?.running) {
              known.running = false;
              sink.fact({ type: "background.ended", id: thread, outcome: String(params.turn?.status) });
            }
          }
        }
        if (isRoot && method === "turn/started" && active && active.turnId === undefined)
          active.turnId = params.turn?.id;
        if (
          isRoot &&
          method === "turn/completed" &&
          active &&
          (active.turnId === undefined || params.turn?.id === active.turnId)
        ) {
          finishTurn(String(params.turn?.status), params.turn?.error?.message);
        }
      };

      const onProcessEnded = (reason: string) => {
        ended = reason;
        failSteers(`The Harness process ended: ${reason}`);
        for (const waiter of pending.values()) waiter.reject(new Error(`The app-server ended: ${reason}`));
        pending.clear();
        if (turn && !turn.done) {
          turn.done = true;
          turn.out.fail(new Error(`The Harness process ended: ${reason}`));
        }
      };

      // The live Session runs the reader before it calls `start`.
      const start = async () => {
        await call("initialize", {
          clientInfo: {
            name: "cogwork_harness_interaction_prototype",
            title: "Cogwork prototype",
            version: "0.0.0",
          },
          capabilities: { experimentalApi: true },
        });
        send({ method: "initialized" });
        const runtime = {
          cwd: current.cwd,
          ...policyOf(current),
          ...(current.model ? { model: current.model } : {}),
        };
        const answer = resume
          ? await call("thread/resume", { threadId: resume, excludeTurns: true, ...runtime }).catch(
              (error: Error) => {
                if (!error.message.includes("no rollout found")) throw error;
                console.error(`[prototype] ${sink.threadId} no rollout for ${resume}: a new Codex thread`);
                return call("thread/start", runtime);
              },
            )
          : await call("thread/start", runtime);
        codexThreadId = answer.thread.id;
        sink.fact({ type: "native.session", id: codexThreadId! });
      };
      const messages = process.lines.pipe(
        Stream.filter((line) => line.trim() !== ""),
        Stream.map((line): unknown => {
          try {
            return JSON.parse(line);
          } catch {
            return { unparsed: line.slice(0, 200) };
          }
        }),
      );

      const runTurn = (input: TurnInput): AsyncIterable<{ type: string }> => {
        const out = chunkQueue();
        const active = {
          input,
          out,
          agentText: new Map<string, string>(),
          done: false,
          interrupted: false,
        } as NonNullable<typeof turn>;
        turn = active;
        out.push(chunks.runStarted(input));
        const onAbort = () => {
          // A daemon stop is not a cancel (PO-14, PO-42): leave the Harness turn.
          if (input.signal?.reason === SHUTDOWN_REASON) {
            active.done = true;
            out.close();
            return;
          }
          void interrupt().finally(() => {
            active.done = true;
            out.close();
          });
        };
        input.signal?.addEventListener("abort", onAbort, { once: true });
        void (async () => {
          const hold = holdInputMs();
          if (hold > 0) {
            sink.wire("hold-input", { ms: hold });
            await sleep(hold);
          }
          if (active.done) return;
          out.push(
            chunks.custom("cogwork.harness.input", {
              inputId: input.inputId,
              continuation: input.continuation,
            }),
          );
          const started = await call("turn/start", {
            threadId: codexThreadId,
            input: [textInput(input.continuation ? CONTINUATION_MESSAGE : input.text)],
            ...policyOf(current),
            ...(current.model ? { model: current.model } : {}),
          });
          active.turnId ??= started.turn.id;
        })().catch((error: Error) => {
          if (active.done) return;
          active.done = true;
          out.fail(error);
        });
        return {
          [Symbol.asyncIterator]: () => {
            const iterator = out[Symbol.asyncIterator]();
            return {
              next: () => iterator.next(),
              return: async () => {
                input.signal?.removeEventListener("abort", onAbort);
                return iterator.return!(undefined);
              },
            };
          },
        };
      };

      const interrupt = async () => {
        const active = turn;
        if (!active || active.done || !active.turnId) return;
        active.interrupted = true;
        await Promise.race([
          call("turn/interrupt", { threadId: codexThreadId, turnId: active.turnId }).catch(() => undefined),
          sleep(2000),
        ]);
        const until = Date.now() + 3000;
        while (!active.done && Date.now() < until) await sleep(20);
      };

      const started = yield* Deferred.make<HarnessProcess>();
      yield* Deferred.succeed(started, process);
      return {
        process: started,
        messages,
        start,
        dispatch,
        runTurn: runTurn as HarnessConnection["runTurn"],
        change: async (next) => {
          current = next;
        },
        steer: async ({ id, text }) => {
          const active = turn;
          if (!active || active.done || !active.turnId) throw new Error("No Codex turn takes a steer now.");
          const taken = Promise.withResolvers<void>();
          steers.set(id, taken);
          const answer = await call("turn/steer", {
            threadId: codexThreadId,
            expectedTurnId: active.turnId,
            clientUserMessageId: id,
            input: [textInput(text)],
          });
          if (answer?.turnId !== active.turnId) {
            steers.delete(id);
            throw new Error(`turn/steer answered turn ${answer?.turnId}, not ${active.turnId}.`);
          }
          return taken.promise;
        },
        interrupt,
        stopItem: async (id) => {
          const entry = [...commands.values()].find((command) => command.id === id);
          if (entry) {
            await call("thread/backgroundTerminals/terminate", {
              threadId: codexThreadId,
              processId: String(entry.processId ?? id),
            });
            return;
          }
          const subagent = subagents.get(id);
          if (subagent?.turnId) await call("turn/interrupt", { threadId: id, turnId: subagent.turnId });
        },
        stopAllItems: async () => {
          const ids = [...commands.values()].map((command) => command.id);
          await call("thread/backgroundTerminals/clean", { threadId: codexThreadId }).catch(() => undefined);
          for (const [id, subagent] of subagents) {
            if (!subagent.running) continue;
            ids.push(id);
            if (subagent.turnId)
              await call("turn/interrupt", { threadId: id, turnId: subagent.turnId }).catch(() => undefined);
            await call("thread/backgroundTerminals/clean", { threadId: id }).catch(() => undefined);
          }
          return ids;
        },
        closeInput: async () => {
          await interrupt();
          await Effect.runPromise(process.endInput);
        },
        onProcessEnded,
      } satisfies HarnessConnection;
    }),
};

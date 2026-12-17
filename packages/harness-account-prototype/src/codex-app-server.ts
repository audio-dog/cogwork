import * as Deferred from "effect/Deferred";
import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { makeHarnessProcess } from "./harness-command";
import { scratchPaths } from "./scratch";

export class CodexAppServerError extends Schema.TaggedError<CodexAppServerError>()("CodexAppServerError", {
  reason: Schema.Literals(["spawn", "timeout", "rejected", "ended"]),
  method: Schema.String,
  message: Schema.optional(Schema.String),
  cause: Schema.optional(Schema.Defect()),
}) {}

export interface CodexNotification {
  readonly method: string;
  readonly params: Record<string, unknown>;
}

const requestDeadline = "60 seconds";

const parseMessage = (line: string): Record<string, unknown> | undefined => {
  try {
    const message: unknown = JSON.parse(line);
    return Predicate.isObject(message) ? message : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Starts `codex app-server` for one folder and gives a client for its JSON-RPC protocol on stdio.
 * The process ends when the scope closes.
 */
export const openCodexAppServer = Effect.fn("openCodexAppServer")(function* (codexHome: string) {
  const spawner = yield* ChildProcessSpawner;
  const paths = yield* scratchPaths;
  const child = yield* spawner
    .spawn(
      makeHarnessProcess(
        {
          command: "codex",
          args: ["app-server"],
          env: { CODEX_HOME: codexHome },
          cwd: paths.project,
          deadline: requestDeadline,
        },
        "pipe",
      ),
    )
    .pipe(Effect.mapError((cause) => new CodexAppServerError({ reason: "spawn", method: "spawn", cause })));

  const outgoing = yield* Queue.unbounded<string>();
  yield* Stream.fromQueue(outgoing).pipe(
    Stream.encodeText,
    Stream.run(child.stdin),
    Effect.ignore,
    Effect.forkScoped,
  );
  const send = (message: Record<string, unknown>) => Queue.offer(outgoing, `${JSON.stringify(message)}\n`);

  const nextId = yield* Ref.make(1);
  const pending = new Map<number, Deferred.Deferred<unknown, CodexAppServerError>>();
  const notifications = yield* SubscriptionRef.make<ReadonlyArray<CodexNotification>>([]);

  const onMessage = Effect.fnUntraced(function* (message: Record<string, unknown>) {
    const params = Predicate.isObject(message.params) ? message.params : {};
    if (typeof message.method === "string" && message.id === undefined) {
      const notification = { method: message.method, params };
      return yield* SubscriptionRef.update(notifications, (seen) => [...seen, notification]);
    }
    if (typeof message.method === "string") {
      return yield* send({
        id: message.id,
        error: { code: -32601, message: "The prototype answers no request." },
      });
    }
    const waiter = typeof message.id === "number" ? pending.get(message.id) : undefined;
    if (waiter === undefined) return;
    if (Predicate.isObject(message.error)) {
      return yield* Deferred.fail(
        waiter,
        new CodexAppServerError({
          reason: "rejected",
          method: "response",
          message: String(message.error.message),
        }),
      );
    }
    yield* Deferred.succeed(waiter, message.result);
  });

  yield* child.stdout.pipe(
    Stream.decodeText(),
    Stream.splitLines,
    Stream.map(parseMessage),
    Stream.filter(Predicate.isNotUndefined),
    Stream.runForEach(onMessage),
    Effect.ignore,
    Effect.ensuring(
      Effect.suspend(() =>
        Effect.forEach(
          [...pending.values()],
          (waiter) => Deferred.fail(waiter, new CodexAppServerError({ reason: "ended", method: "response" })),
          { discard: true },
        ),
      ),
    ),
    Effect.forkScoped,
  );
  yield* Stream.runDrain(child.stderr).pipe(Effect.ignore, Effect.forkScoped);

  const request = Effect.fn("CodexAppServer.request")(function* (
    method: string,
    params: unknown,
    deadline: Duration.Input = requestDeadline,
  ) {
    const id = yield* Ref.getAndUpdate(nextId, (current) => current + 1);
    const waiter = yield* Deferred.make<unknown, CodexAppServerError>();
    pending.set(id, waiter);
    yield* send(params === undefined ? { id, method } : { id, method, params });
    const result = yield* Deferred.await(waiter).pipe(
      Effect.mapError((error) => new CodexAppServerError({ ...error, method })),
      Effect.timeoutOrElse({
        duration: deadline,
        orElse: () => Effect.fail(new CodexAppServerError({ reason: "timeout", method })),
      }),
      Effect.ensuring(Effect.sync(() => pending.delete(id))),
    );
    return Predicate.isObject(result) ? result : {};
  });

  const waitForNotification = Effect.fn("CodexAppServer.waitForNotification")(function* (
    method: string,
    matches: (params: Record<string, unknown>) => boolean,
    deadline: Duration.Input,
  ) {
    return yield* SubscriptionRef.changes(notifications).pipe(
      Stream.map((seen) =>
        seen.find((notification) => notification.method === method && matches(notification.params)),
      ),
      Stream.filter(Predicate.isNotUndefined),
      Stream.runHead,
      Effect.flatMap(
        Option.match({
          onNone: () => Effect.fail(new CodexAppServerError({ reason: "ended", method })),
          onSome: (found) => Effect.succeed(found),
        }),
      ),
      Effect.timeoutOrElse({
        duration: deadline,
        orElse: () => Effect.fail(new CodexAppServerError({ reason: "timeout", method })),
      }),
    );
  });

  yield* request("initialize", {
    clientInfo: { name: "cogwork_1747_prototype", title: "Cogwork prototype 1747", version: "0.0.0" },
    capabilities: { experimentalApi: false },
  });
  yield* send({ method: "initialized" });

  return { request, waitForNotification, notifications: SubscriptionRef.get(notifications) };
});

export type CodexAppServer = Effect.Success<ReturnType<typeof openCodexAppServer>>;

const turnDeadline = "3 minutes";

const idOf = (value: unknown) =>
  Predicate.isObject(value) && typeof value.id === "string" ? value.id : undefined;

/** Sends one message to a thread and waits for the end of the turn. */
export const runCodexTurn = Effect.fn("runCodexTurn")(function* (
  server: CodexAppServer,
  threadId: string,
  prompt: string,
) {
  const started = yield* server.request("turn/start", {
    threadId,
    input: [{ type: "text", text: prompt, text_elements: [] }],
    effort: "low",
  });
  const turnId = idOf(started.turn);
  const completed = yield* server.waitForNotification(
    "turn/completed",
    (params) => turnId === undefined || idOf(params.turn) === turnId,
    turnDeadline,
  );
  const turn = Predicate.isObject(completed.params.turn) ? completed.params.turn : {};
  const messages = (yield* server.notifications)
    .filter((notification) => notification.method === "item/completed")
    .map((notification) => notification.params.item)
    .filter(Predicate.isObject)
    .filter((item) => item.type === "agentMessage")
    .map((item) => String(item.text));
  return { status: turn.status, error: turn.error ?? null, reply: messages.at(-1)?.slice(0, 300) };
});

export const startCodexThread = Effect.fn("startCodexThread")(function* (server: CodexAppServer) {
  const paths = yield* scratchPaths;
  const started = yield* server.request("thread/start", {
    cwd: paths.project,
    approvalPolicy: "never",
    sandbox: "read-only",
  });
  return { threadId: idOf(started.thread) ?? "", model: started.model };
});

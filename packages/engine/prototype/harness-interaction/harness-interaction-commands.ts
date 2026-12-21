// PROTOTYPE (#1735), not for a pull request. The commands of one thread,
// applied in order by the fiber of its live Session (PO-13).
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import type * as Scope from "effect/Scope";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { type Emit, endRequests, updateEntry } from "./harness-interaction-requests";
import { type EndReason, InteractionError, type LiveSession, setView } from "./harness-interaction-state";

export const commandLoop =
  (emit: Emit) =>
  (live: LiveSession): Effect.Effect<EndReason, never, Scope.Scope> =>
    Effect.gen(function* () {
      for (;;) {
        const command = yield* Queue.take(live.commands);
        switch (command._tag) {
          case "Send": {
            const view = yield* SubscriptionRef.get(live.state);
            // PO-23: the same inputs, a change in the live process, or a new process.
            const plan = live.driver.plan(live.inputs, command.inputs);
            if (plan === "restart") {
              if (view.background.length > 0) {
                yield* Deferred.fail(
                  command.reply,
                  new InteractionError(
                    "busy",
                    "Background work runs: the change needs a new process (PO-04).",
                  ),
                );
                continue;
              }
              yield* Deferred.succeed(command.reply, "restart");
              return { _tag: "release", detail: "the launch inputs changed", restart: true } as const;
            }
            if (plan === "live") {
              yield* Effect.promise(() => live.connection!.change(command.inputs));
              live.inputs = command.inputs;
              yield* setView(live, (current) => ({ ...current, inputs: command.inputs }));
              yield* updateEntry(live, { inputs: command.inputs });
              emit(live.threadId, "cogwork.launch-inputs.changed", {
                inputs: command.inputs,
                how: "in the live process",
              });
            }
            live.currentTurn = { inputId: command.inputId, continuation: false };
            // The turn runs in the scope of the live Session, not on the fiber of its caller (PO-14).
            const operation = live.session.send(command.text, { inputId: command.inputId });
            live.operation = operation;
            yield* setView(live, (current) => ({
              ...current,
              turn: { inputId: command.inputId, operationId: operation.id },
            }));
            yield* Effect.promise(() =>
              Promise.resolve(operation).then(
                () => undefined,
                () => undefined,
              ),
            ).pipe(
              Effect.andThen(
                setView(live, (current) =>
                  current.turn?.inputId === command.inputId ? { ...current, turn: null } : current,
                ),
              ),
              Effect.forkScoped,
            );
            yield* Deferred.succeed(command.reply, {
              inputId: command.inputId,
              operationId: operation.id,
              pid: live.process!.pid,
            });
            continue;
          }
          case "Steer": {
            const view = yield* SubscriptionRef.get(live.state);
            if (view.turn === null) {
              yield* Deferred.fail(command.reply, new InteractionError("failed", "No turn runs, so no turn takes a steer."));
              continue;
            }
            emit(live.threadId, "cogwork.steer.sent", { inputId: command.inputId });
            // Not awaited here: the Harness takes a steer at its next tool result, and a Stop must not wait for that.
            yield* Effect.tryPromise({
              try: () => live.connection!.steer({ id: command.inputId, text: command.text }),
              catch: (error) => (error instanceof Error ? error.message : String(error)),
            }).pipe(
              Effect.matchEffect({
                onSuccess: () => {
                  emit(live.threadId, "cogwork.steer.taken", { inputId: command.inputId });
                  return Deferred.succeed(command.reply, { inputId: command.inputId, taken: true as const });
                },
                onFailure: (reason) => {
                  emit(live.threadId, "cogwork.steer.not-taken", { inputId: command.inputId, reason });
                  return Deferred.fail(command.reply, new InteractionError("failed", reason));
                },
              }),
              Effect.forkScoped,
            );
            continue;
          }
          case "Stop": {
            // HI-02 and BG-15: each open request ends, the turn is cancelled,
            // then each item of background work stops.
            yield* endRequests(live, "stopped");
            if (live.operation) {
              yield* Effect.promise(() =>
                Promise.resolve(live.operation.cancel("stopped")).catch(() => undefined),
              );
            }
            yield* Effect.promise(() => live.connection!.stopAllItems()).pipe(
              Effect.timeout("10 seconds"),
              Effect.ignore,
            );
            yield* Deferred.succeed(command.reply, undefined);
            continue;
          }
          case "Answer": {
            const open = live.requests.get(command.requestId);
            if (!open) {
              yield* Deferred.fail(command.reply, new InteractionError("unknown-request", command.requestId));
              continue;
            }
            yield* Deferred.succeed(open.answer, command.answer);
            yield* Deferred.succeed(command.reply, undefined);
            continue;
          }
          case "MarkItem":
            yield* setView(live, (current) => ({
              ...current,
              background: current.background.map((item) =>
                item.id === command.id ? { ...item, holdsThread: command.holds } : item,
              ),
            }));
            yield* Deferred.succeed(command.reply, undefined);
            continue;
          case "StopItem":
            yield* Effect.promise(() => live.connection!.stopItem(command.id)).pipe(Effect.ignore);
            yield* Deferred.succeed(command.reply, undefined);
            continue;
          case "Release":
            yield* Deferred.succeed(command.reply, undefined);
            return { _tag: "release", detail: command.reason, restart: false } as const;
        }
      }
    });

// PROTOTYPE (#1735), not for a pull request. The live Session holds each open
// request of its thread (PO-60), and the facts of its driver, in order.
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { type Fact, type HarnessRequest, type RequestAnswer, RequestEnded } from "./driver";
import { descendantsOf } from "./harness-interaction-records";
import { type LiveSession, setView } from "./harness-interaction-state";

export type Emit = (threadId: string, name: string, value: unknown) => void;

export const updateEntry = (live: LiveSession, metadata: Record<string, unknown>) =>
  Effect.tryPromise(() =>
    live.session.updateIndexEntry((entry: { metadata?: Record<string, unknown> } | undefined) => ({
      metadata: { ...entry?.metadata, ...metadata },
    })),
  ).pipe(Effect.catch((error) => Effect.logWarning("index entry", String(error))));

export const openRequest = (emit: Emit) => (live: LiveSession, request: HarnessRequest) =>
  Effect.gen(function* () {
    const answer = yield* Deferred.make<RequestAnswer, RequestEnded>();
    live.requests.set(request.id, { request, answer });
    yield* setView(live, (view) => ({ ...view, requests: [...view.requests, request] }));
    // When no turn runs, the plugin emits the two events (PO-61).
    if (request.origin !== "turn") emit(live.threadId, "cogwork.request.opened", request);
    const exit = yield* Effect.exit(Deferred.await(answer));
    live.requests.delete(request.id);
    yield* setView(live, (view) => ({
      ...view,
      requests: view.requests.filter((open) => open.id !== request.id),
    }));
    if (request.origin !== "turn") {
      emit(live.threadId, "cogwork.request.ended", {
        id: request.id,
        reason: Exit.isSuccess(exit) ? "answered" : "ended",
      });
    }
    return yield* exit;
  });

export const endRequests = (live: LiveSession, reason: string) =>
  Effect.forEach(
    [...live.requests.values()],
    ({ answer }) => Deferred.fail(answer, new RequestEnded(reason)),
    {
      discard: true,
    },
  );

export const applyFact =
  (emit: Emit, spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]) =>
  (live: LiveSession, fact: Fact) =>
    Effect.gen(function* () {
      switch (fact.type) {
        case "background.started": {
          yield* setView(live, (view) => ({
            ...view,
            background: view.background.some((item) => item.id === fact.id)
              ? view.background
              : [
                  ...view.background,
                  {
                    id: fact.id,
                    kind: fact.kind,
                    ...(fact.label ? { label: fact.label } : {}),
                    holdsThread: false,
                  },
                ],
          }));
          emit(live.threadId, "cogwork.background.started", fact);
          if (live.process) {
            for (const pid of yield* descendantsOf(spawner, live.process.pid)) live.descendants.add(pid);
          }
          return;
        }
        case "background.ended":
          yield* setView(live, (view) => ({
            ...view,
            background: view.background.filter((item) => item.id !== fact.id),
          }));
          emit(live.threadId, "cogwork.background.ended", fact);
          return;
        case "between-turns":
          emit(live.threadId, "cogwork.between-turns", fact);
          return;
        case "native.session":
          yield* updateEntry(live, { nativeSessionId: fact.id, harness: live.driver.name });
          return;
        case "input.taken":
          return;
        case "request.ended":
          emit(live.threadId, "cogwork.request.ended", {
            id: fact.id,
            reason: fact.reason,
            afterTheTurn: true,
          });
          return;
      }
    });

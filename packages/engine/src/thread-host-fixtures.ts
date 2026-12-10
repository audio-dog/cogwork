import type { TextOptions } from "@tanstack/ai";
import { type AnyHarness, defineHarness } from "@tanstack/ai-harness";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { scriptedAdapter, streamAdapter, textTurn } from "./testing/scripted-adapter";
import * as ThreadHost from "./thread-host";
import { onTemporaryStore, threadStoreLayer } from "./thread-store-fixtures";

export const threadHostLayer = (storePath: string) =>
  ThreadHost.layer.pipe(Layer.provide(threadStoreLayer(storePath)));

export const temporaryThreadHostLayer = onTemporaryStore(threadHostLayer);

export const turnOnNewHost = (
  storePath: string,
  harness: AnyHarness,
  request: ThreadHost.ThreadTurnRequest,
) =>
  Effect.flatMap(ThreadHost.ThreadHost, (host) => host.runTurn(harness, request)).pipe(
    Effect.provide(threadHostLayer(storePath)),
  );

export const recordingHarness = (reply: string) => {
  const calls: Array<TextOptions> = [];
  return {
    harness: defineHarness({
      name: "cogwork/recording",
      adapter: scriptedAdapter("scripted-model", () => textTurn(reply, 1), calls),
    }),
    modelMessages: () =>
      calls.map(({ messages }) => messages.map(({ role, content }) => ({ role, content }))),
  };
};

function untilAborted(signal: AbortSignal | undefined) {
  const { promise, reject } = Promise.withResolvers<never>();
  signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  return promise;
}

export const hangingHarness = Effect.gen(function* () {
  const started = yield* Deferred.make<void>();
  const aborted = yield* Deferred.make<boolean>();
  const chatStream = (options: TextOptions) => ({
    [Symbol.asyncIterator]: () => ({
      next: () => {
        Deferred.doneUnsafe(started, Effect.void);
        return untilAborted(options.abortController?.signal ?? options.request?.signal ?? undefined).finally(
          () => Deferred.doneUnsafe(aborted, Effect.succeed(true)),
        );
      },
    }),
  });
  return {
    harness: defineHarness({ name: "cogwork/hanging", adapter: streamAdapter("scripted-model", chatStream) }),
    started,
    aborted,
  };
});

export const failingHarness = (message: string) =>
  defineHarness({
    name: "cogwork/failing",
    adapter: streamAdapter("scripted-model", () => ({
      [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(new Error(message)) }),
    })),
  });

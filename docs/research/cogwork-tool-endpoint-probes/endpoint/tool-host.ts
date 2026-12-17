// PROTOTYPE, not for a pull request. The Tool host (TO-22): it finds the thread of a token, gives
// the Tool list of that thread, runs the Tool, drops a second call with the same call id (TO-31),
// and returns a result or a Tool failure. This file does not name `effect/ai`.
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Base64Url from "effect/encoding/Base64Url";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as SynchronizedRef from "effect/SynchronizedRef";

import {
  CallingThread,
  ToolFailure,
  type CallingThreadShape,
  type CogworkTool,
  type Harness,
  type ToolAnnotations,
  type ToolSuccess,
} from "./cogwork-tool.ts";

export interface ThreadGrant {
  readonly caller: CallingThreadShape;
  readonly tools: ReadonlyArray<string>;
}

export interface ToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
  readonly outputSchema: Record<string, unknown>;
  readonly annotations: ToolAnnotations;
}

export type ToolOutcome =
  | ({ readonly ok: true } & ToolSuccess)
  | { readonly ok: false; readonly failure: Record<string, unknown> };

export interface CallRequest {
  readonly meta: Readonly<Record<string, unknown>> | undefined;
  readonly protocolVersion: string;
  readonly client: string | undefined;
}

type Handling = "ran" | "repeated" | "wrong-input" | "not-listed";

export interface CallRecord extends CallingThreadShape, CallRequest {
  readonly at: number;
  readonly tool: string;
  readonly input: unknown;
  readonly callId: string | undefined;
  readonly handling: Handling;
  readonly ok: boolean;
  readonly millis: number;
}

export interface ToolHostService {
  readonly issue: (grant: ThreadGrant) => Effect.Effect<string>;
  readonly revoke: (token: string) => Effect.Effect<void>;
  readonly resolve: (token: string) => Effect.Effect<ThreadGrant | undefined>;
  readonly list: (grant: ThreadGrant) => ReadonlyArray<ToolDescriptor>;
  readonly call: (
    grant: ThreadGrant,
    name: string,
    input: unknown,
    request: CallRequest,
  ) => Effect.Effect<ToolOutcome>;
  readonly records: Effect.Effect<ReadonlyArray<CallRecord>>;
}

export class ToolHost extends Context.Service<ToolHost, ToolHostService>()(
  "@cogwork/probe/tool-host/ToolHost",
) {}

// The key of the call id in the `_meta` of a `tools/call` request of each Harness. The result note
// has the captured requests. `@cursor/sdk` sends no id.
const callIdKeys: Record<Harness, ReadonlyArray<string>> = {
  claude: ["claudecode/toolUseId"],
  codex: ["callId", "call_id"],
  // The custom tool route: the adapter sends the `toolCallId` of the SDK callback with this key.
  cursor: ["cogwork/callId"],
};

const callIdOf = (harness: Harness, meta: CallRequest["meta"]) =>
  callIdKeys[harness].map((key) => meta?.[key]).find(Predicate.isString);

const jsonSchemaOf = (schema: Schema.Codec<unknown, unknown>): Record<string, unknown> => {
  const document = Schema.toJsonSchemaDocument(schema, { onExcessProperty: "error" });
  return Object.keys(document.definitions).length === 0
    ? { ...document.schema }
    : { ...document.schema, $defs: document.definitions };
};

const describe = (tool: CogworkTool<unknown>): ToolDescriptor => ({
  name: tool.name,
  description: tool.description,
  inputSchema: jsonSchemaOf(tool.input),
  outputSchema: jsonSchemaOf(tool.result),
  annotations: tool.annotations,
});

// An absent field must be absent in the structured content: `effect/ai` answers "Internal error"
// for a result that has a key with the value `undefined`.
const failed = ({ reason, cause, reached, retryAfterSeconds, issues }: ToolFailure, handling: Handling) =>
  Effect.succeed({
    outcome: {
      ok: false,
      failure: {
        reason,
        cause,
        reached,
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
        ...(issues === undefined ? {} : { issues }),
      },
    } as ToolOutcome,
    handling,
  });

const internal = (name: string) =>
  new ToolFailure({
    reason: "internal",
    cause: `${name} failed inside Cogwork. The cause is in the log of the daemon.`,
    reached: "Not known.",
  });

const notListed = (name: string) =>
  new ToolFailure({
    reason: "not-found",
    cause: `This thread has no Tool with the name ${name}.`,
    reached: "The Tool did not run.",
  });

const without = <K, V>(known: ReadonlyMap<K, V>, key: K) => {
  const next = new Map(known);
  next.delete(key);
  return next;
};

export const make = Effect.fn("ToolHost.make")(function* <R>(catalog: ReadonlyArray<CogworkTool<R>>) {
  const random = yield* SecureRandom.SecureRandom;
  const services = yield* Effect.context<Exclude<R, CallingThread>>();
  const byName = new Map(catalog.map((tool) => [tool.name, tool]));
  const descriptors = new Map(catalog.map((tool) => [tool.name, describe(tool)]));
  const grants = yield* SynchronizedRef.make<ReadonlyMap<string, ThreadGrant>>(new Map());
  const firstOutcomes = yield* SynchronizedRef.make<ReadonlyMap<string, Deferred.Deferred<ToolOutcome>>>(
    new Map(),
  );
  const records = yield* SynchronizedRef.make<ReadonlyArray<CallRecord>>([]);

  const run = (grant: ThreadGrant, tool: CogworkTool<R>, input: unknown) =>
    tool.run(input).pipe(
      Effect.map((success) => ({
        outcome: { ok: true, ...success } as ToolOutcome,
        handling: "ran" as Handling,
      })),
      Effect.catchTag("ToolFailure", (failure) =>
        failed(failure, failure.reason === "wrong-input" ? "wrong-input" : "ran"),
      ),
      Effect.catchDefect((defect) =>
        Effect.andThen(Effect.logError(defect), failed(internal(tool.name), "ran")),
      ),
      Effect.provideService(CallingThread, grant.caller),
      Effect.provideContext(services),
    );

  const once = Effect.fnUntraced(function* (
    key: string,
    grant: ThreadGrant,
    tool: CogworkTool<R>,
    input: unknown,
  ) {
    const mine = yield* Deferred.make<ToolOutcome>();
    const first = yield* SynchronizedRef.modify(firstOutcomes, (known) => {
      const earlier = known.get(key);
      return earlier ? [earlier, known] : [mine, new Map(known).set(key, mine)];
    });
    if (first !== mine) {
      return { outcome: yield* Deferred.await(first), handling: "repeated" as Handling };
    }
    const result = yield* run(grant, tool, input).pipe(
      Effect.onInterrupt(() => SynchronizedRef.update(firstOutcomes, (known) => without(known, key))),
    );
    yield* Deferred.succeed(mine, result.outcome);
    return result;
  });

  const dispatch = (grant: ThreadGrant, name: string, input: unknown, callId: string | undefined) => {
    const tool = grant.tools.includes(name) ? byName.get(name) : undefined;
    if (tool === undefined) return failed(notListed(name), "not-listed");
    if (tool.repeat === "safe" || callId === undefined) return run(grant, tool, input);
    return once(`${grant.caller.thread}\u0000${name}\u0000${callId}`, grant, tool, input);
  };

  const call: ToolHostService["call"] = Effect.fn("ToolHost.call")(function* (grant, name, input, request) {
    const startedAt = yield* Clock.currentTimeMillis;
    const callId = callIdOf(grant.caller.harness, request.meta);
    const { outcome, handling } = yield* dispatch(grant, name, input, callId);
    const endedAt = yield* Clock.currentTimeMillis;
    yield* SynchronizedRef.update(records, (known) => [
      ...known,
      {
        at: startedAt,
        ...grant.caller,
        ...request,
        tool: name,
        input,
        callId,
        handling,
        ok: outcome.ok,
        millis: endedAt - startedAt,
      },
    ]);
    return outcome;
  });

  return ToolHost.of({
    issue: Effect.fn("ToolHost.issue")(function* (grant) {
      const token = Base64Url.encode(yield* random.randomBytes(32));
      yield* SynchronizedRef.update(grants, (known) => new Map(known).set(token, grant));
      return token;
    }),
    revoke: (token) => SynchronizedRef.update(grants, (known) => without(known, token)),
    resolve: (token) => Effect.map(SynchronizedRef.get(grants), (known) => known.get(token)),
    list: (grant) => grant.tools.flatMap((name) => descriptors.get(name) ?? []),
    call,
    records: SynchronizedRef.get(records),
  });
});

export const layer = <R>(catalog: ReadonlyArray<CogworkTool<R>>) =>
  Layer.effect(ToolHost, make(catalog)).pipe(Layer.provide(SecureRandom.layerWebCrypto));

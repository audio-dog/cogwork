import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as FiberSet from "effect/FiberSet";
import * as Option from "effect/Option";
import * as Record from "effect/Record";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as SynchronizedRef from "effect/SynchronizedRef";

import {
  CallerFactsSource,
  type CogworkTool,
  type ListedTool,
  type ThreadId,
  type ToolImage,
  type ToolValue,
} from "./tool-definition";
import { encodeFailure, internalFailure, modeRefused, type ToolFailure, toolNotListed } from "./tool-failure";
import { toolListOf } from "./tool-list";

export interface ToolCall {
  readonly tool: string;
  readonly input: Schema.Json;
  readonly callId: string | null;
  readonly meta: Schema.JsonObject | null;
}

interface TextPart {
  readonly type: "text";
  readonly text: string;
}

interface ImagePart extends ToolImage {
  readonly type: "image";
}

export interface ToolResult {
  readonly content: readonly [TextPart, ...ReadonlyArray<ImagePart>];
  readonly isError: boolean;
}

export interface CallRecord extends ToolCall {
  readonly startedAtMillis: number;
  readonly state: "runs" | "ended" | "interrupted";
  readonly result: ToolResult | null;
}

interface ClaimedCall {
  readonly fiber: Fiber.Fiber<ToolResult>;
  readonly isFirst: boolean;
}

type FirstCalls = ReadonlyMap<string, Fiber.Fiber<ToolResult>>;

const actionOf = Schema.decodeUnknownOption(Schema.Struct({ action: Schema.String }));

const checkOf = ({ checksByAction }: Pick<CogworkTool, "checksByAction">, input: Schema.Json) =>
  Option.flatMap(actionOf(input), ({ action }) => Record.get(checksByAction, action));

const encodeValue = Schema.encodeEffect(Schema.fromJsonString(Schema.Json));

const valueResult = ({ value, images = [] }: ToolValue) =>
  encodeValue(value).pipe(
    Effect.orDie,
    Effect.map((text): ToolResult => ({
      content: [
        { type: "text", text },
        ...images.map(({ mimeType, data }): ImagePart => ({ type: "image", mimeType, data })),
      ],
      isError: false,
    })),
  );

const failureResult = (failure: ToolFailure) =>
  encodeFailure(failure).pipe(
    Effect.orDie,
    Effect.map((text): ToolResult => ({ content: [{ type: "text", text }], isError: true })),
  );

const without = (known: FirstCalls, key: string) => {
  const next = new Map(known);
  next.delete(key);
  return next;
};

export const openToolHost = Effect.fn("ToolHost.open")(function* <R>(
  definitions: ReadonlyArray<CogworkTool<R>>,
  thread: ThreadId,
) {
  const callerFacts = yield* CallerFactsSource;
  const services = yield* Effect.context<R>();
  const listed = toolListOf(definitions, yield* callerFacts.read(thread));
  const running = yield* FiberSet.make<ToolResult>();
  const firstCalls = yield* SynchronizedRef.make<FirstCalls>(new Map());
  const records = yield* Ref.make<ReadonlyArray<CallRecord>>([]);

  const runTool = Effect.fn("ToolHost.runTool")(function* ({ tool: name, input, callId }: ToolCall) {
    const caller = yield* callerFacts.read(thread);
    const tool = listed.find((candidate) => candidate.name === name);
    if (!tool) return yield* toolNotListed(name);
    const check = checkOf(tool, input);
    if (Option.isSome(check) && !check.value.permits(caller)) return yield* modeRefused(check.value.cause);
    return yield* tool
      .run(input, caller, callId)
      .pipe(Effect.updateContext((ofCall: Context.Context<never>) => Context.merge(services, ofCall)));
  });

  const answer = (toolCall: ToolCall) =>
    runTool(toolCall).pipe(
      Effect.flatMap(valueResult),
      Effect.catchTag("ToolFailure", failureResult),
      Effect.tapDefect((defect) =>
        Effect.logError("a Cogwork Tool met a defect", { tool: toolCall.tool, defect }),
      ),
      Effect.catchDefect(() => failureResult(internalFailure(toolCall.tool))),
    );

  const startRecord = Effect.fn("ToolHost.startRecord")(function* (toolCall: ToolCall) {
    const startedAtMillis = yield* Clock.currentTimeMillis;
    const record: CallRecord = { ...toolCall, startedAtMillis, state: "runs", result: null };
    const index = yield* Ref.modify(records, (known) => [known.length, [...known, record]]);
    return { ...record, index };
  });

  const endRecord = Effect.fn("ToolHost.endRecord")(function* (
    { index, ...record }: CallRecord & { readonly index: number },
    exit: Exit.Exit<ToolResult>,
  ) {
    if (Exit.isSuccess(exit)) {
      const ended: CallRecord = { ...record, state: "ended", result: exit.value };
      return yield* Ref.update(records, (known) => known.with(index, ended));
    }
    yield* Ref.update(records, (known) => known.with(index, { ...record, state: "interrupted" }));
    const { callId } = record;
    if (callId !== null) yield* SynchronizedRef.update(firstCalls, (known) => without(known, callId));
  });

  const claim = Effect.fn("ToolHost.claim")(function* (
    toolCall: ToolCall,
    known: FirstCalls,
  ): Effect.fn.Return<readonly [ClaimedCall, FirstCalls]> {
    const { callId } = toolCall;
    const first = callId === null ? undefined : known.get(callId);
    if (first) return [{ fiber: first, isFirst: false }, known];
    const fiber = yield* FiberSet.run(
      running,
      Effect.acquireUseRelease(startRecord(toolCall), answer, endRecord),
    );
    return [{ fiber, isFirst: true }, callId === null ? known : new Map(known).set(callId, fiber)];
  });

  const call = Effect.fn("ToolHost.call")(function* (toolCall: ToolCall) {
    return yield* Effect.uninterruptibleMask((restore) =>
      SynchronizedRef.modifyEffect(firstCalls, (known) => claim(toolCall, known)).pipe(
        Effect.flatMap(({ fiber, isFirst }) =>
          Effect.onInterrupt(restore(Fiber.join(fiber)), () =>
            isFirst ? Fiber.interrupt(fiber) : Effect.void,
          ),
        ),
      ),
    );
  });

  const tools: ReadonlyArray<ListedTool> = listed;
  return { tools, call, records: Ref.get(records) };
});

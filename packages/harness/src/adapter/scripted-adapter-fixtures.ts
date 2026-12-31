import { EventType, type StreamChunk } from "@tanstack/ai";
import type * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import {
  type ConnectInput,
  type HarnessAdapter,
  type HarnessConnection,
  HarnessConnectionError,
  MessageAnswer,
  type ProcessCommand,
  type Turn,
} from "./adapter-contract";
import type { HarnessCapabilities } from "./capabilities";
import { chunkFaults } from "./chunk-check";
import type { RunErrorCode } from "./error-code";
import type { CanChange, LaunchInput } from "./launch-input";

type ScriptedMessage = Data.TaggedEnum<{
  TurnOutput: {
    readonly turnNumber: number;
    readonly chunks: ReadonlyArray<StreamChunk>;
    readonly isLast: boolean;
  };
  BetweenTurns: { readonly answer: MessageAnswer };
}>;
const ScriptedMessage = Data.taggedEnum<ScriptedMessage>();
type TurnOutput = Data.TaggedEnum.Value<ScriptedMessage, "TurnOutput">;

export interface ScriptedConnection {
  readonly input: ConnectInput;
  readonly turns: Effect.Effect<ReadonlyArray<Turn>>;
  readonly changes: Effect.Effect<ReadonlyArray<LaunchInput>>;
  /**
   * Gives chunks to the turn and holds it: the turn ends with `answerTurn` or with a `RUN_ERROR`. When
   * a turn aborts, the output that the test gave for it goes, and the next output is of the next turn.
   */
  readonly emitChunks: (chunks: ReadonlyArray<StreamChunk>) => Effect.Effect<void>;
  /** Gives the last chunks of the turn. The adapter adds `RUN_FINISHED` when they do not end the turn. */
  readonly answerTurn: (chunks: ReadonlyArray<StreamChunk>) => Effect.Effect<void>;
  readonly sendBetweenTurns: (answer: MessageAnswer) => Effect.Effect<void>;
  readonly end: Effect.Effect<void>;
}

export interface ScriptedAdapter {
  readonly adapter: HarnessAdapter;
  readonly connections: Effect.Effect<ReadonlyArray<ScriptedConnection>>;
  readonly nextConnection: Effect.Effect<ScriptedConnection>;
}

interface ScriptedAdapterOptions {
  readonly capabilities?: HarnessCapabilities;
  readonly canChange?: CanChange;
  /** Each `connect` starts this real process. Without it, the adapter starts no process. */
  readonly process?: ProcessCommand;
}

const append =
  <Item>(item: Item) =>
  (items: ReadonlyArray<Item>) => [...items, item];

const endsTurn = ({ type }: StreamChunk) => type === "RUN_FINISHED" || type === "RUN_ERROR";

const stamped = (chunk: (timestamp: number) => StreamChunk) =>
  Stream.fromEffect(Effect.map(Clock.currentTimeMillis, chunk));

const turnStarted = ({ runId, threadId }: Turn) =>
  stamped((timestamp) => ({ type: EventType.RUN_STARTED, runId, threadId, timestamp }));

const turnFinished = ({ runId, threadId }: Turn) =>
  stamped((timestamp) => ({
    type: EventType.RUN_FINISHED,
    runId,
    threadId,
    finishReason: "stop",
    timestamp,
  }));

const processEnded = stamped((timestamp) => ({
  type: EventType.RUN_ERROR,
  code: "process-ended" satisfies RunErrorCode,
  message: "The Harness process ended before the end of the turn.",
  timestamp,
}));

const aborted = (signal: AbortSignal) =>
  Effect.suspend(() =>
    signal.aborted
      ? Effect.void
      : Stream.fromEventListener(signal, "abort").pipe(Stream.take(1), Stream.runDrain),
  );

const startScriptedProcess = (input: ConnectInput, command: ProcessCommand) =>
  input.startProcess(command).pipe(
    Effect.mapError(
      () =>
        new HarnessConnectionError({
          code: "process-ended",
          message: "The Harness process did not start.",
        }),
    ),
  );

export const makeScriptedAdapter = Effect.fn("ScriptedAdapter.make")(function* (
  options: ScriptedAdapterOptions = {},
) {
  const connections = yield* Ref.make<ReadonlyArray<ScriptedConnection>>([]);
  const newConnections = yield* Queue.unbounded<ScriptedConnection>();
  const emitted = yield* Ref.make<ReadonlyArray<{ readonly threadId: string; readonly chunk: StreamChunk }>>(
    [],
  );

  const checkChunk = Effect.fn("ScriptedAdapter.checkChunk")(function* (
    threadId: string,
    chunk: StreamChunk,
  ) {
    const all = yield* Ref.updateAndGet(emitted, append({ threadId, chunk }));
    const ofThread = all.filter((entry) => entry.threadId === threadId);
    const faults = chunkFaults(ofThread.map((entry) => entry.chunk));
    if (faults.length > 0) {
      return yield* Effect.die(new Error(`The scripted chunks break the contract: ${faults.join("; ")}`));
    }
  });

  const connect = Effect.fn("ScriptedAdapter.connect")(function* (input: ConnectInput) {
    const messages = yield* Queue.unbounded<{ readonly content: ScriptedMessage }, Cause.Done>();
    const turnOutput = yield* Queue.unbounded<TurnOutput, Cause.Done>();
    const turns = yield* Ref.make<ReadonlyArray<Turn>>([]);
    const changes = yield* Ref.make<ReadonlyArray<LaunchInput>>([]);
    const scriptedTurnNumber = yield* Ref.make(1);
    yield* Effect.addFinalizer(() => Queue.end(turnOutput));
    const send = (content: ScriptedMessage) => Effect.asVoid(Queue.offer(messages, { content }));
    const end = () => Effect.asVoid(Queue.end(messages));

    const process = options.process ? yield* startScriptedProcess(input, options.process) : null;
    if (process) {
      yield* Effect.raceFirst(Stream.runDrain(process.output), process.exit).pipe(
        Effect.ignore,
        Effect.andThen(end()),
        Effect.forkScoped,
      );
    }

    const sendOutput = Effect.fn("ScriptedAdapter.sendOutput")(function* (
      chunks: ReadonlyArray<StreamChunk>,
      isLast: boolean,
    ) {
      const turnNumber = yield* Ref.getAndUpdate(scriptedTurnNumber, (number) =>
        isLast ? number + 1 : number,
      );
      yield* send(ScriptedMessage.TurnOutput({ turnNumber, chunks, isLast }));
    });

    const outputOf = (turn: Turn, turnNumber: number) =>
      Stream.fromEffectRepeat(Queue.take(turnOutput)).pipe(
        Stream.filter((output) => output.turnNumber === turnNumber),
        Stream.flatMap((output) =>
          Stream.concat(
            Stream.fromIterable(output.chunks),
            output.isLast ? turnFinished(turn) : Stream.empty,
          ),
        ),
      );

    const chunksOf = (turn: Turn, turnNumber: number) =>
      turnStarted(turn).pipe(
        Stream.concat(outputOf(turn, turnNumber)),
        Stream.concat(processEnded),
        Stream.takeUntil(endsTurn),
        Stream.interruptWhen(aborted(turn.signal)),
        Stream.takeWhile(() => !turn.signal.aborted),
        Stream.tap((chunk) => checkChunk(turn.threadId, chunk)),
        Stream.ensuring(Ref.update(scriptedTurnNumber, (number) => Math.max(number, turnNumber + 1))),
      );

    const connection: HarnessConnection = {
      version: null,
      messages: Stream.fromQueue(messages).pipe(Stream.onEnd(Queue.end(turnOutput))),
      ready: Effect.void,
      receive: ({ content }) => {
        if (ScriptedMessage.$is("TurnOutput")(content)) {
          return Effect.as(Queue.offer(turnOutput, content), MessageAnswer.Nothing({}));
        }
        const isBetweenTurns = ScriptedMessage.$is("BetweenTurns")(content);
        return Effect.succeed(isBetweenTurns ? content.answer : MessageAnswer.Nothing({}));
      },
      runTurn: (turn) =>
        Ref.updateAndGet(turns, append(turn)).pipe(
          Effect.map(({ length: turnNumber }) => chunksOf(turn, turnNumber)),
          Stream.unwrap,
        ),
      change: (next) => Ref.update(changes, append(next)),
      close: process?.endInput ?? end(),
    };

    const scripted: ScriptedConnection = {
      input,
      turns: Ref.get(turns),
      changes: Ref.get(changes),
      emitChunks: (chunks) => sendOutput(chunks, chunks.some(endsTurn)),
      answerTurn: (chunks) => sendOutput(chunks, true),
      sendBetweenTurns: (answer) => send(ScriptedMessage.BetweenTurns({ answer })),
      end: end(),
    };
    yield* Ref.update(connections, append(scripted));
    yield* Queue.offer(newConnections, scripted);
    return connection;
  });

  const scriptedAdapter: ScriptedAdapter = {
    adapter: {
      harness: "claude",
      oldestVersion: null,
      capabilities: () => options.capabilities ?? {},
      removedEnvironment: [],
      canChange: options.canChange,
      connect,
    },
    connections: Ref.get(connections),
    nextConnection: Queue.take(newConnections),
  };
  return scriptedAdapter;
});

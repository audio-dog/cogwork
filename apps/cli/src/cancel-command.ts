import { CancelRunError, DaemonRpcs, RunId, TrimmedNonEmptyString } from "@cogwork/contracts";
import * as Argument from "effect/cli/Argument";
import * as CliError from "effect/cli/CliError";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as RpcClient from "effect/rpc/RpcClient";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import * as Schema from "effect/Schema";

import { socketFlag } from "./commands";
import { clientLayer } from "./rpc";
import { terminalLine } from "./terminal-text";

interface CancelOptions {
  readonly run: string;
  readonly note?: string;
}

interface CancelRequest {
  readonly runId: RunId;
  readonly note?: string;
}

const inputError = (message: string, cause: unknown) =>
  new CliError.UserError({ cause, userMessage: terminalLine(message) });

const decodeInput =
  <A, I>(schema: Schema.Codec<A, I>) =>
  (input: unknown) =>
    Schema.decodeUnknownEffect(schema)(input).pipe(
      Effect.mapError((error) => inputError(`Invalid cancel input: ${error.message}`, error)),
    );

const decodeRunId = decodeInput(RunId);
const decodeNote = decodeInput(TrimmedNonEmptyString);

export const makeCancelRequest = Effect.fn("cancel.makeRequest")(function* (options: CancelOptions) {
  const runId = yield* decodeRunId(options.run);
  const note = options.note === undefined ? undefined : yield* decodeNote(options.note);
  return { runId, ...(note ? { note } : {}) };
});

const finishedStatus = (status: CancelRunError["status"]) => (status === undefined ? "" : ` as ${status}`);

const cancelRunRefusals = {
  "not-found": (error: CancelRunError) => `no Run has the id ${error.runId}`,
  "already-finished": (error: CancelRunError) =>
    `Run ${error.runId} already finished${finishedStatus(error.status)}`,
} satisfies Record<CancelRunError["reason"], (error: CancelRunError) => string>;

const failureDetail = (error: CancelRunError | RpcClientError) =>
  Schema.is(CancelRunError)(error) ? cancelRunRefusals[error.reason](error) : error.message;

export const cancelError = (error: CancelRunError | RpcClientError) =>
  inputError(`Could not cancel the run: ${failureDetail(error)}`, error);

export const formatCancelResult = (request: CancelRequest) => terminalLine(`Cancelled run ${request.runId}`);

const runCancel = Effect.fn("cancel.run")(
  function* (options: CancelOptions & { readonly socket: string }) {
    const request = yield* makeCancelRequest(options);
    const client = yield* RpcClient.make(DaemonRpcs);
    yield* client.CancelRun(request).pipe(Effect.mapError(cancelError));
    yield* Console.log(formatCancelResult(request));
  },
  (effect, options) => effect.pipe(Effect.scoped, Effect.provide(clientLayer(options.socket))),
);

const runArgument = Argument.String("run-id").pipe(
  Argument.withDescription("Id of the running Run to cancel, as `cogwork runs` prints it"),
);

const noteFlag = Flag.String("note").pipe(
  Flag.withDescription("Optional note to record on the cancelled work item"),
  Flag.optional,
);

export const cancelCommand = Command.make("cancel", {
  socket: socketFlag,
  run: runArgument,
  note: noteFlag,
}).pipe(
  Command.withDescription(
    "Cancel a running Run. Its work item parks as cancelled; `cogwork hand-back` lets it run again",
  ),
  Command.withHandler(({ note, ...options }) =>
    runCancel(
      Option.match(note, {
        onNone: () => options,
        onSome: (value) => ({ ...options, note: value }),
      }),
    ),
  ),
);

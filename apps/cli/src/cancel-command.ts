import { CancelRunError, RunId, TrimmedNonEmptyString } from "@cogwork/contracts";
import * as Argument from "effect/cli/Argument";
import * as CliError from "effect/cli/CliError";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import * as Schema from "effect/Schema";

import { withDataFolder } from "./commands";
import { clientLayer, type DaemonRpcTimeout, DaemonClient } from "./rpc";
import { terminalLine } from "./terminal-text";

interface CancelOptions {
  readonly run: string;
  readonly note?: string;
}

interface CancelRequest {
  readonly runId: RunId;
  readonly note?: string;
}

const userError = (message: string, cause: unknown) =>
  new CliError.UserError({ cause, userMessage: terminalLine(message) });

const decodeInput =
  <A, I>(label: string, schema: Schema.Codec<A, I>) =>
  (input: I) =>
    Schema.decodeEffect(schema)(input).pipe(
      Effect.mapError((error) => userError(`Invalid ${label}: ${error.message}`, error)),
    );

const decodeRunId = decodeInput("Run id", RunId);
const decodeNote = decodeInput("note", TrimmedNonEmptyString);

export const makeCancelRequest = Effect.fn("cancel.makeRequest")(function* (options: CancelOptions) {
  const runId = yield* decodeRunId(options.run);
  const note = options.note === undefined ? undefined : yield* decodeNote(options.note);
  return note ? { runId, note } : { runId };
});

const cancelRunRefusals = {
  "not-found": (error: CancelRunError) => `no Run has the id ${error.runId}`,
  "already-finished": (error: CancelRunError) =>
    `Run ${error.runId} already finished${error.status === undefined ? "" : ` as ${error.status}`}`,
} satisfies Record<CancelRunError["reason"], (error: CancelRunError) => string>;

type CancelFailure = CancelRunError | DaemonRpcTimeout | RpcClientError;

const failureDetail = (error: CancelFailure) =>
  Schema.is(CancelRunError)(error) ? cancelRunRefusals[error.reason](error) : error.message;

export const cancelError = (error: CancelFailure) =>
  userError(`Could not cancel the run: ${failureDetail(error)}`, error);

export const formatCancelResult = (request: CancelRequest) => terminalLine(`Cancelled run ${request.runId}`);

const runCancel = Effect.fn("cancel.run")(
  function* (options: CancelOptions & { readonly socket: string }) {
    const request = yield* makeCancelRequest(options);
    const client = yield* DaemonClient;
    yield* client.CancelRun(request).pipe(Effect.mapError(cancelError));
    yield* Console.log(formatCancelResult(request));
  },
  (effect, options) => effect.pipe(Effect.provide(clientLayer(options.socket))),
);

const runArgument = Argument.String("run-id").pipe(
  Argument.withDescription("Id of the running Run to cancel, as `cogwork runs` prints it"),
);

const noteFlag = Flag.String("note").pipe(
  Flag.withDescription("Optional note to record on the cancelled work item"),
  Flag.optional,
);

export const cancelCommand = Command.make("cancel", {
  run: runArgument,
  note: noteFlag,
}).pipe(
  Command.withDescription(
    "Cancel a running Run. Its work item parks as cancelled; `cogwork hand-back` lets it run again",
  ),
  Command.withHandler(
    withDataFolder(({ note, run }, folder) =>
      runCancel(
        Option.match(note, {
          onNone: () => ({ run, socket: folder.socket }),
          onSome: (value) => ({ run, socket: folder.socket, note: value }),
        }),
      ),
    ),
  ),
);

// @effect-diagnostics-next-line nodeBuiltinImport:off
import * as Fs from "node:fs";

import { ProcessProfileError } from "@cogwork/process-diagnostics";
import { NodeSink, NodeStream } from "@effect/platform-node";
import * as Effect from "effect/Effect";

const openProfileFds = () => ({
  requests: Fs.createReadStream("", { fd: 3 }),
  responses: Fs.createWriteStream("", { fd: 4 }),
});

export const profileFdTransport = Effect.acquireRelease(
  Effect.try({
    try: openProfileFds,
    catch: (cause) => ProcessProfileError.make({ operation: "open process profile transport", cause }),
  }),
  ({ requests, responses }) =>
    Effect.sync(() => {
      requests.destroy();
      responses.destroy();
    }),
).pipe(
  Effect.map(({ requests, responses }) => ({
    requests: NodeStream.fromReadable({ evaluate: () => requests, closeOnDone: true }),
    responses: NodeSink.fromWritable({
      evaluate: () => responses,
      onError: (cause) => ProcessProfileError.make({ operation: "send process profile response", cause }),
      endOnDone: true,
    }),
  })),
);

import {
  ProcessProfileError,
  type ProcessProfileResponse as ProcessProfileResponseValue,
} from "@cogwork/process-diagnostics";
import * as Effect from "effect/Effect";

export const processSendTimeout = "5 seconds";

export const sendProcessResponse = (response: ProcessProfileResponseValue) =>
  Effect.callback<void, ProcessProfileError>((resume) => {
    if (!process.send) {
      resume(
        Effect.fail(
          ProcessProfileError.make({
            operation: "send process profile response",
            cause: "Process channel is unavailable",
          }),
        ),
      );
      return;
    }
    try {
      process.send(response, (error) => {
        if (!error) {
          resume(Effect.void);
          return;
        }
        resume(
          Effect.fail(ProcessProfileError.make({ operation: "send process profile response", cause: error })),
        );
      });
    } catch (cause) {
      resume(Effect.fail(ProcessProfileError.make({ operation: "send process profile response", cause })));
    }
  }).pipe(
    Effect.timeout(processSendTimeout),
    Effect.catchTag("TimeoutError", (cause) =>
      ProcessProfileError.make({ operation: "send process profile response", cause }),
    ),
  );

export const listenForProcessMessages = (onMessage: (message: unknown) => void) =>
  Effect.acquireRelease(
    Effect.sync(() => process.on("message", onMessage)),
    () => Effect.sync(() => process.off("message", onMessage)),
  );

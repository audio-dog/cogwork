import * as Cause from "effect/Cause";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const fallback = "The daemon request failed. Check the daemon log for details.";

const decodeMessageCarrier = Schema.decodeUnknownOption(Schema.Struct({ message: Schema.NonEmptyString }));

export const daemonFailureMessage = <E>(cause: Cause.Cause<E>) =>
  Option.match(decodeMessageCarrier(Cause.squash(cause)), {
    onNone: () => fallback,
    onSome: ({ message }) => message,
  });

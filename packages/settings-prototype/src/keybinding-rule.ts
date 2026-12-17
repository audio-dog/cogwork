import * as Schema from "effect/Schema";

/** A short list for the prototype. The list of the build has the ids of t3code (ADR 0062). */
export const AppCommandId = Schema.Literals([
  "sidebar.toggle",
  "palette.open",
  "thread.new",
  "settings.open",
]);
export type AppCommandId = typeof AppCommandId.Type;

export const KeybindingRule = Schema.Struct({
  key: Schema.NonEmptyString.annotate({ description: "The keys, such as mod+shift+k." }),
  command: AppCommandId.annotate({ description: "The App command that the keys start." }),
  when: Schema.optionalKey(
    Schema.String.annotate({
      description: "A condition on context keys, such as sidebarVisible && !inputFocus.",
    }),
  ),
});
export type KeybindingRule = typeof KeybindingRule.Type;

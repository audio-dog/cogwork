// PROTOTYPE — throwaway (#1739).
import { createFileRoute } from "@tanstack/react-router";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { SettingsPrototypeProvider } from "../components/settings-prototype-provider";
import { SettingsPrototypeShell } from "../components/settings-prototype-shell";

const optionalText = Schema.optionalKey(Schema.String.pipe(Schema.catchDecoding(() => Effect.succeedNone)));

const SettingsPrototypeSearch = Schema.Struct({
  page: optionalText,
  project: optionalText,
  jump: optionalText,
  problems: optionalText,
});

function SettingsPrototypePage() {
  return (
    <SettingsPrototypeProvider>
      <SettingsPrototypeShell />
    </SettingsPrototypeProvider>
  );
}

export const Route = createFileRoute("/settings-prototype")({
  validateSearch: Schema.toStandardSchemaV1(SettingsPrototypeSearch),
  component: SettingsPrototypePage,
});

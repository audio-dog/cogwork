// PROTOTYPE — throwaway route for the chat home layout prototype (wayfinder ticket #1535): the
// app shell with the chat as the home screen. The maintainer chose the layout "Chat shell,
// Workflows page" from three, and the one-row header of the thread list from three. The route is
// outside `/_app`, so the prototype owns the full window.
// The Definitions tab of its Workflows page is the Workflow editor prototype (wayfinder ticket
// #1536). The search params hold the place: `surface`, `editor` (the variant) and `workflow` (the
// id), for example `/layout-prototype?surface=workflows&editor=B&workflow=review`.
// Wayfinder ticket #1755 adds `layout`: the variant of the place of the Workflows and the Runs in
// the main layout (A to D; D is the default), and the surface `runs`.
// The prototype reads four more search params one time, when it starts: `thread`, `notices`,
// `toolCalls` and `state`.
// The prototype of a Park and a shared problem in "Needs you" adds `needsYou` (its variant, A to C),
// the surface `needs-you`, and `cause` (the cause or the shared problem that the main view shows).
// Delete this route with components/layout-prototype*.{ts,tsx,css}, store/layout-prototype*.ts,
// components/workflow-editor-prototype*.{ts,tsx}, store/workflow-editor-prototype*.ts,
// components/prototype-switcher.tsx, and the dependencies `@shadcn/helpers`, `@tanstack/ai-client`,
// `@tanstack/ai-react` and `yaml` of apps/desktop.

import { createFileRoute } from "@tanstack/react-router";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { LayoutPrototypeProvider } from "../components/layout-prototype-provider";
import { LayoutPrototypeShell } from "../components/layout-prototype-shell";
import { WorkflowEditorProvider } from "../components/workflow-editor-prototype-provider";

// A value that the schema does not have goes from the validated search, but the search of a match
// still has the key of the URL below it. Each provider reads its key with a function that gives
// the default for a value that it does not know (`surfaceOf`, `editorVariantOf`).
const PrototypeSearch = Schema.Struct({
  surface: Schema.optionalKey(
    Schema.Literals(["chat", "workflows", "runs", "needs-you"]).pipe(
      Schema.catchDecoding(() => Effect.succeedNone),
    ),
  ),
  needsYou: Schema.optionalKey(
    Schema.Literals(["A", "B", "C"]).pipe(Schema.catchDecoding(() => Effect.succeedNone)),
  ),
  cause: Schema.optionalKey(Schema.String.pipe(Schema.catchDecoding(() => Effect.succeedNone))),
  layout: Schema.optionalKey(
    Schema.Literals(["A", "B", "C", "D"]).pipe(Schema.catchDecoding(() => Effect.succeedNone)),
  ),
  editor: Schema.optionalKey(
    Schema.Literals(["A", "B", "C", "D"]).pipe(Schema.catchDecoding(() => Effect.succeedNone)),
  ),
  workflow: Schema.optionalKey(Schema.String.pipe(Schema.catchDecoding(() => Effect.succeedNone))),
  state: Schema.optionalKey(
    Schema.Literals(["newer-revision", "agent-change"]).pipe(Schema.catchDecoding(() => Effect.succeedNone)),
  ),
  thread: Schema.optionalKey(Schema.String.pipe(Schema.catchDecoding(() => Effect.succeedNone))),
  notices: Schema.optionalKey(Schema.String.pipe(Schema.catchDecoding(() => Effect.succeedNone))),
  toolCalls: Schema.optionalKey(
    Schema.Literals(["showAll", "hideSuccessful", "hideAll", "zen"]).pipe(
      Schema.catchDecoding(() => Effect.succeedNone),
    ),
  ),
});

function LayoutPrototypePage() {
  return (
    <LayoutPrototypeProvider>
      <WorkflowEditorProvider>
        <LayoutPrototypeShell />
      </WorkflowEditorProvider>
    </LayoutPrototypeProvider>
  );
}

export const Route = createFileRoute("/layout-prototype")({
  validateSearch: Schema.toStandardSchemaV1(PrototypeSearch),
  component: LayoutPrototypePage,
});

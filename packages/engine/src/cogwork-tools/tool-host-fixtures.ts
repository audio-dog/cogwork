import { HarnessName } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import type * as Schema from "effect/Schema";

import { type CallerFacts, CallerFactsSource, defineTool, noInput, ThreadId } from "./tool-definition";
import type { ToolCall } from "./tool-host";

export const heron = ThreadId.make("thread-heron");

export const personThread: CallerFacts = {
  id: heron,
  harness: HarnessName.make("claude-code"),
  projectId: null,
  lineage: null,
  permissionMode: "full-access",
  planMode: false,
  startedBy: "person",
};

export class StoredFacts extends Context.Service<StoredFacts, Ref.Ref<CallerFacts>>()(
  "@cogwork/engine/cogwork-tools/tool-host-fixtures/StoredFacts",
) {
  static readonly layer = Layer.effect(StoredFacts, Ref.make(personThread));
}

export const callerFactsLayer = Layer.effect(
  CallerFactsSource,
  Effect.map(StoredFacts, (stored) => ({
    read: (id: ThreadId) => Effect.map(Ref.get(stored), (facts) => ({ ...facts, id })),
  })),
).pipe(Layer.provideMerge(StoredFacts.layer));

export const changeFacts = (change: Partial<CallerFacts>) =>
  Effect.flatMap(StoredFacts, (stored) => Ref.update(stored, (facts) => ({ ...facts, ...change })));

export const plainTool = {
  description: "A Tool of a test.",
  input: noInput,
  facts: { onlyReads: false, canDestroy: false, reachesOutsideSystem: false },
  listedFor: () => true,
  checksByAction: {},
};

export const readTool = (name: string, listedFor: (caller: CallerFacts) => boolean = () => true) =>
  defineTool({
    ...plainTool,
    name,
    listedFor,
    handler: () => Effect.succeed({ value: `${name} ran` }),
  });

export const callOf = (tool: string, input: Schema.Json = {}, callId: string | null = null): ToolCall => ({
  tool,
  input,
  callId,
  meta: null,
});

import { type HarnessName, makeBrand } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { type ToolFailure, wrongInput } from "./tool-failure";

export const ThreadId = makeBrand("ThreadId");
export type ThreadId = typeof ThreadId.Type;

export interface CallerFacts {
  readonly id: ThreadId;
  readonly harness: HarnessName;
  readonly projectId: string | null;
  readonly lineage: {
    readonly parent: ThreadId;
    readonly relation: "fork" | "side-chat" | "subagent";
  } | null;
  readonly permissionMode: "approval-required" | "auto-accept-edits" | "auto" | "full-access" | null;
  readonly planMode: boolean | null;
  readonly startedBy: "person" | "parent-agent" | "trigger" | null;
}

export class CallerFactsSource extends Context.Service<
  CallerFactsSource,
  { readonly read: (thread: ThreadId) => Effect.Effect<CallerFacts> }
>()("@cogwork/engine/cogwork-tools/tool-definition/CallerFactsSource") {}

export class CallingThread extends Context.Service<CallingThread, CallerFacts>()(
  "@cogwork/engine/cogwork-tools/tool-definition/CallingThread",
) {}

export class ToolCallId extends Context.Service<ToolCallId, string | null>()(
  "@cogwork/engine/cogwork-tools/tool-definition/ToolCallId",
) {}

export interface PermissionModeCheck {
  readonly permits: (caller: CallerFacts) => boolean;
  readonly cause: string;
}

export const fullAccessOutsidePlanMode: PermissionModeCheck = {
  permits: ({ permissionMode, planMode }) => permissionMode === "full-access" && planMode === false,
  cause:
    "This call works only for a thread in Full access that is not in plan mode. The call makes no approval request.",
};

export interface ToolImage {
  readonly mimeType: string;
  readonly data: Uint8Array;
}

export interface ToolValue {
  readonly value: Schema.Json;
  readonly images?: ReadonlyArray<ToolImage>;
}

export interface ListedTool {
  readonly name: string;
  readonly description: string;
  readonly input: Schema.Codec<unknown, unknown>;
  readonly facts: {
    readonly onlyReads: boolean;
    readonly canDestroy: boolean;
    readonly reachesOutsideSystem: boolean;
  };
}

interface ToolRules {
  readonly listedFor: (caller: CallerFacts) => boolean;
  readonly checksByAction: Readonly<Record<string, PermissionModeCheck>>;
}

export interface CogworkTool<R = never> extends ListedTool, ToolRules {
  readonly run: (
    input: Schema.Json,
    caller: CallerFacts,
    callId: string | null,
  ) => Effect.Effect<ToolValue, ToolFailure, R>;
}

interface ToolDefinition<Input, R> extends Omit<ListedTool, "input">, ToolRules {
  readonly input: Schema.Codec<Input, unknown>;
  readonly handler: (input: Input) => Effect.Effect<ToolValue, ToolFailure, R>;
}

export const defineTool = <Input, R>({
  handler,
  ...tool
}: ToolDefinition<Input, R>): CogworkTool<Exclude<Exclude<R, CallingThread>, ToolCallId>> => {
  const decode = Schema.decodeUnknownEffect(Schema.toCodecJson(tool.input), {
    errors: "all",
    onExcessProperty: "error",
  });
  return {
    ...tool,
    run: (input, caller, callId) =>
      decode(input).pipe(
        Effect.mapError((error) => wrongInput(tool.name, error)),
        Effect.flatMap(handler),
        Effect.provideService(CallingThread, caller),
        Effect.provideService(ToolCallId, callId),
      ),
  };
};

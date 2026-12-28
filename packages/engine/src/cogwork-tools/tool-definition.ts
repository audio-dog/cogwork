import { type HarnessName, makeBrand } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";

import { modeRefused, type ToolFailure, wrongInput } from "./tool-failure";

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

export const noInput = Schema.Record(Schema.String, Schema.Never);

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

export interface CogworkTool<R = never> extends ListedTool {
  readonly listedFor: (caller: CallerFacts) => boolean;
  readonly run: (
    input: Schema.Json,
    caller: CallerFacts,
    callId: string | null,
  ) => Effect.Effect<ToolValue, ToolFailure, R>;
}

type ActionOf<Input> = Input extends { readonly action: infer Action extends string } ? Action : never;

interface ToolDefinition<Input, R> extends Omit<ListedTool, "input"> {
  readonly input: Schema.Codec<Input, unknown>;
  readonly listedFor: (caller: CallerFacts) => boolean;
  readonly checksByAction: { readonly [Action in ActionOf<Input>]?: PermissionModeCheck };
  readonly handler: (input: Input) => Effect.Effect<ToolValue, ToolFailure, R>;
}

const actionOf = Schema.decodeUnknownOption(Schema.Struct({ action: Schema.String }));

type ChecksByAction = Readonly<Record<string, PermissionModeCheck | undefined>>;

const refuseByMode = (
  checks: ChecksByAction,
  caller: CallerFacts,
  called: ReturnType<typeof actionOf>,
): Effect.Effect<void, ToolFailure> =>
  called.pipe(
    Option.flatMap(({ action }) => Record.get(checks, action)),
    Option.filter(Predicate.isNotUndefined),
    Option.filter(({ permits }) => !permits(caller)),
    Option.match({
      onNone: () => Effect.void,
      onSome: ({ cause }) => Effect.fail(modeRefused(cause)),
    }),
  );

export const defineTool = <Input, R>({
  handler,
  checksByAction,
  ...tool
}: ToolDefinition<Input, R>): CogworkTool<Exclude<Exclude<R, CallingThread>, ToolCallId>> => {
  const decode = Schema.decodeUnknownEffect(Schema.toCodecJson(tool.input), {
    errors: "all",
    onExcessProperty: "error",
  });
  const parse = (input: Schema.Json) =>
    decode(input).pipe(Effect.mapError((error) => wrongInput(tool.name, error)));
  return {
    ...tool,
    run: (input, caller, callId) =>
      refuseByMode(checksByAction, caller, actionOf(input)).pipe(
        Effect.andThen(() => parse(input)),
        Effect.tap((decoded) => refuseByMode(checksByAction, caller, actionOf(decoded))),
        Effect.flatMap(handler),
        Effect.provideService(CallingThread, caller),
        Effect.provideService(ToolCallId, callId),
      ),
  };
};

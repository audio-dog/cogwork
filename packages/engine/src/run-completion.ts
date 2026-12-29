import {
  type OperationKey,
  ParkReason,
  type RunId,
  type RunRecord,
  type WorkflowNodeId,
  type WorkflowOperationElement,
} from "@cogwork/contracts";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";

import type { CoordinationView } from "./coordination";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { WorkflowActionPlanExecution } from "./workflow-action-plan";
import { fanOutAdmission } from "./workflow-run-admission";

export type RunCompletionRoute = Data.TaggedEnum<{
  Complete: Record<never, never>;
  HandOff: { readonly node: WorkflowNodeId };
  Retry: Record<never, never>;
  Replan: Record<never, never>;
  Park: Record<never, never>;
  Exhaust: { readonly park: Extract<ParkReason, { readonly _tag: "Exhausted" }> };
  ParkStuck: { readonly park: Extract<ParkReason, { readonly _tag: "Stuck" }> };
  FanOut: {
    readonly children: ReadonlyArray<{
      readonly admission: TriggerAdmission;
      readonly element: WorkflowOperationElement;
    }>;
  };
}>;
export const RunCompletionRoute = Data.taggedEnum<RunCompletionRoute>();

export type CompletionAttempt =
  | { readonly outcome: "succeeded" }
  | { readonly outcome: "failed"; readonly reason: string; readonly atMillis?: number | undefined };

export interface RunCompletion {
  readonly settle: Extract<
    RunRecord["status"],
    "succeeded" | "failed" | "declined" | "exhausted" | "interrupted"
  >;
  readonly attempt: CompletionAttempt | null;
  readonly route: RunCompletionRoute;
}

type UnfinishedExecution = Exclude<WorkflowActionPlanExecution["_tag"], "Complete">;

const unfinishedCompletion: Record<UnfinishedExecution, RunCompletion> = {
  Retry: { settle: "failed", attempt: null, route: RunCompletionRoute.Retry() },
  Replan: { settle: "interrupted", attempt: null, route: RunCompletionRoute.Replan() },
  AwaitingApproval: { settle: "succeeded", attempt: null, route: RunCompletionRoute.Park() },
  HandedToYou: { settle: "succeeded", attempt: null, route: RunCompletionRoute.Park() },
  Parked: { settle: "failed", attempt: null, route: RunCompletionRoute.Park() },
};

const succeeded: CompletionAttempt = { outcome: "succeeded" };

const completedRoute = (handOff: WorkflowNodeId | null) =>
  handOff === null ? RunCompletionRoute.Complete() : RunCompletionRoute.HandOff({ node: handOff });

export const actionPlanCompletion = (execution: WorkflowActionPlanExecution): RunCompletion =>
  WorkflowActionPlanExecution.$is("Complete")(execution)
    ? { settle: "succeeded", attempt: succeeded, route: completedRoute(execution.handOff) }
    : unfinishedCompletion[execution._tag];

export const failedAttemptCompletion = (
  afterAttempt: CoordinationView,
  key: OperationKey,
  reason: string,
  status: "failed" | "declined",
): RunCompletion =>
  afterAttempt.counters(key).exhausted
    ? {
        settle: "exhausted",
        attempt: null,
        route: RunCompletionRoute.Exhaust({
          park: ParkReason.cases.Exhausted.make({ reason }, { disableChecks: true }),
        }),
      }
    : { settle: status, attempt: null, route: RunCompletionRoute.Retry() };

const stuckAttemptCompletion = (summary: string, attempt: CompletionAttempt): RunCompletion => ({
  settle: "failed",
  attempt,
  route: RunCompletionRoute.ParkStuck({
    park: ParkReason.cases.Stuck.make({ summary }, { disableChecks: true }),
  }),
});

export const stuckCompletion = (summary: string) =>
  stuckAttemptCompletion(summary, { outcome: "failed", reason: summary });

export const stillOpenCompletion = (
  openReason: string,
  agentSummary: string,
  runStartedAtMillis: number | undefined,
) => {
  const reason = `The agent reported done, and ${openReason}. ${agentSummary}`;
  // A Park wakes only on input newer than its failed attempt, and input that arrived during the Run must wake it.
  return stuckAttemptCompletion(reason, { outcome: "failed", reason, atMillis: runStartedAtMillis });
};

export const fanOutCompletion = (
  admission: TriggerAdmission,
  run: RunId,
  elements: ReadonlyArray<WorkflowOperationElement>,
) =>
  Effect.forEach(
    elements,
    (element, position) =>
      Effect.map(fanOutAdmission(admission, run, position, element), (child) => ({
        admission: child,
        element,
      })),
    { concurrency: 1 },
  ).pipe(
    Effect.map(
      (children) =>
        ({
          settle: "succeeded",
          attempt: succeeded,
          route: RunCompletionRoute.FanOut({ children }),
        }) satisfies RunCompletion,
    ),
  );

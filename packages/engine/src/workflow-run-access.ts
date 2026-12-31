import { ParkReason, type RunPlanSandbox } from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { WorkspaceIssueTrackerBinding } from "./projects/projector";
import { resolveRunAccess } from "./run-access";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";

export const admittedRunAccess = (
  admission: TriggerAdmission,
  sandbox: RunPlanSandbox,
  workspace: WorkspaceIssueTrackerBinding | null,
) =>
  resolveRunAccess(sandbox, workspace).pipe(
    Effect.mapError((error) => ({
      message: error.message,
      park: error.retryable
        ? null
        : ParkReason.cases.PlanRejected.make({ reason: error.message, entry: admission.event.entry }),
    })),
    Effect.result,
  );

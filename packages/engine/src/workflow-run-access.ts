import type { ParkReason, RunPlanSandbox } from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { WorkspaceIssueTrackerBinding } from "./projector";
import { resolveRunAccess } from "./run-access";
import type { TriggerAdmission } from "./trigger-observation-admission";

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
        : ({
            _tag: "PlanRejected",
            reason: error.message,
            entry: admission.event.entry,
          } satisfies ParkReason),
    })),
    Effect.result,
  );

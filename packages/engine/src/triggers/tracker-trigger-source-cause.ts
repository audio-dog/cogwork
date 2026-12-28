import {
  Cause,
  type ControlStoreFailure,
  type WorkflowActionOrigin,
  type WorkItemId,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { WorkflowArtifactStoreService } from "../workflow-artifact-store";

const unknownCause = Cause.cases.Unknown.make({});

const causeOf = (origin: WorkflowActionOrigin | null): Cause =>
  origin === null ? unknownCause : Cause.cases.Cogwork.make({ origin: origin.item, lineage: origin.lineage });

const unknownCauseAfterWarning = (error: ControlStoreFailure) =>
  Effect.logWarning("Workflow artifact origin read failed", { error }).pipe(Effect.as(unknownCause));

export const originCauseOf = (
  artifacts: WorkflowArtifactStoreService | null,
  workspace: WorkspaceId,
  id: WorkItemId,
) =>
  (artifacts?.origin(workspace, id) ?? Effect.succeed(null)).pipe(
    Effect.map(causeOf),
    Effect.catch(unknownCauseAfterWarning),
  );

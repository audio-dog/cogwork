import type { WorkspaceRegistrationError } from "@cogwork/contracts";
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";

import type { RegistryState } from "./projector";

export interface WorkspaceRegistryService {
  readonly state: Effect.Effect<RegistryState>;
  readonly refresh: Effect.Effect<RegistryState, WorkspaceRegistrationError>;
}

export class WorkspaceRegistry extends Context.Service<WorkspaceRegistry, WorkspaceRegistryService>()(
  "@cogwork/engine/projects/registry-service/WorkspaceRegistry",
) {}

export const readOnlyRegistry = (state: RegistryState): WorkspaceRegistryService => ({
  state: Exit.succeed(state),
  refresh: Exit.succeed(state),
});

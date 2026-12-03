import { type WorkspaceId, WorkspaceRegistrationError, WorkspaceRegistryError } from "@cogwork/contracts";
import * as Schema from "effect/Schema";

export const workspaceNotFound = (workspace: WorkspaceId) =>
  new WorkspaceRegistryError({
    reason: "not-found",
    workspace,
    message: `Workspace "${workspace}" not found`,
  });

export const workspaceManagementFailure = (workspace: WorkspaceId, operation: string, message: string) =>
  new WorkspaceRegistryError({ reason: "management-failed", workspace, operation, message });

export const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

export const registrationError = (cause: unknown) =>
  new WorkspaceRegistrationError({ message: messageOf(cause) });

const isWorkspaceRegistryError = Schema.is(WorkspaceRegistryError);

export const managementError = (workspace: WorkspaceId, operation: string) => (cause: unknown) =>
  isWorkspaceRegistryError(cause)
    ? cause
    : workspaceManagementFailure(workspace, operation, messageOf(cause));

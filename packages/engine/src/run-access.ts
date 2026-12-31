import type { RunPlanConnectionSystem, RunPlanSandbox } from "@cogwork/contracts";
import { defineSandboxPolicy, type SandboxPolicy } from "@tanstack/ai-sandbox";
import * as Effect from "effect/Effect";
import type * as Redacted from "effect/Redacted";

import { CredentialStore } from "./connections/credential-store";
import { githubConnectionAccount } from "./github/client-transport";
import { sourceControlTargetFor } from "./github/source-control-target";
import { HarnessError } from "./harness";
import type { WorkspaceIssueTrackerBinding } from "./projects/projector";
import { policyForProfile } from "./tools/policy";

export interface RunAccess {
  readonly policy: SandboxPolicy;
  readonly secrets: ReadonlyMap<string, Redacted.Redacted<string>>;
  readonly allowedDomains: ReadonlyArray<string>;
}

interface ConnectionGrant {
  readonly secrets: ReadonlyArray<readonly [string, Redacted.Redacted<string>]>;
  readonly allowedDomains: ReadonlyArray<string>;
}

// GitHub's published Actions host list names the last two for downloading job logs, the target of
// the redirect that `gh run view --log` follows.
const githubDomains = [
  "github.com",
  "api.github.com",
  "raw.githubusercontent.com",
  "objects.githubusercontent.com",
  "results-receiver.actions.githubusercontent.com",
  "*.blob.core.windows.net",
];

const sandboxPolicy = ({ policy, commands }: RunPlanSandbox) => {
  const preset = policyForProfile(policy);
  return defineSandboxPolicy({
    ...preset,
    commands: {
      allow: [...(preset.commands?.allow ?? []), ...commands.allow],
      deny: [...(preset.commands?.deny ?? []), ...commands.deny],
    },
  });
};

const workspaceName = (workspace: WorkspaceIssueTrackerBinding | null) =>
  workspace ? `Workspace ${workspace.config.id}` : "a Run with no Workspace";

const missingConnection = (system: RunPlanConnectionSystem, workspace: WorkspaceIssueTrackerBinding | null) =>
  new HarnessError({
    reason: "credential",
    retryable: false,
    message: `the Operation grants the ${system} Connection, but ${workspaceName(workspace)} has no ${system} Connection`,
  });

const githubGrant = Effect.fn("RunAccess.githubGrant")(function* (
  workspace: WorkspaceIssueTrackerBinding | null,
) {
  const target = workspace ? sourceControlTargetFor(workspace) : null;
  if (!target?.connectionId) return yield* missingConnection("github", workspace);
  const credentials = yield* CredentialStore;
  const credential = yield* credentials
    .bearerToken(githubConnectionAccount(target.connectionId, target.tokenEnv))
    .pipe(
      Effect.mapError(
        (error) =>
          new HarnessError({ reason: "credential", retryable: error.retryable, message: error.message }),
      ),
    );
  return {
    secrets: [["GH_TOKEN", credential.token]],
    allowedDomains: githubDomains,
  } satisfies ConnectionGrant;
});

const grants = {
  github: githubGrant,
} satisfies Record<
  RunPlanConnectionSystem,
  (
    workspace: WorkspaceIssueTrackerBinding | null,
  ) => Effect.Effect<ConnectionGrant, HarnessError, CredentialStore>
>;

export const resolveRunAccess = Effect.fn("RunAccess.resolve")(function* (
  sandbox: RunPlanSandbox,
  workspace: WorkspaceIssueTrackerBinding | null,
) {
  const granted = yield* Effect.forEach(sandbox.connections, (system) => grants[system](workspace), {
    concurrency: 1,
  });
  return {
    policy: sandboxPolicy(sandbox),
    secrets: new Map(granted.flatMap(({ secrets }) => secrets)),
    allowedDomains: granted.flatMap(({ allowedDomains }) => allowedDomains),
  } satisfies RunAccess;
});

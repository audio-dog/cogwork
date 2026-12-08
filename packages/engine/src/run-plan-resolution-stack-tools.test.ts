import type { RunPlan } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import { evaluateCommand } from "@tanstack/ai-sandbox";
import * as Effect from "effect/Effect";

import type { HarnessCapabilityProfile } from "./harness";
import {
  HarnessPreflight,
  pushOwnerOf,
  type RunPlanFacts,
  RunPlanRejection,
  RunPlanResolution,
  resolveRunPlan,
} from "./run-plan-resolution";
import {
  harnessName,
  issueFacts,
  passedHarness,
  publishingCatalog,
  publishingTransitions,
  resolvedPlan,
} from "./run-plan-resolution-fixtures";

const decide = (plan: RunPlan, command: string) =>
  evaluateCommand(command, { commands: { deny: [...plan.sandbox.commands.deny] }, default: "allow" });

describe("resolveRunPlan with the stack Tools", () => {
  const publishingFacts = Effect.fn("RunPlanResolutionTest.publishingFacts")(function* () {
    const facts = yield* issueFacts();
    return {
      ...facts,
      operation: { ...facts.operation, transitions: publishingTransitions },
      catalog: publishingCatalog(facts.catalog),
    } satisfies RunPlanFacts;
  });

  const capabilities = (commands: HarnessCapabilityProfile["policyFidelity"]["commands"]) =>
    ({
      authenticationModes: ["host"],
      session: { affinity: "portable", fork: false, humanAttach: false },
      structuredOutput: "native",
      policyFidelity: { commands, network: "exact" },
      fileEventFidelity: "absent",
      usageQuality: "none",
      readinessDiagnostics: false,
      journal: false,
      takeover: false,
    }) satisfies HarnessCapabilityProfile;

  it.effect.each([
    {
      name: "the stack Tools on a Harness that enforces commands",
      publishes: true,
      commands: "exact",
      owner: "agent",
    },
    {
      name: "the stack Tools on a Harness that ignores commands",
      publishes: true,
      commands: "none",
      owner: "engine",
    },
    { name: "no stack Tools", publishes: false, commands: "exact", owner: "engine" },
  ] as const)("gives the push to the $owner for $name", ({ publishes, commands, owner }) =>
    Effect.gen(function* () {
      const { operation, catalog } = publishes ? yield* publishingFacts() : yield* issueFacts();

      assert.strictEqual(pushOwnerOf(operation, catalog, capabilities(commands)), owner);
    }),
  );

  it.effect("denies an Engine-owned Run each push", () =>
    Effect.gen(function* () {
      const plan = resolvedPlan(yield* issueFacts());

      assert.strictEqual(decide(plan, "git push origin 42"), "deny");
    }),
  );

  it.effect("lets an agent-owned Run push its own branch with a lease, and nothing else", () =>
    Effect.gen(function* () {
      const plan = resolvedPlan({
        ...(yield* publishingFacts()),
        push: { owner: "agent", workspaceBaseBranch: "develop" },
      });
      const decisions = [
        ["git push origin 42", "allow"],
        ["pnpm test && git push -u origin HEAD", "allow"],
        ["git push --force-with-lease=42:4f2a9c1 origin 42", "allow"],
        ["git push origin 42-main-fix", "allow"],
        ["git push --force-with-lease origin 42", "deny"],
        ["git push origin main", "deny"],
        ["git push origin 'HEAD:main'", "deny"],
        ["git push origin HEAD:refs/heads/main --force-with-lease=main:4f2a9c1", "deny"],
        ["git push origin HEAD:develop; echo done", "deny"],
        ['git push origin "develop"', "deny"],
        ["git push --force origin 42", "deny"],
        ["git push -fu origin 42", "deny"],
        ["git push origin +42", "deny"],
        ["git push origin --delete 42", "deny"],
        ["git push origin -d 42", "deny"],
        ["git push --prune origin", "deny"],
        ["git push --mirror origin", "deny"],
        ["git push --all origin", "deny"],
        ["gh api -X PATCH repos/o/r/git/refs/heads/develop -F sha=abc", "deny"],
      ] as const;

      assert.deepStrictEqual(
        decisions.map(([command]) => decide(plan, command)),
        decisions.map(([, decision]) => decision),
      );
    }),
  );

  it.effect(
    "rejects the Run Plan when the Operation publishes its pull request on a Harness with no Tools",
    () =>
      Effect.gen(function* () {
        const publishing = {
          ...(yield* publishingFacts()),
          harness: HarnessPreflight.Passed({ ...passedHarness, projectedMembers: [] }),
        } satisfies RunPlanFacts;

        assert.deepStrictEqual(
          resolveRunPlan(publishing),
          RunPlanResolution.Rejected({
            reason: RunPlanRejection.ToolsUnprojected({ harness: harnessName, tool: "publish-pull-request" }),
          }),
        );
      }),
  );
});

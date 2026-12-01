import {
  HarnessName,
  HarnessReadiness,
  HarnessReadinessItem,
  HarnessSignIn,
  HarnessState,
  ParkReason,
  WorkflowPark,
  WorkflowRecord,
  WorkflowWorkspaceSelection,
  WorkItemRef,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { harnessAlerts } from "./harness-alerts";

const claude = HarnessName.make("claude");
const codex = HarnessName.make("codex");
const decodeWorkflow = Schema.decodeUnknownEffect(WorkflowRecord);
const decodePark = Schema.decodeUnknownEffect(WorkflowPark);

const operation = (id: string, harness: string | null) => ({
  id,
  name: id,
  instructionPackage: null,
  instruction: "",
  permissionProfile: "read-only",
  commands: { allow: [], deny: [] },
  connections: [],
  requires: [],
  model: { harness, model: null, options: [] },
  forEach: null,
  questions: [],
  transitions: [],
  hints: [],
});

const workflow = (enabled: boolean, harness: string | null) => {
  const document = {
    name: "Triage",
    workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
    triggers: [],
    operations: [operation("triage", harness)],
  };
  return decodeWorkflow({
    id: "triage",
    principal: "person",
    workingCopy: document,
    workingRevision: 1,
    publishedCopy: document,
    publishedRevision: 1,
    enabled,
    diagnostics: [],
    readiness: [],
  });
};

const readiness = (state: HarnessState, enabled = true) =>
  HarnessReadiness.make({
    checkedAtMillis: 1,
    harnesses: [HarnessReadinessItem.make({ harness: claude, enabled, version: "2.0.0", state })],
  });

const notSignedIn = HarnessState.cases.NotSignedIn.make({
  signIn: HarnessSignIn.make({ command: "claude auth login" }),
});

const WorkItemInput = Data.taggedEnum<typeof WorkItemRef.Encoded>();

const park = (reason: ParkReason, operation = "triage") =>
  decodePark({
    item: WorkItemInput.Issue({ workspace: "acme", id: "#1" }),
    workflow: "triage",
    publishedRevision: 1,
    operation,
    lineage: { root: "issue:acme:%231", parent: null, hop: 0 },
    parentRun: null,
    summary: "Parked",
    changedSinceParked: false,
    commands: ["hand-back"],
    reason,
    attempt: null,
    parkedAtMillis: 1,
    plan: null,
  });

describe("harnessAlerts", () => {
  it.effect("names the Harness and its sign-in command when an enabled Workflow uses it", () =>
    Effect.gen(function* () {
      const [alert] = harnessAlerts({
        workflows: [yield* workflow(true, "claude")],
        defaultHarness: null,
        readiness: readiness(notSignedIn),
        parks: [],
        dismissed: {},
      });
      assert.deepInclude(alert, {
        harness: claude,
        title: "Claude Code is not signed in",
        signIn: "claude auth login",
      });
    }),
  );

  it.effect("resolves an Operation without a Harness to the default Harness", () =>
    Effect.gen(function* () {
      const alerts = harnessAlerts({
        workflows: [yield* workflow(true, null)],
        defaultHarness: claude,
        readiness: readiness(notSignedIn),
        parks: [],
        dismissed: {},
      });
      assert.deepStrictEqual(
        alerts.map(({ harness }) => harness),
        [claude],
      );
    }),
  );

  it.effect.each([
    {
      case: "the Harness is Ready",
      enabled: true,
      harness: "claude",
      current: readiness(HarnessState.cases.Ready.make({})),
    },
    {
      case: "no enabled Workflow uses the Harness",
      enabled: false,
      harness: "claude",
      current: readiness(notSignedIn),
    },
    {
      case: "enabled Workflows use another Harness",
      enabled: true,
      harness: "codex",
      current: readiness(notSignedIn),
    },
    {
      case: "the Harness is disabled",
      enabled: true,
      harness: "claude",
      current: readiness(notSignedIn, false),
    },
  ])("shows nothing when $case", ({ enabled, harness, current }) =>
    Effect.gen(function* () {
      const workflows = [yield* workflow(enabled, harness)];
      assert.deepStrictEqual(
        harnessAlerts({ workflows, defaultHarness: codex, readiness: current, parks: [], dismissed: {} }),
        [],
      );
    }),
  );

  it.effect("hides a dismissed alert until the Harness state or its message changes", () =>
    Effect.gen(function* () {
      const workflows = [yield* workflow(true, "claude")];
      const alertsFor = (state: HarnessState, dismissed: Readonly<Record<string, string>>) =>
        harnessAlerts({
          workflows,
          defaultHarness: null,
          readiness: readiness(state),
          parks: [],
          dismissed,
        });
      const [shown] = alertsFor(notSignedIn, {});
      const dismissed = shown ? { [shown.harness]: shown.key } : {};
      const otherCommand = HarnessState.cases.NotSignedIn.make({
        signIn: HarnessSignIn.make({ command: "claude login" }),
      });
      const notInstalled = HarnessState.cases.NotInstalled.make({ diagnostic: "claude not on PATH" });
      assert.deepStrictEqual(alertsFor(notSignedIn, dismissed), []);
      assert.lengthOf(alertsFor(otherCommand, dismissed), 1);
      assert.lengthOf(alertsFor(notInstalled, dismissed), 1);
    }),
  );

  it.effect("counts the items its Operations parked as MissingOperation", () =>
    Effect.gen(function* () {
      const [alert] = harnessAlerts({
        workflows: [yield* workflow(true, "claude")],
        defaultHarness: null,
        readiness: readiness(notSignedIn),
        parks: [
          yield* park(ParkReason.cases.MissingOperation.make({})),
          yield* park(ParkReason.cases.HopCap.make({})),
          yield* park(ParkReason.cases.MissingOperation.make({}), "review"),
        ],
        dismissed: {},
      });
      assert.strictEqual(alert?.parked, 1);
    }),
  );
});

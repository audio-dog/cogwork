import {
  BranchName,
  HarnessName,
  RunId,
  RunPlan,
  RunPlanHarness,
  RunPlanMessage,
  RunPlanObservation,
  RunPlanOperatingInstructions,
  RunPlanPersistence,
  RunPlanProvenance,
  RunPlanSandbox,
  RunPlanWorkContext,
  RunPlanWorkContextFacts,
  RunPlanWorkContextProse,
  RunPlanWorkContextReference,
  type RunRecord,
  type Session,
  SessionId,
  WorkItemId,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as DaemonEventBus from "./daemon-event-bus";
import { layerMemory as memoryLedgerLayer, type RunLedgerService } from "./run-ledger";

export const layerMemory = memoryLedgerLayer.pipe(Layer.provide(DaemonEventBus.layer));

export const runId = (id: string) => RunId.make(id);
export const branchName = (name: string) => BranchName.make(name);
export const workspace = WorkspaceId.make("gh");
export const otherWorkspace = WorkspaceId.make("other");
export const workItem = WorkItemId.make("#7");
export const bareWorkItem = WorkItemId.make("7");
export const otherWorkItem = WorkItemId.make("#8");
export const session = SessionId.make("sess-abc");
export const laterSession = SessionId.make("sess-later");

export const recordLoggedTransitions = Effect.fn("test.recordLoggedTransitions")(function* (
  ledger: RunLedgerService,
  id: RunId,
) {
  yield* ledger.acceptRun(record(id, 1000), runPlan(id));
  yield* ledger.appendEvent(id, {
    seq: 0,
    type: "RUN_STARTED",
    name: null,
    data: "{}",
    atMillis: 1001,
  });
  yield* ledger.updateRun(id, {
    status: "succeeded",
    usage: null,
    endedAtMillis: 2000,
  });
});
export const harness = HarnessName.make("cursor");

export const runPlan = (id: string) => {
  const observation = RunPlanObservation.make({ generation: 3, observedAtMillis: 1000 });
  return RunPlan.make({
    id: runId(id),
    operation: "triage",
    harness: RunPlanHarness.make({ name: harness, model: null, options: {}, profile: "read-only" }),
    instructions: [],
    operatingInstructions: RunPlanOperatingInstructions.make({
      name: "triage-agent",
      path: "/operating-instructions/triage-agent",
      resources: [],
    }),
    tools: [],
    skills: [],
    mcp: [],
    subagents: [],
    hooks: [],
    middleware: [],
    structuredOutput: null,
    connections: [],
    messages: [RunPlanMessage.make({ role: "user", content: "Triage #7" })],
    workContext: RunPlanWorkContext.make({
      reference: RunPlanWorkContextReference.make({ workItem, url: "https://example.test/issues/7" }),
      prose: RunPlanWorkContextProse.make({ body: "", comments: [] }),
      resourceReferences: [],
      facts: RunPlanWorkContextFacts.make({
        assignees: [],
        openBlockers: 0,
        claim: null,
        priority: "medium",
      }),
      observation,
    }),
    sandbox: RunPlanSandbox.make({
      workspace: "/repo",
      policy: "read-only",
      commands: { allow: [], deny: [] },
      connections: [],
    }),
    persistence: RunPlanPersistence.make({ sessionKind: "opaque-handle" }),
    provenance: RunPlanProvenance.make({
      resolution: [],
      stamps: [],
      projectedNames: [],
      projection: [],
      observation,
    }),
  });
};

export const record = (id: string, startedAtMillis: number, over: Partial<RunRecord> = {}): RunRecord => ({
  id: runId(id),
  workspace,
  workItem,
  operation: "triage",
  harness,
  branch: null,
  session: null,
  usage: null,
  status: "running",
  startedAtMillis,
  endedAtMillis: null,
  ...over,
});

export const sessionRecord = (over: Partial<Session> = {}): Session => ({
  kind: "opaque-handle",
  id: session,
  workspace,
  harness,
  createdAtMillis: 0,
  handle: "cursor-abc",
  ...over,
});

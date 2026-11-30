import { HarnessName, RunId, type RunRecord, SessionId, WorkItemId, WorkspaceId } from "@cogwork/contracts";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import * as DaemonEventBus from "./daemon-event-bus";
import { layerMemory as memoryLedgerLayer } from "./run-ledger";

export const layerMemory = memoryLedgerLayer.pipe(Layer.provide(DaemonEventBus.layer));

export const runId = Schema.decodeSync(RunId);
export const workspace = Schema.decodeSync(WorkspaceId)("gh");
export const workItem = Schema.decodeSync(WorkItemId)("#7");
export const otherWorkItem = Schema.decodeSync(WorkItemId)("#8");
export const session = Schema.decodeSync(SessionId)("sess-abc");
export const harness = Schema.decodeSync(HarnessName)("cursor");

export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
export type Expect<T extends true> = T;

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

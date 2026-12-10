import { DatabaseSync } from "node:sqlite";

import {
  BranchName,
  HarnessName,
  RunId,
  RunPlan,
  type RunRecord,
  type Session,
  SessionId,
  WorkflowId,
  WorkItemId,
  WorkspaceId,
} from "@cogwork/contracts";
import { bootControlStoreLayer } from "@cogwork/engine";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as MutableRef from "effect/MutableRef";
import * as Schema from "effect/Schema";

import { layer as ledgerLayer } from "./ledger";

export class TestStorePath extends Context.Service<TestStorePath, string>()(
  "@cogwork/cli/ledger-fixtures/TestStorePath",
) {}

interface LedgerLogProbeService {
  readonly capture: (log: Logger.Options<unknown>) => void;
  readonly entries: Effect.Effect<ReadonlyArray<unknown>>;
}

const ledgerLogProbeOf = (entries: MutableRef.MutableRef<ReadonlyArray<unknown>>): LedgerLogProbeService => ({
  capture: ({ message }) => MutableRef.update(entries, (current) => [...current, message]),
  entries: Effect.sync(() => entries.current),
});

export class LedgerLogProbe extends Context.Service<LedgerLogProbe, LedgerLogProbeService>()(
  "@cogwork/cli/ledger-fixtures/LedgerLogProbe",
) {
  static readonly layer = Layer.sync(LedgerLogProbe, () =>
    ledgerLogProbeOf(MutableRef.make<ReadonlyArray<unknown>>([])),
  );
  static readonly captureLayer = Logger.layer([
    Effect.map(LedgerLogProbe, (probe) => Logger.make<unknown, void>(probe.capture)),
  ]).pipe(Layer.provideMerge(LedgerLogProbe.layer));
}

export const bootedLedgerLayer = (storePath: string) =>
  ledgerLayer.pipe(
    Layer.provideMerge(
      bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups`, busyTimeout: "25 millis" }),
    ),
  );

const runRow = (run: RunRecord) =>
  [
    run.id,
    run.workspace,
    run.workItem,
    run.operation,
    run.harness,
    run.branch,
    run.session,
    run.usage?.inputTokens ?? null,
    run.usage?.outputTokens ?? null,
    run.usage?.totalTokens ?? null,
    run.status,
    run.startedAtMillis,
    run.endedAtMillis,
  ] as const;

const openTestStore = (storePath: string) => Effect.sync(() => new DatabaseSync(storePath));

const closeTestStore = (sqlite: DatabaseSync) =>
  Effect.sync(() => {
    sqlite.close();
  });

export const withTestStore = <A>(storePath: string, use: (sqlite: DatabaseSync) => Effect.Effect<A>) =>
  Effect.acquireUseRelease(openTestStore(storePath), use, closeTestStore);

export const insertRunsBulk = (storePath: string, records: ReadonlyArray<RunRecord>) =>
  withTestStore(storePath, (sqlite) =>
    Effect.sync(() => {
      sqlite.exec("BEGIN");
      const insert = sqlite.prepare(`
          INSERT INTO runs (
            id, workspace, work_item, operation, harness, branch, session,
            input_tokens, output_tokens, total_tokens, status, started_at, ended_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
      for (const run of records) {
        insert.run(...runRow(run));
      }
      sqlite.exec("COMMIT");
    }),
  );

export const runId = (id: string) => RunId.make(id);
export const branchName = (name: string) => BranchName.make(name);
export const workspace = WorkspaceId.make("gh");
export const otherWorkspace = WorkspaceId.make("other");
export const workItem = WorkItemId.make("#7");
export const crashItem = WorkItemId.make("#101");
export const resolveItem = WorkItemId.make("#202");
export const bareResolveItem = WorkItemId.make("202");
export const resolveOther = WorkItemId.make("#303");
export const missingResolveItem = WorkItemId.make("#404");
export const triageWorkflow = WorkflowId.make("triage-workflow");
export const session = SessionId.make("sess-abc");
export const replacementSession = SessionId.make("sess-replaced");
export const midSession = SessionId.make("sess-mid");
export const foldSession = SessionId.make("sess-fold");
export const ownedSession = SessionId.make("sess-owned");
export const harness = HarnessName.make("cursor");

export const runPlan = (id: string, message = "Triage #7") =>
  Schema.decodeEffect(RunPlan)({
    id: runId(id),
    operation: "triage",
    harness: { name: harness, model: null, options: {}, profile: "read-only" },
    instructions: [],
    operatingInstructions: {
      name: "triage-agent",
      path: "/operating-instructions/triage-agent",
      resources: [],
    },
    tools: [],
    skills: [],
    mcp: [],
    subagents: [],
    hooks: [],
    middleware: [],
    structuredOutput: null,
    connections: [],
    messages: [{ role: "user", content: message }],
    workContext: {
      reference: { workItem, url: "https://example.test/issues/7" },
      prose: { body: "", comments: [] },
      resourceReferences: [],
      facts: {
        assignees: [],
        openBlockers: 0,
        claim: null,
        priority: "medium",
      },
      observation: { generation: 3, observedAtMillis: 1000 },
    },
    sandbox: { workspace: "/repo", policy: "read-only", commands: { allow: [], deny: [] }, connections: [] },
    persistence: { sessionKind: "opaque-handle" },
    provenance: {
      resolution: [],
      stamps: [],
      projectedNames: [],
      projection: [],
      observation: { generation: 3, observedAtMillis: 1000 },
    },
  });

export const record = (
  id: string,
  startedAtMillis: number,
  overrides: Partial<RunRecord> = {},
): RunRecord => ({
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
  ...overrides,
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

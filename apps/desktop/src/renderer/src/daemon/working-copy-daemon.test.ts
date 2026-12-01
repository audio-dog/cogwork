import {
  DaemonRpcs,
  PrincipalId,
  WorkflowDocument,
  WorkflowEdit,
  WorkflowId,
  WorkflowPublishRefused,
  WorkflowRecord,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as Ref from "effect/Ref";
import * as RpcClient from "effect/rpc/RpcClient";
import type { FromServerEncoded, RequestEncoded } from "effect/rpc/RpcMessage";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Schema from "effect/Schema";

import { DaemonAtomRpc } from "./atoms";
import { layer as productionLayer, WorkingCopyDaemon } from "./working-copy-daemon";

const workflowId = WorkflowId.make("workflow-1");
const rename = WorkflowEdit.cases.Rename.make({ name: "Triage" });
const FromServerEncoded = Data.taggedEnum<FromServerEncoded>();

const reply: WorkflowRecord = {
  id: workflowId,
  principal: PrincipalId.make("person"),
  workingCopy: WorkflowDocument.make({
    name: "Triage",
    workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
    triggers: [],
    operations: [],
  }),
  workingRevision: 2,
  publishedCopy: null,
  publishedRevision: null,
  enabled: false,
  diagnostics: [],
  readiness: [],
};

class SentRequests extends Context.Service<SentRequests, Ref.Ref<ReadonlyArray<RequestEncoded>>>()(
  "@cogwork/desktop/renderer/src/daemon/working-copy-daemon.test/SentRequests",
) {}

const memoryProtocol = Layer.effect(RpcClient.Protocol)(
  Effect.gen(function* () {
    const sent = yield* SentRequests;
    const { codecFor } = yield* RpcSerialization.RpcSerialization;
    const success = {
      _tag: "Success" as const,
      value: yield* Schema.encodeEffect(Schema.toCodecJson(WorkflowRecord))(reply),
    };
    const staleRefusal = yield* Schema.encodeEffect(Schema.toCodecJson(WorkflowPublishRefused))(
      new WorkflowPublishRefused({
        reason: "stale-revision",
        expectedRevision: 2,
        actualRevision: 3,
        diagnostics: [],
      }),
    );
    const failure = { _tag: "Failure" as const, cause: [{ _tag: "Fail" as const, error: staleRefusal }] };
    return yield* RpcClient.Protocol.make((write) =>
      Effect.succeed({
        send: (clientId, request) =>
          Predicate.isTagged(request, "Request")
            ? Ref.update(sent, (requests) => [...requests, request]).pipe(
                Effect.andThen(
                  write(
                    clientId,
                    FromServerEncoded.Exit({
                      requestId: request.id,
                      exit: request.tag === "PublishWorkflow" ? failure : success,
                    }),
                  ),
                ),
              )
            : Effect.void,
        supportsAck: false,
        supportsTransferables: false,
        codecFor,
      }),
    );
  }),
);

const contractLayer = productionLayer.pipe(
  Layer.provide(Layer.effect(DaemonAtomRpc)(RpcClient.make(DaemonRpcs, { flatten: true }))),
  Layer.provide(memoryProtocol),
  Layer.provide(AtomRegistry.layer),
  Layer.provide(RpcSerialization.layerJson),
  Layer.provideMerge(Layer.effect(SentRequests)(Ref.make<ReadonlyArray<RequestEncoded>>([]))),
);

describe("WorkingCopyDaemon over the daemon RPC contract", () => {
  it.effect("sends the encoded batch and answers with the decoded record", () =>
    Effect.gen(function* () {
      const daemon = yield* WorkingCopyDaemon;

      const record = yield* daemon.edit(workflowId, [rename]);

      assert.deepStrictEqual(record, reply);
      assert.deepStrictEqual(
        (yield* Ref.get(yield* SentRequests)).map(({ tag, payload }) => ({ tag, payload })),
        [{ tag: "EditWorkflow", payload: { id: workflowId, edits: [rename] } }],
      );
    }).pipe(Effect.provide(contractLayer)),
  );

  it.effect("dies before it sends a batch the contract cannot encode, as the in-memory daemon does", () =>
    Effect.gen(function* () {
      const daemon = yield* WorkingCopyDaemon;

      const exit = yield* Effect.exit(
        daemon.edit(workflowId, [
          WorkflowEdit.cases.Rename.make({ name: "Triage " }, { disableChecks: true }),
        ]),
      );

      assert.isTrue(Exit.hasDies(exit));
      assert.deepStrictEqual(yield* Ref.get(yield* SentRequests), []);
    }).pipe(Effect.provide(contractLayer)),
  );

  it.effect("names a stale-revision publish refusal from the daemon", () =>
    Effect.gen(function* () {
      const daemon = yield* WorkingCopyDaemon;

      const refusal = yield* Effect.flip(daemon.publish(workflowId, 2));

      assert.strictEqual(refusal.reason, "stale-revision");
    }).pipe(Effect.provide(contractLayer)),
  );
});

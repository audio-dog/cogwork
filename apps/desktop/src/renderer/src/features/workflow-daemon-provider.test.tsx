// @vitest-environment happy-dom

import {
  DaemonRpcs,
  PrincipalId,
  WorkflowDocument,
  WorkflowId,
  WorkflowList,
  WorkflowRecord,
  WorkflowSwitchResult,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";
import { RegistryContext } from "@effect/atom-react";
import { assert, beforeEach, describe, it } from "@effect/vitest";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as RpcClient from "effect/rpc/RpcClient";
import type { ExitEncoded, FromServerEncoded } from "effect/rpc/RpcMessage";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Schema from "effect/Schema";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { vi } from "vitest";

import type { CogworkBridge, DesktopNotificationStatus } from "../../../shared/ipc";
import { Configuration } from "../components/configuration-provider";
import { DaemonAtomRpc } from "../daemon/atoms";
import { ActivitySessionContext, initialActivitySession } from "./activity-session";
import { DaemonWorkflowProvider, useWorkflowSession } from "./workflow-session";
import { buttonNamed } from "./workflow-session-fixtures";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const NotificationStatus = Data.taggedEnum<DesktopNotificationStatus>();
const FromServerEncoded = Data.taggedEnum<FromServerEncoded>();
const ExitEncoded = Data.taggedEnum<ExitEncoded<unknown, unknown>>();

const enableNotifications = vi.fn<CogworkBridge["notifications"]["enable"]>(() =>
  Promise.resolve(NotificationStatus.ready()),
);

const workflowDocument = WorkflowDocument.make({
  name: "Created Workflow",
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  triggers: [],
  operations: [],
});

const record: WorkflowRecord = {
  id: WorkflowId.make("created-workflow"),
  principal: PrincipalId.make("person"),
  workingCopy: workflowDocument,
  workingRevision: 1,
  publishedCopy: null,
  publishedRevision: null,
  enabled: false,
  diagnostics: [],
  readiness: [],
};

const memoryDaemonProtocol = Layer.effect(RpcClient.Protocol)(
  Effect.gen(function* () {
    const { codecFor } = yield* RpcSerialization.RpcSerialization;
    const replies = yield* Effect.all(
      {
        ListWorkflows: Schema.encodeEffect(Schema.toCodecJson(WorkflowList))({
          workflows: [],
          unreadable: [],
        }),
        CreateWorkflow: Schema.encodeEffect(Schema.toCodecJson(WorkflowRecord))(record),
        SwitchWorkflow: Schema.encodeEffect(Schema.toCodecJson(WorkflowSwitchResult))({
          workflow: { ...record, enabled: true },
          matchingItems: 0,
        }),
      },
      { concurrency: 1 },
    ).pipe(
      Effect.map((encoded) => new Map(Object.entries(encoded))),
      Effect.orDie,
    );
    return yield* RpcClient.Protocol.make((write) =>
      Effect.succeed({
        send: (clientId, request) => {
          if (!Predicate.isTagged(request, "Request")) return Effect.void;
          const reply = replies.get(request.tag);
          if (reply === undefined) return Effect.void;
          return write(
            clientId,
            FromServerEncoded.Exit({ requestId: request.id, exit: ExitEncoded.Success({ value: reply }) }),
          );
        },
        supportsAck: false,
        supportsTransferables: false,
        codecFor,
      }),
    );
  }),
);

const memoryDaemon = Layer.effect(DaemonAtomRpc)(RpcClient.make(DaemonRpcs, { flatten: true })).pipe(
  Layer.provide(memoryDaemonProtocol),
  Layer.provide(RpcSerialization.layerJson),
);

const notificationBridge = {
  enable: enableNotifications,
  getStatus: () => Promise.resolve(NotificationStatus.ready()),
  onStatus: () => () => undefined,
  onNavigation: () => () => undefined,
  takeNavigation: () => Promise.resolve(null),
} satisfies Partial<CogworkBridge["notifications"]>;

function SessionProbe() {
  const { state, actions } = useWorkflowSession();
  return (
    <>
      <button type="button" onClick={() => actions.create(workflowDocument)}>
        Create
      </button>
      <button type="button" onClick={() => actions.switchEnabled(record.id, true)}>
        Turn on
      </button>
      <output>{state.workflows.map(({ workingCopy }) => workingCopy.name).join(",")}</output>
    </>
  );
}

const actThenSettle = (work: () => void) =>
  Effect.promise(() =>
    act(() => {
      work();
      return Promise.resolve();
    }),
  );

const renderSession = () =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      yield* actThenSettle(() =>
        root.render(
          <RegistryContext
            value={AtomRegistry.make({ initialValues: [[DaemonAtomRpc.runtime.layer, memoryDaemon]] })}
          >
            <RouterContextProvider
              router={createRouter({
                routeTree: createRootRoute(),
                history: createMemoryHistory({ initialEntries: ["/"] }),
              })}
            >
              <ActivitySessionContext value={{ ...initialActivitySession, seed: false }}>
                <Configuration.Provider
                  picture={{ workspaces: [], plugins: [], catalogPlugins: [], contributions: [] }}
                >
                  <DaemonWorkflowProvider>
                    <SessionProbe />
                  </DaemonWorkflowProvider>
                </Configuration.Provider>
              </ActivitySessionContext>
            </RouterContextProvider>
          </RegistryContext>,
        ),
      );
      return { container, root };
    }),
    ({ root }) => actThenSettle(() => root.unmount()),
  );

describe("DaemonWorkflowProvider", () => {
  beforeEach(() => {
    Reflect.set(window, "cogwork", { notifications: notificationBridge });
    enableNotifications.mockClear();
  });

  it.effect("shows a created Workflow before its change event arrives", () =>
    Effect.gen(function* () {
      const { container } = yield* renderSession();

      yield* actThenSettle(() => buttonNamed(container, "Create")?.click());

      assert.strictEqual(container.querySelector("output")?.textContent, "Created Workflow");
    }),
  );

  it.effect("enables OS notifications when a Workflow is switched on", () =>
    Effect.gen(function* () {
      const { container } = yield* renderSession();

      yield* actThenSettle(() => buttonNamed(container, "Turn on")?.click());

      assert.strictEqual(enableNotifications.mock.calls.length, 1);
    }),
  );
});

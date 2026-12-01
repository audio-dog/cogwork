// @vitest-environment happy-dom

import {
  PrincipalId,
  WorkflowDocument,
  WorkflowId,
  type WorkflowRecord,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";
import { assert, beforeEach, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { vi } from "vitest";

import type { CogworkBridge, DesktopNotificationStatus } from "../../../shared/ipc";
import { Configuration } from "../components/configuration-provider";
import {
  createWorkflowAtom,
  harnessCatalogsAtom,
  switchWorkflowAtom,
  workflowCatalogAtom,
  workflowsAtom,
  workflowTemplatesAtom,
} from "../daemon/atoms";
import { ActivitySessionContext, initialActivitySession } from "./activity-session";
import { DaemonWorkflowProvider, useWorkflowSession } from "./workflow-session";
import { buttonNamed } from "./workflow-session-fixtures";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const NotificationStatus = Data.taggedEnum<DesktopNotificationStatus>();

const enableNotifications = vi.fn<CogworkBridge["notifications"]["enable"]>(() =>
  Promise.resolve(NotificationStatus.ready()),
);

vi.mock("./desktop-notifications", () => ({ DesktopNotificationCoordinator: () => null }));

const atomActions: Map<unknown, (value: unknown) => Promise<unknown>> = vi.hoisted(() => new Map());
const atomValues: Map<unknown, unknown> = vi.hoisted(() => new Map());

vi.mock("@effect/atom-react", (importOriginal) =>
  importOriginal<typeof import("@effect/atom-react")>().then((actual) => ({
    ...actual,
    useAtomRefresh: () => () => undefined,
    useAtomSet: (atom: unknown) => atomActions.get(atom),
    useAtomValue: (atom: unknown) => atomValues.get(atom),
  })),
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
          <ActivitySessionContext value={{ ...initialActivitySession, seed: false }}>
            <Configuration.Provider
              picture={{ workspaces: [], plugins: [], catalogPlugins: [], contributions: [] }}
            >
              <DaemonWorkflowProvider>
                <SessionProbe />
              </DaemonWorkflowProvider>
            </Configuration.Provider>
          </ActivitySessionContext>,
        ),
      );
      return { container, root };
    }),
    ({ root }) => actThenSettle(() => root.unmount()),
  );

describe("DaemonWorkflowProvider", () => {
  beforeEach(() => {
    atomActions.clear();
    atomValues.clear();
    atomActions.set(createWorkflowAtom, () => Promise.resolve(record));
    atomActions.set(switchWorkflowAtom, () => Promise.resolve({ workflow: { ...record, enabled: true } }));
    Reflect.set(window, "cogwork", { notifications: { enable: enableNotifications } });
    enableNotifications.mockClear();
    atomValues.set(workflowsAtom, AsyncResult.success({ workflows: [], unreadable: [] }));
    atomValues.set(workflowCatalogAtom, AsyncResult.initial());
    atomValues.set(harnessCatalogsAtom, AsyncResult.initial());
    atomValues.set(workflowTemplatesAtom, AsyncResult.initial());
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

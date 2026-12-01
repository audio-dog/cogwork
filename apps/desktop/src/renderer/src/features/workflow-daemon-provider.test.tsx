// @vitest-environment happy-dom

import { PrincipalId, WorkflowDocument, WorkflowId, type WorkflowRecord } from "@cogwork/contracts";
import { assert, beforeEach, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { vi } from "vitest";

import type { CogworkBridge } from "../../../shared/ipc";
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

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const enableNotifications = vi.hoisted(() =>
  vi.fn<CogworkBridge["notifications"]["enable"]>(() => Promise.resolve({ _tag: "ready" })),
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
  workspaces: { _tag: "Every" },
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

const buttonNamed = (container: HTMLElement, name: string) => {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    ({ textContent }) => textContent === name,
  );
  if (!button) throw new Error(`${name} button did not render`);
  return button;
};

const renderSession = () =>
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
  });

describe("DaemonWorkflowProvider", () => {
  beforeEach(() => {
    atomActions.clear();
    atomValues.clear();
    atomActions.set(createWorkflowAtom, () => Promise.resolve(record));
    atomActions.set(switchWorkflowAtom, () => Promise.resolve({ workflow: { ...record, enabled: true } }));
    Reflect.set(window, "cogwork", { notifications: { enable: enableNotifications } });
    enableNotifications.mockClear();
    atomValues.set(workflowsAtom, {
      _tag: "Success",
      waiting: false,
      value: { workflows: [], unreadable: [] },
    });
    atomValues.set(workflowCatalogAtom, { _tag: "Initial", waiting: false });
    atomValues.set(harnessCatalogsAtom, { _tag: "Initial", waiting: false });
    atomValues.set(workflowTemplatesAtom, { _tag: "Initial", waiting: false });
  });

  it.effect("shows a created Workflow before its change event arrives", () =>
    Effect.gen(function* () {
      const { container, root } = yield* renderSession();

      yield* actThenSettle(() => buttonNamed(container, "Create").click());

      assert.strictEqual(container.querySelector("output")?.textContent, "Created Workflow");
      yield* actThenSettle(() => root.unmount());
    }),
  );

  it.effect("enables OS notifications when a Workflow is switched on", () =>
    Effect.gen(function* () {
      const { container, root } = yield* renderSession();

      yield* actThenSettle(() => buttonNamed(container, "Turn on").click());

      assert.strictEqual(enableNotifications.mock.calls.length, 1);
      yield* actThenSettle(() => root.unmount());
    }),
  );
});

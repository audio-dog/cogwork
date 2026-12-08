// @vitest-environment happy-dom

import {
  applyDaemonEvent,
  DaemonEvent,
  initialBoard,
  IssueTrackerType,
  WorkspaceId,
  WorkspaceState,
} from "@cogwork/contracts";
import { RegistryContext } from "@effect/atom-react";
import { afterEach, assert, beforeEach, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { createRoot } from "react-dom/client";

import { workflowAttentionAtom } from "../daemon/atoms";
import { initialActivitySession } from "../features/activity-session";
import { ActivitySessionContext } from "../features/activity-session-context";
import { rightPanelAtom, useRightPanelStore } from "../store/right-panel";
import { settle } from "../testing/settle";
import { ItemTab } from "./item-tab";
import { OpenItemField } from "./open-item-field";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const cogwork = WorkspaceId.make("01a1a28e-b763-7ccb-9208-2b284d962dae");
const web = WorkspaceId.make("01a1ebe3-5c4d-7a8b-9c0d-1e2f3a4b5c6d");
const github = IssueTrackerType.make("github");

const registered = (id: WorkspaceId, displayName: string) =>
  DaemonEvent.cases.WorkspaceChanged.make({
    emittedAtMillis: 0,
    workspace: WorkspaceState.cases.Registered.make({
      id,
      displayName,
      checkoutPath: `/repos/${displayName}`,
      issueTracker: github,
      record: {
        displayName,
        checkoutPath: `/repos/${displayName}`,
        issueTracker: { type: github, connectionId: "unbound" },
        linearHistory: false,
      },
      contributions: [],
    }),
  });

function ActiveItemTab() {
  const surface = useRightPanelStore((state) => state.surfaces.find(({ id }) => id === state.active));
  return surface?.kind === "item" ? <ItemTab selection={surface} /> : null;
}

const mount = () =>
  Effect.gen(function* () {
    const board = [registered(cogwork, "cogwork"), registered(web, "web")].reduce(
      applyDaemonEvent,
      initialBoard,
    );
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    // Without an idle TTL the registry drops the unread attention value before the Item tab mounts.
    const registry = AtomRegistry.make({
      defaultIdleTTL: 60_000,
      initialValues: [[workflowAttentionAtom, AsyncResult.success({ parks: [], skipped: [] })]],
    });
    yield* settle(() =>
      root.render(
        <RegistryContext value={registry}>
          <ActivitySessionContext value={{ ...initialActivitySession, connection: "live", board }}>
            <OpenItemField />
            <ActiveItemTab />
          </ActivitySessionContext>
        </RegistryContext>,
      ),
    );
    return { container, root, panel: () => registry.get(rightPanelAtom) };
  });

const submitReference = (container: HTMLElement, reference: string) =>
  Effect.gen(function* () {
    const input = container.querySelector<HTMLInputElement>("#open-item-reference");
    assert.isNotNull(input, "Open item input did not render");
    yield* settle(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, reference);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    yield* settle(() => input.form?.requestSubmit());
  });

beforeEach(() => localStorage.clear());

afterEach(() => document.body.replaceChildren());

it.effect("opens the Item tab for an item with no record, by its label and as not admitted", () =>
  Effect.gen(function* () {
    const { container, root, panel } = yield* mount();

    yield* submitReference(container, "https://github.com/acme/cogwork/issues/1048");

    assert.strictEqual(panel().active, `item:${cogwork}:issue:${cogwork}:%231048`);
    assert.include(container.textContent, "#1048");
    assert.include(container.textContent, "Not admitted");
    assert.notInclude(container.textContent, "Item is gone");
    yield* settle(() => root.unmount());
  }),
);

it.effect("opens the item in the Workspace the person selects", () =>
  Effect.gen(function* () {
    const { container, root, panel } = yield* mount();

    const trigger = container.querySelector<HTMLElement>('[aria-label="Workspace"]');
    yield* settle(() => trigger?.click());
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
      ({ textContent }) => textContent === "web",
    );
    yield* settle(() => option?.click());
    yield* submitReference(container, "AUD-1");

    assert.strictEqual(panel().active, `item:${web}:issue:${web}:AUD-1`);
    yield* settle(() => root.unmount());
  }),
);

it.effect("shows an error and opens no tab for text that is not a work item reference", () =>
  Effect.gen(function* () {
    const { container, root, panel } = yield* mount();

    yield* submitReference(container, "1048");

    assert.deepStrictEqual(panel().surfaces, []);
    assert.include(
      container.querySelector('[role="alert"]')?.textContent ?? "",
      '"1048" is not a work item reference',
    );
    yield* settle(() => root.unmount());
  }),
);

// @vitest-environment happy-dom

import { applyDaemonEvent, DaemonEvent, initialBoard } from "@cogwork/contracts";
import { RegistryContext } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as Schema from "effect/Schema";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";

import { workflowAttentionAtom } from "../daemon/atoms";
import { ActivitySessionContext, initialActivitySession } from "../features/activity-session";
import { rightPanelAtom, useRightPanelStore } from "../store/right-panel";
import { ItemTab } from "./item-tab";
import { OpenItemField } from "./open-item-field";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const cogwork = "01a1a28e-b763-7ccb-9208-2b284d962dae";
const web = "01a1ebe3-5c4d-7a8b-9c0d-1e2f3a4b5c6d";

const registered = (id: string, displayName: string) =>
  Schema.decodeUnknownSync(DaemonEvent)({
    _tag: "WorkspaceChanged",
    emittedAtMillis: 0,
    workspace: {
      _tag: "Registered",
      id,
      displayName,
      checkoutPath: `/repos/${displayName}`,
      issueTracker: "github",
      record: {
        displayName,
        checkoutPath: `/repos/${displayName}`,
        issueTracker: { type: "github" },
        linearHistory: false,
      },
      contributions: [],
    },
  });

const board = [registered(cogwork, "cogwork"), registered(web, "web")].reduce(applyDaemonEvent, initialBoard);

function ActiveItemTab() {
  const surface = useRightPanelStore((state) => state.surfaces.find(({ id }) => id === state.active));
  if (surface?.kind !== "item") return null;
  return <ItemTab selection={surface} />;
}

const mount = async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  // Without an idle TTL the registry drops the unread attention value before the Item tab mounts.
  const registry = AtomRegistry.make({
    defaultIdleTTL: 60_000,
    initialValues: [[workflowAttentionAtom, AsyncResult.success({ parks: [], skipped: [] })]],
  });
  await act(async () =>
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
};

const submitReference = async (container: HTMLElement, reference: string) => {
  const input = container.querySelector<HTMLInputElement>("#open-item-reference");
  if (!input) throw new Error("Open item input did not render");
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, reference);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => input.form?.requestSubmit());
};

beforeEach(() => localStorage.clear());

afterEach(() => document.body.replaceChildren());

it("opens the Item tab for an item with no record, by its label and as not admitted", async () => {
  const { container, root, panel } = await mount();

  await submitReference(container, "https://github.com/acme/cogwork/issues/1048");

  expect(panel().active).toBe(`item:${cogwork}:issue:${cogwork}:%231048`);
  expect(container.textContent).toContain("#1048");
  expect(container.textContent).toContain("Not admitted");
  expect(container.textContent).not.toContain("Item is gone");
  await act(async () => root.unmount());
});

it("opens the item in the Workspace the person selects", async () => {
  const { container, root, panel } = await mount();

  const trigger = container.querySelector<HTMLElement>('[aria-label="Workspace"]');
  await act(async () => trigger?.click());
  const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
    ({ textContent }) => textContent === "web",
  );
  await act(async () => option?.click());
  await submitReference(container, "AUD-1");

  expect(panel().active).toBe(`item:${web}:issue:${web}:AUD-1`);
  await act(async () => root.unmount());
});

it("shows an error and opens no tab for text that is not a work item reference", async () => {
  const { container, root, panel } = await mount();

  await submitReference(container, "1048");

  expect(panel().surfaces).toEqual([]);
  expect(container.querySelector('[role="alert"]')?.textContent ?? "").toContain(
    '"1048" is not a work item reference',
  );
  await act(async () => root.unmount());
});

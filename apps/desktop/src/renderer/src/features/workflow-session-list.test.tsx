// @vitest-environment happy-dom

import { WorkflowId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, vi } from "vitest";

import { WorkflowEditor } from "../components/workflow-editor";
import { WorkflowsList } from "../components/workflows-list";
import { navigate } from "../testing/router-links";
import { openTestWorkingCopies } from "../testing/working-copies";
import { importReviewMark } from "./workflow-import-review";
import { type WorkflowClient, WorkflowProvider, workflowProviderValue } from "./workflow-session";
import {
  buttonNamed,
  catalog,
  disposers,
  eventually,
  everyRecord,
  everyDocument,
  mountEditor,
  record,
  sessionClient,
  sessionState,
  unmountEditors,
  unused,
  workflowDocument,
} from "./workflow-session-fixtures";
import { exportWorkflow, importWorkflow } from "./workflow-transfer";
import { WorkingCopiesProvider } from "./working-copy-provider";
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

vi.mock("@tanstack/react-router", (importOriginal) =>
  Promise.all([
    import("../testing/router-links"),
    importOriginal<typeof import("@tanstack/react-router")>(),
  ]).then(([{ withRouterLinks }, original]) => withRouterLinks(original)),
);

afterEach(unmountEditors);

const settle = (interaction: () => unknown) =>
  Effect.promise(() => act(() => Promise.resolve(interaction())));

const until = (assertion: () => void | Promise<void>) => Effect.promise(() => eventually(assertion));

const render = (tree: ReactNode) =>
  Effect.sync(() => {
    const container = document.createElement("div");
    document.body.append(container);
    return { container, root: createRoot(container) };
  }).pipe(Effect.tap(({ root }) => settle(() => root.render(tree))));

describe("WorkflowEditor", () => {
  it.effect("keeps the list on/off control disabled until the Workflow is published", () =>
    Effect.gen(function* () {
      const switchEnabled = vi.fn<WorkflowClient["switchEnabled"]>(() => Promise.resolve(record));
      const copies = yield* Effect.promise(() => openTestWorkingCopies([record]));
      disposers.push(copies.dispose);
      const { container, root } = yield* render(
        <WorkflowProvider
          value={workflowProviderValue(sessionState([record]), { ...sessionClient, switchEnabled })}
        >
          <WorkingCopiesProvider client={copies.client}>
            <WorkflowEditor workflow={record} />
          </WorkingCopiesProvider>
          <WorkflowsList />
        </WorkflowProvider>,
      );
      navigate.mockClear();

      const card = [...container.querySelectorAll<HTMLElement>("[data-slot=card]")].find((element) =>
        element.textContent?.includes("Local name"),
      );
      if (!card) throw new Error("Workflow card did not render");
      const toggle = [...card.querySelectorAll("button")].find((button) => button.textContent === "Off");
      const exportWorkflow = card.querySelector<HTMLButtonElement>('button[aria-label="Export Local name"]');
      const opener = card.querySelector<HTMLAnchorElement>("a");
      if (!toggle) throw new Error("On/Off control did not render");
      if (!exportWorkflow) throw new Error("Export control did not render");
      if (!opener) throw new Error("Workflow card did not open");

      assert.isNull(card.querySelector('[role="switch"]'));
      assert.isNull(opener.querySelector("button"));
      assert.isNull(toggle.closest("a"));
      assert.isNull(exportWorkflow.closest("a"));
      assert.isTrue(toggle.disabled);
      yield* settle(() => {
        toggle.click();
        exportWorkflow.click();
      });
      assert.strictEqual(switchEnabled.mock.calls.length, 0);
      assert.strictEqual(navigate.mock.calls.length, 0);

      yield* settle(() => opener.dispatchEvent(new MouseEvent("click", { bubbles: true })));
      assert.deepInclude(navigate.mock.calls, [
        { to: "/workflows/$workflowId", params: { workflowId: record.id } },
      ]);
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("shows an import failure on the list and does not create a workflow", () =>
    Effect.gen(function* () {
      const create = vi.fn<WorkflowClient["create"]>(unused);
      const { container, root } = yield* render(
        <WorkflowProvider value={workflowProviderValue(sessionState([record]), { ...sessionClient, create })}>
          <WorkflowsList />
        </WorkflowProvider>,
      );
      const input = container.querySelector<HTMLInputElement>('input[type="file"]');
      if (!input) throw new Error("Import input did not render");
      const transfer = new DataTransfer();
      transfer.items.add(new File(["{"], "broken.json", { type: "application/json" }));
      input.files = transfer.files;

      yield* Effect.promise(() =>
        act(() => {
          input.dispatchEvent(new Event("change", { bubbles: true }));
          return Promise.resolve().then(() => undefined);
        }),
      );

      assert.strictEqual(create.mock.calls.length, 0);
      const failure = yield* importWorkflow("{").pipe(Effect.flip);
      assert.include(container.querySelector("[role=alert]")?.textContent ?? "", failure.message);
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("imports a workflow file dropped on the list", () =>
    Effect.gen(function* () {
      const imported = { ...record, id: WorkflowId.make("workflow-imported") };
      const create = vi.fn<WorkflowClient["create"]>(() => Promise.resolve(imported));
      const { container, root } = yield* render(
        <WorkflowProvider value={workflowProviderValue(sessionState([record]), { ...sessionClient, create })}>
          <WorkflowsList />
        </WorkflowProvider>,
      );
      navigate.mockClear();
      const view = container.firstElementChild;
      if (!(view instanceof HTMLElement)) throw new Error("Workflow list did not render");
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([yield* exportWorkflow(workflowDocument)], "local-name.json", {
          type: "application/json",
        }),
      );
      const drop = new DragEvent("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(drop, "dataTransfer", { value: transfer });

      yield* Effect.promise(() =>
        act(() => {
          view.dispatchEvent(drop);
          return Promise.resolve()
            .then(() => undefined)
            .then(() => undefined)
            .then(() => undefined);
        }),
      );

      assert.deepInclude(create.mock.calls, [workflowDocument]);
      assert.deepInclude(navigate.mock.calls, [
        { to: "/workflows/$workflowId/review", params: { workflowId: imported.id } },
      ]);
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("highlights imported fields until they are saved and then leaves the review", () =>
    Effect.gen(function* () {
      const operation = everyDocument.operations[0];
      if (!operation) throw new Error("expected an operation");
      const draft = { ...everyRecord, publishedCopy: null, publishedRevision: null };
      const onPublished = vi.fn<() => void>();
      const { container, root } = yield* Effect.promise(() =>
        mountEditor(draft, {
          session: { catalog },
          importReview: [importReviewMark.workspaces, importReviewMark.model(operation.id)],
          onPublished,
        }),
      );

      assert.include(container.textContent, "Review these before you turn this on");
      assert.isNotNull(container.querySelector(`[data-import-review="${importReviewMark.workspaces}"]`));
      assert.isNotNull(
        container.querySelector(`[data-import-review="${importReviewMark.model(operation.id)}"]`),
      );

      const workspaces = container.querySelector<HTMLButtonElement>('[aria-label="Workspaces"]');
      if (!workspaces) throw new Error("Workspace menu did not render");
      yield* settle(() => workspaces.click());
      const noWorkspace = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) =>
        option.textContent?.includes("No workspace"),
      );
      if (!noWorkspace) throw new Error("No workspace was not offered");
      yield* settle(() => noWorkspace.click());

      assert.isNull(container.querySelector(`[data-import-review="${importReviewMark.workspaces}"]`));
      assert.isNotNull(
        container.querySelector(`[data-import-review="${importReviewMark.model(operation.id)}"]`),
      );
      assert.include(container.textContent, "Review these before you turn this on");

      yield* settle(() => buttonNamed(container, "Save")?.click());

      yield* until(() => assert.strictEqual(onPublished.mock.calls.length, 1));
      yield* settle(() => root.unmount());
    }),
  );
});

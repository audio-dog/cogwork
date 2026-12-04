// @vitest-environment happy-dom

import { WorkflowId } from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import { RouterContextProvider } from "@tanstack/react-router";
import * as Effect from "effect/Effect";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

import { WorkflowEditor } from "../components/workflow-editor";
import { WorkflowsList } from "../components/workflows-list";
import { settle } from "../testing/settle";
import { openTestWorkingCopies } from "../testing/working-copies";
import { importReviewMark } from "./workflow-import-review";
import { type WorkflowClient, WorkflowProvider, workflowProviderValue } from "./workflow-session";
import {
  buttonNamed,
  catalog,
  disposers,
  everyRecord,
  everyDocument,
  memoryRouter,
  mountEditor,
  record,
  sessionClient,
  sessionState,
  unmountEditors,
  until,
  unused,
  workflowDocument,
} from "./workflow-session-fixtures";
import { exportWorkflow, importWorkflow } from "./workflow-transfer";
import { WorkingCopiesProvider } from "./working-copy-provider";
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

afterEach(unmountEditors);

const render = (tree: ReactNode) =>
  Effect.gen(function* () {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const router = memoryRouter();
    yield* settle(() => root.render(<RouterContextProvider router={router}>{tree}</RouterContextProvider>));
    return { container, root, router };
  });

const dispatchAndFlush = (target: EventTarget, event: Event) => {
  target.dispatchEvent(event);
  return Promise.resolve();
};

describe("WorkflowEditor", () => {
  it.effect("keeps the list on/off control disabled until the Workflow is published", () =>
    Effect.gen(function* () {
      const switchEnabled = vi.fn<WorkflowClient["switchEnabled"]>(() => Promise.resolve(record));
      const copies = yield* Effect.promise(() => openTestWorkingCopies([record]));
      disposers.push(copies.dispose);
      const { container, root, router } = yield* render(
        <WorkflowProvider
          value={workflowProviderValue(sessionState([record]), { ...sessionClient, switchEnabled })}
        >
          <WorkingCopiesProvider client={copies.client}>
            <WorkflowEditor workflow={record} />
          </WorkingCopiesProvider>
          <WorkflowsList />
        </WorkflowProvider>,
      );

      const card = [...container.querySelectorAll<HTMLElement>("[data-slot=card]")].find((element) =>
        element.textContent?.includes("Local name"),
      );
      assert.isDefined(card, "Workflow card did not render");
      const toggle = [...card.querySelectorAll("button")].find((button) => button.textContent === "Off");
      const exportWorkflow = card.querySelector<HTMLButtonElement>('button[aria-label="Export Local name"]');
      const opener = card.querySelector<HTMLAnchorElement>("a");
      assert.isDefined(toggle, "On/Off control did not render");
      assert.isNotNull(exportWorkflow, "Export control did not render");
      assert.isNotNull(opener, "Workflow card did not open");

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
      assert.strictEqual(router.history.location.pathname, "/");

      yield* settle(() => opener.dispatchEvent(new MouseEvent("click", { bubbles: true })));
      yield* until(() => assert.strictEqual(router.history.location.pathname, `/workflows/${record.id}`));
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
      assert.isNotNull(input, "Import input did not render");
      const transfer = new DataTransfer();
      transfer.items.add(new File(["{"], "broken.json", { type: "application/json" }));
      input.files = transfer.files;

      yield* Effect.promise(() =>
        act(() => dispatchAndFlush(input, new Event("change", { bubbles: true })).then(() => undefined)),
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
      const { container, root, router } = yield* render(
        <WorkflowProvider value={workflowProviderValue(sessionState([record]), { ...sessionClient, create })}>
          <WorkflowsList />
        </WorkflowProvider>,
      );
      const view = container.firstElementChild;
      assert.instanceOf(view, HTMLElement, "Workflow list did not render");
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([yield* exportWorkflow(workflowDocument)], "local-name.json", {
          type: "application/json",
        }),
      );
      const drop = new DragEvent("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(drop, "dataTransfer", { value: transfer });

      yield* Effect.promise(() =>
        act(() =>
          dispatchAndFlush(view, drop)
            .then(() => undefined)
            .then(() => undefined)
            .then(() => undefined),
        ),
      );

      assert.deepInclude(create.mock.calls, [workflowDocument]);
      yield* until(() =>
        assert.strictEqual(router.history.location.pathname, `/workflows/${imported.id}/review`),
      );
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("highlights imported fields until they are saved and then leaves the review", () =>
    Effect.gen(function* () {
      const operation = everyDocument.operations[0];
      assert.isDefined(operation, "expected an operation");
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
      assert.isNotNull(workspaces, "Workspace menu did not render");
      yield* settle(() => workspaces.click());
      const noWorkspace = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) =>
        option.textContent?.includes("No workspace"),
      );
      assert.isDefined(noWorkspace, "No workspace was not offered");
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

// @vitest-environment happy-dom

import type { WorkflowOption, WorkflowRecord } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { act } from "react";
import { afterEach, vi } from "vitest";

import type { MemoryDaemonProbe } from "../testing/working-copy-daemon";
import {
  buttonNamed,
  catalog,
  eventually,
  everyRecord,
  listFrom,
  machine,
  mountEditor,
  record,
  transitionRecord,
  unmountEditors,
} from "./workflow-session-fixtures";
import type { ListWorkflowOptions } from "./working-copy-provider";
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

vi.mock("@tanstack/react-router", (importOriginal) =>
  Promise.all([
    import("../testing/router-links"),
    importOriginal<typeof import("@tanstack/react-router")>(),
  ]).then(([{ withRouterLinks }, original]) => withRouterLinks(original)),
);

afterEach(unmountEditors);

const mount = (workflow: WorkflowRecord, options?: Parameters<typeof mountEditor>[1]) =>
  Effect.promise(() => mountEditor(workflow, options)).pipe(
    Effect.map((mounted) => ({
      ...mounted,
      probe: <A, E>(use: (probe: MemoryDaemonProbe) => Effect.Effect<A, E>) =>
        Effect.promise(() => mounted.daemon(use)),
    })),
  );

const settle = (interaction: () => unknown) =>
  Effect.promise(() => act(() => Promise.resolve(interaction())));

const until = (assertion: () => void | Promise<void>) => Effect.promise(() => eventually(assertion));

describe("WorkflowEditor", () => {
  it.effect("lists same-code problems with distinct identities", () =>
    Effect.gen(function* () {
      const duplicateLocation = {
        trigger: null,
        operation: null,
        question: null,
        choice: null,
        field: "workflow",
      };
      const workflow: WorkflowRecord = {
        ...record,
        diagnostics: [
          {
            code: "no-trigger",
            class: "incomplete",
            location: duplicateLocation,
            message: "Add a trigger",
          },
        ],
        readiness: [
          {
            code: "no-trigger",
            class: "advisory",
            location: duplicateLocation,
            message: "No trigger is ready",
          },
        ],
      };
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const { container, root } = yield* mount(workflow);
      const problems = container.querySelector<HTMLButtonElement>('[aria-label="2 problems"]');
      if (!problems) throw new Error("Problems button did not render");
      yield* settle(() => problems.click());

      assert.include(document.body.textContent, "Add a trigger");
      assert.include(document.body.textContent, "No trigger is ready");
      assert.notInclude(consoleError.mock.calls.flat().join(" "), "same key");
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("blocks Save for an incomplete problem and never for an advisory one", () =>
    Effect.gen(function* () {
      const location = { trigger: null, operation: null, question: null, choice: null, field: "document" };
      const advisory: WorkflowRecord = {
        ...everyRecord,
        workingRevision: 2,
        readiness: [
          {
            code: "harness-unavailable",
            class: "advisory",
            location,
            message: "Harness codex is unavailable",
          },
        ],
      };
      const incomplete: WorkflowRecord = {
        ...advisory,
        diagnostics: [
          { code: "no-trigger", class: "incomplete", location, message: "Workflow has no Trigger" },
        ],
      };
      const { container, root, probe } = yield* mount(advisory);

      assert.strictEqual(buttonNamed(container, "Save")?.disabled, false);
      yield* probe((current) => current.seed(incomplete));
      yield* until(() => assert.strictEqual(buttonNamed(container, "Save")?.disabled, true));
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("keeps action options with their answer after removing an earlier action", () =>
    Effect.gen(function* () {
      const loadingOptions = Promise.withResolvers<never>();
      const { container, root, probe } = yield* mount(transitionRecord, {
        listOptions: listFrom(() => loadingOptions.promise),
      });
      yield* probe((current) => current.holdReplies);
      const remove = container.querySelectorAll<HTMLButtonElement>('[aria-label="Remove Done"]');
      assert.lengthOf(remove, 2);
      yield* settle(() => remove[0]?.click());

      yield* until(() =>
        assert.lengthOf(container.querySelectorAll<HTMLButtonElement>('[aria-label="Done target"]'), 1),
      );
      const parameter = container.querySelectorAll<HTMLButtonElement>('[aria-label="Done target"]');
      yield* settle(() => parameter[0]?.click());
      assert.include(
        [...document.querySelectorAll('[role="menuitemradio"]')].map(({ textContent }) => textContent),
        "second",
      );
      yield* probe((current) => current.releaseReplies);
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("shows loading only until the first list of trigger options arrives", () =>
    Effect.gen(function* () {
      const firstListing = Promise.withResolvers<ReadonlyArray<WorkflowOption>>();
      const refresh = Promise.withResolvers<ReadonlyArray<WorkflowOption>>();
      const listings = [firstListing.promise, refresh.promise];
      const { container, root } = yield* mount(everyRecord, {
        listOptions: listFrom(() => listings.shift() ?? refresh.promise),
      });
      const parameter = container.querySelector<HTMLButtonElement>('[aria-label="Started target"]');
      if (!parameter) throw new Error("Trigger parameter did not render");
      const menuText = () => {
        const menu = document.querySelector('[role="menu"]');
        if (!menu) throw new Error("Menu did not open");
        return menu.textContent;
      };
      const optionTexts = () =>
        [...document.querySelectorAll('[role="menuitemradio"]')].map(({ textContent }) => textContent);

      yield* settle(() => parameter.click());
      assert.include(menuText(), "Loading");
      firstListing.resolve([{ value: "needs-triage", name: "needs-triage", listedIn: [] }]);
      yield* until(() => assert.deepStrictEqual(optionTexts(), ["needs-triage"]));
      assert.notInclude(menuText(), "Loading");

      yield* settle(() => parameter.click());
      yield* settle(() => parameter.click());
      assert.strictEqual(parameter.getAttribute("aria-expanded"), "true");
      assert.deepStrictEqual(optionTexts(), ["needs-triage"]);
      assert.notInclude(menuText(), "Loading");
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("keeps an action's listed options when the Add Action menu opens again", () =>
    Effect.gen(function* () {
      const firstListing = Promise.withResolvers<ReadonlyArray<WorkflowOption>>();
      const refresh = Promise.withResolvers<ReadonlyArray<WorkflowOption>>();
      const listings = [firstListing.promise, refresh.promise];
      const { container, root } = yield* mount(everyRecord, {
        listOptions: listFrom(() => listings.shift() ?? refresh.promise),
      });
      const addAction = buttonNamed(container, "Add Action");
      if (!addAction) throw new Error("Add Action did not render");
      const menuItem = (text: string) =>
        [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
          ({ textContent }) => textContent === text,
        );
      yield* settle(() => addAction.click());
      yield* settle(() => menuItem("Test")?.click());
      yield* settle(() => menuItem("Done…")?.click());
      assert.include(document.body.textContent, "Loading");
      firstListing.resolve([{ value: "needs-triage", name: "needs-triage", listedIn: [] }]);
      yield* until(() => assert.isDefined(menuItem("needs-triage")));

      yield* settle(() => addAction.click());
      assert.isUndefined(menuItem("needs-triage"));
      yield* settle(() => addAction.click());
      yield* settle(() => menuItem("Test")?.click());
      yield* settle(() => menuItem("Done…")?.click());
      assert.isDefined(menuItem("needs-triage"));
      assert.notInclude(document.body.textContent, "Loading");
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("keeps the newest options when an older read settles last", () =>
    Effect.gen(function* () {
      const older = Promise.withResolvers<ReadonlyArray<WorkflowOption>>();
      const newer = Promise.withResolvers<ReadonlyArray<WorkflowOption>>();
      const listings = [older.promise, newer.promise];
      const { container, root } = yield* mount(everyRecord, {
        listOptions: listFrom(() => listings.shift() ?? newer.promise),
      });
      const parameter = container.querySelector<HTMLButtonElement>('[aria-label="Started target"]');
      if (!parameter) throw new Error("Trigger parameter did not render");
      const optionTexts = () =>
        [...document.querySelectorAll('[role="menuitemradio"]')].map(({ textContent }) => textContent);

      yield* settle(() => parameter.click());
      yield* settle(() => parameter.click());
      yield* settle(() => parameter.click());
      newer.resolve([{ value: "new", name: "new", listedIn: [] }]);
      yield* until(() => assert.deepStrictEqual(optionTexts(), ["new"]));
      older.resolve([{ value: "old", name: "old", listedIn: [] }]);
      yield* Effect.promise(() => act(() => older.promise));
      assert.deepStrictEqual(optionTexts(), ["new"]);
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("lists options for every ready workspace when the Workflow selects Every", () =>
    Effect.gen(function* () {
      const listOptions = vi.fn<
        (...args: Parameters<ListWorkflowOptions>) => Promise<ReadonlyArray<WorkflowOption>>
      >(() => Promise.resolve([]));
      const { container, root } = yield* mount(everyRecord, { listOptions: listFrom(listOptions) });
      const trigger = container.querySelector<HTMLButtonElement>('[aria-label="Started target"]');
      if (!trigger) throw new Error("Trigger parameter menu did not render");

      yield* settle(() => trigger.click());

      yield* until(() =>
        assert.deepInclude(listOptions.mock.calls, [
          catalog.entries[0]?.key,
          "target",
          machine.workspaces.map(({ id }) => id),
        ]),
      );
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("keeps a stored workspace in the menu before readiness loads", () =>
    Effect.gen(function* () {
      const { container, root } = yield* mount(record, { session: {} });

      const trigger = container.querySelector<HTMLButtonElement>('[aria-label="Workspaces"]');
      if (!trigger) throw new Error("Workspace menu did not render");
      yield* settle(() => trigger.click());

      assert.isTrue(
        [...document.querySelectorAll('[role="option"]')].some(({ textContent }) =>
          textContent?.includes("cogwork"),
        ),
      );
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("names each workspace in the menu instead of showing its id", () =>
    Effect.gen(function* () {
      const workspaceLabels = new Map([
        ["cogwork", "Cogwork"],
        ["first", "First repository"],
        ["second", "Second repository"],
      ]);
      const { container, root } = yield* mount(record, { session: { machine, workspaceLabels } });

      const trigger = container.querySelector<HTMLButtonElement>('[aria-label="Workspaces"]');
      if (!trigger) throw new Error("Workspace menu did not render");
      assert.include(trigger.textContent, "Cogwork");
      yield* settle(() => trigger.click());

      const options = [...document.querySelectorAll('[role="option"]')].map(({ textContent }) => textContent);
      assert.includeMembers(options, ["Cogwork", "First repository", "Second repository"]);
      assert.notInclude(options, "first");
      yield* settle(() => root.unmount());
    }),
  );
});

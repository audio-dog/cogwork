// @vitest-environment happy-dom

import { WorkflowCatalogKey, WorkflowEdit, WorkflowNodeId, type WorkflowRecord } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import { act } from "react";
import { afterEach, vi } from "vitest";

import type { DesktopNotificationStatus } from "../../../shared/ipc";
import type { MemoryDaemonProbe } from "../testing/working-copy-daemon";
import {
  buttonNamed,
  eventually,
  everyRecord,
  filterCatalog,
  machine,
  mountEditor,
  record,
  typeInto,
  unmountEditors,
} from "./workflow-session-fixtures";
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const DaemonCall = Data.taggedEnum<Effect.Success<MemoryDaemonProbe["calls"]>[number]>();
const NotificationStatus = Data.taggedEnum<DesktopNotificationStatus>();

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

const typeText = (input: HTMLInputElement, text: string) => Effect.promise(() => typeInto(input, text));

const until = (assertion: () => void | Promise<void>) => Effect.promise(() => eventually(assertion));

describe("WorkflowEditor", () => {
  it.effect("saves a name typed with a trailing space as the trimmed name, then publishes it", () =>
    Effect.gen(function* () {
      const { container, root, daemon, probe } = yield* mount(everyRecord);
      const input = container.querySelector<HTMLInputElement>('input[aria-label="Workflow name"]');
      if (!input) throw new Error("Workflow name input did not render");

      input.focus();
      yield* typeText(input, "Triage ");
      yield* settle(() => input.blur());
      yield* until(() => assert.strictEqual(input.value, "Triage"));
      const save = buttonNamed(container, "Save");
      yield* settle(() => save?.click());

      yield* until(() =>
        daemon((current) => current.record(everyRecord.id)).then((saved) =>
          assert.strictEqual(saved?.publishedRevision, 2),
        ),
      );
      assert.deepStrictEqual(
        (yield* probe((current) => current.calls)).map(({ _tag }) => _tag),
        ["edit", "publish"],
      );
      assert.strictEqual(
        (yield* probe((current) => current.record(everyRecord.id)))?.publishedCopy?.name,
        "Triage",
      );
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("keeps the typed outcome name through a pause and shows the saved name on blur", () =>
    Effect.gen(function* () {
      vi.useFakeTimers();
      const pause = () => Effect.promise(() => act(() => vi.advanceTimersByTimeAsync(600)));
      const { container, root, probe } = yield* mount(everyRecord);
      const input = container.querySelector<HTMLInputElement>('input[aria-label="Outcome 1"]');
      if (!input) throw new Error("Outcome name input did not render");

      input.focus();
      yield* typeText(input, "");
      yield* pause();
      assert.strictEqual(input.value, "");
      yield* typeText(input, "ready ");
      yield* pause();
      assert.strictEqual(input.value, "ready ");
      yield* typeText(input, "ready for agent ");
      yield* settle(() => input.blur());
      yield* pause();

      assert.strictEqual(input.value, "ready for agent");
      const saved = yield* probe((current) => current.record(everyRecord.id));
      assert.strictEqual(saved?.workingCopy.operations[0]?.questions[0]?.choices[0]?.name, "ready for agent");
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("removes the only question so the Operation has no outcomes to answer", () =>
    Effect.gen(function* () {
      const { container, root, probe } = yield* mount(everyRecord);
      const remove = container.querySelector<HTMLButtonElement>('button[aria-label="Remove question 1"]');
      if (!remove) throw new Error("The only question has no remove control");

      yield* settle(() => remove.click());

      yield* until(() => assert.isNull(container.querySelector('input[aria-label="Question 1"]')));
      assert.deepStrictEqual(yield* probe((current) => current.calls), [
        DaemonCall.edit({
          id: everyRecord.id,
          edits: [
            WorkflowEdit.cases.RemoveQuestion.make({
              operation: WorkflowNodeId.make("work"),
              question: WorkflowNodeId.make("outcome"),
            }),
          ],
        }),
      ]);
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("adds a Trigger filter from the filters that apply, and removes it", () =>
    Effect.gen(function* () {
      const { container, root, daemon } = yield* mount(everyRecord, {
        session: { catalog: filterCatalog, machine },
      });
      const addFilter = buttonNamed(container, "Add filter");
      if (!addFilter) throw new Error("Add filter did not render");
      const started = WorkflowNodeId.make("started");
      const unblocked = WorkflowCatalogKey.make("test.unblocked");
      const menuItem = (text: string) =>
        [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
          ({ textContent }) => textContent === text,
        );

      yield* settle(() => addFilter.click());
      assert.isUndefined(menuItem("Issue is not blocked"));
      yield* settle(() => menuItem("Item is not blocked")?.click());
      const remove = () =>
        container.querySelector<HTMLButtonElement>('button[aria-label="Remove filter Item is not blocked"]');
      yield* until(() => assert.isNotNull(remove()));
      yield* settle(() => remove()?.click());

      yield* until(() =>
        daemon((current) => current.calls).then((calls) =>
          assert.deepStrictEqual(
            calls.flatMap((call) => (Predicate.isTagged(call, "edit") ? [call.edits] : [])),
            [
              [WorkflowEdit.cases.AddTriggerFilter.make({ trigger: started, filter: { entry: unblocked } })],
              [WorkflowEdit.cases.RemoveTriggerFilter.make({ trigger: started, entry: unblocked })],
            ],
          ),
        ),
      );
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("saves a draft before the switch turns it on", () =>
    Effect.gen(function* () {
      Reflect.set(window, "cogwork", {
        notifications: { enable: () => Promise.resolve(NotificationStatus.ready()) },
      });
      const { container, root } = yield* mount(record, { session: {} });
      const enable = container.querySelector<HTMLElement>('[aria-label="Turn this Workflow on"]');
      if (!enable) throw new Error("Switch did not render");

      yield* settle(() => enable.click());

      yield* until(() => assert.strictEqual(enable.getAttribute("aria-checked"), "true"));
      Reflect.deleteProperty(window, "cogwork");
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("previews a pending edit before the catalog loads", () =>
    Effect.gen(function* () {
      const { container, root, probe } = yield* mount(everyRecord, { session: {} });
      yield* probe((current) => current.holdReplies);
      const input = container.querySelector<HTMLInputElement>('input[aria-label="Workflow name"]');
      if (!input) throw new Error("Workflow name input did not render");

      input.focus();
      yield* typeText(input, "Changed");
      yield* settle(() => input.blur());

      yield* until(() => assert.strictEqual(buttonNamed(container, "Save")?.disabled, false));
      yield* probe((current) => current.releaseReplies);
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("shows Not saved when the daemon refuses an edit", () =>
    Effect.gen(function* () {
      const { container, root } = yield* mount(everyRecord);
      const remove = container.querySelector<HTMLButtonElement>('button[aria-label="Remove Work"]');
      if (!remove) throw new Error("Operation remove control did not render");

      yield* settle(() => remove.click());

      yield* until(() => assert.include(container.textContent, "Not saved"));
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("shows why Save did not publish when another edit arrives first", () =>
    Effect.gen(function* () {
      const { container, root, probe } = yield* mount(record, { session: {} });
      yield* probe((current) => current.holdReplies);

      yield* settle(() => buttonNamed(container, "Save")?.click());
      yield* probe((current) =>
        current.editAsAnotherAuthor(record.id, [WorkflowEdit.cases.Rename.make({ name: "Agent name" })]),
      );
      yield* probe((current) => current.releaseReplies);

      yield* until(() => assert.include(container.textContent, "Another edit changed this Workflow"));
      yield* settle(() => root.unmount());
    }),
  );

  it.effect("shows another author's change while an edit preview is pending", () =>
    Effect.gen(function* () {
      const { container, root, probe } = yield* mount(everyRecord);
      yield* probe((current) => current.holdReplies);
      const input = container.querySelector<HTMLInputElement>('input[aria-label="Workflow name"]');
      if (!input) throw new Error("Workflow name input did not render");
      input.focus();
      yield* typeText(input, "Changed");
      yield* settle(() => input.blur());

      yield* probe((current) => current.seed({ ...everyRecord, enabled: true }));

      yield* until(() =>
        assert.strictEqual(
          container.querySelector('[aria-label="Turn this Workflow on"]')?.getAttribute("aria-checked"),
          "true",
        ),
      );
      assert.strictEqual(buttonNamed(container, "Save")?.disabled, false);
      yield* probe((current) => current.releaseReplies);
      yield* settle(() => root.unmount());
    }),
  );
});

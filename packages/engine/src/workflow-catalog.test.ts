import { availabilityOf, WorkflowAvailability, WorkflowCatalogEntry } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { labelWorkspaces, temporaryStore, unreachableWorkspace, withWorkflows } from "./workflow-fixtures";

layer(NodeServices.layer)((it) => {
  it.effect("lists both Granola Triggers with Connection availability", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const result = yield* withWorkflows(storePath, ({ catalog }) => catalog);
      const entries = result.catalog.entries.filter(({ system }) => system === "granola");

      assert.deepStrictEqual(
        entries.map(({ name }) => name),
        ["Note generated", "Note edited"],
      );
      assert.deepStrictEqual(
        entries.map((entry) => availabilityOf(entry, result.machine)),
        [
          WorkflowAvailability.cases.Unavailable.make({ reason: "Granola login expired" }),
          WorkflowAvailability.cases.Unavailable.make({ reason: "Granola login expired" }),
        ],
      );
    }),
  );

  it.effect.each([
    { options: "schedule zones", entry: "schedule.daily", parameter: "zone", listed: "America/New_York" },
    { options: "sweep idle days", entry: "schedule.sweep", parameter: "idle-days", listed: "30" },
  ])("lists live $options through the Workflow catalog", ({ entry, parameter, listed }) =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const options = yield* withWorkflows(storePath, ({ listOptions }) =>
        listOptions({
          entry: WorkflowCatalogEntry.fields.key.make(entry),
          parameter,
          workspaces: [],
        }),
      );

      assert.include(
        options.map(({ value }) => value),
        listed,
      );
    }),
  );

  it.effect("lists a system's labels for an action whose contribution reads no options", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const [first, second] = labelWorkspaces;
      const options = yield* withWorkflows(storePath, ({ listOptions }) =>
        listOptions({
          entry: WorkflowCatalogEntry.fields.key.make("github.add-label"),
          parameter: "label",
          workspaces: [first, second, unreachableWorkspace],
        }),
      );

      assert.deepStrictEqual(options, [
        { value: "needs-triage", name: "needs-triage", listedIn: [first, second] },
        { value: "first", name: "first", listedIn: [first] },
        { value: "second", name: "second", listedIn: [second] },
      ]);
    }),
  );
});

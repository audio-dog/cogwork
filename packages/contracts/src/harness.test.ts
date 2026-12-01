import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { HarnessName } from "./base-schemas";
import {
  HarnessEnablement,
  HarnessManagedCatalog,
  HarnessModelOptionDescriptor,
  HarnessOptionCatalog,
  HarnessReadinessItem,
  HarnessState,
  harnessEnabled,
} from "./harness";
import { assertRejected } from "./schema-rejection-fixtures";

describe("Harness enablement", () => {
  it("defaults a Harness with no stored value to enabled", () => {
    assert.isTrue(harnessEnabled([], HarnessName.make("codex")));
  });

  it("uses the stored value for that Harness alone", () => {
    const settings = [HarnessEnablement.make({ harness: HarnessName.make("codex"), enabled: false })];

    assert.isFalse(harnessEnabled(settings, HarnessName.make("codex")));
    assert.isTrue(harnessEnabled(settings, HarnessName.make("cursor")));
  });

  it.effect("decodes older Harness reports as enabled", () =>
    Effect.gen(function* () {
      const item = yield* Schema.decodeEffect(HarnessReadinessItem)({
        harness: "codex",
        version: null,
        state: HarnessState.cases.Ready.make({}),
      });

      assert.isTrue(item.enabled);
    }),
  );
});

describe("Harness managed catalog", () => {
  it.effect("decodes select and boolean model option descriptors", () =>
    Effect.gen(function* () {
      const decodeDescriptor = Schema.decodeEffect(HarnessModelOptionDescriptor);
      const descriptors = [
        {
          type: "select",
          id: "effort",
          label: "Effort",
          values: [
            { value: "low", label: "Low" },
            { value: "high", label: "High" },
          ],
          defaultValue: "high",
        },
        {
          type: "boolean",
          id: "speed",
          label: "Speed",
          defaultValue: false,
        },
      ] satisfies ReadonlyArray<HarnessModelOptionDescriptor>;

      for (const descriptor of descriptors) {
        assert.deepStrictEqual(yield* decodeDescriptor(descriptor), descriptor);
      }

      yield* assertRejected(
        decodeDescriptor({
          type: "select",
          id: "effort",
          label: "Effort",
          values: [{ value: "low", label: "Low" }],
          defaultValue: "high",
        }),
        "Expected unique values containing the default value",
      );
    }),
  );

  it.effect("decodes generated catalog metadata and per-model defaults", () =>
    Effect.gen(function* () {
      const catalog = yield* Schema.decodeEffect(HarnessOptionCatalog)({
        generatedAgainst: "2026.08.11-e8db854",
        rawModelIds: ["auto", "model-high", "model-high-fast"],
        rawModelSelections: {
          auto: { model: "auto", options: {} },
          "model-high": { model: "model", options: { effort: "high", speed: false } },
          "model-high-fast": { model: "model", options: { effort: "high", speed: true } },
        },
        models: [
          { value: "auto", label: "Auto", default: true },
          {
            value: "model",
            label: "Model",
            default: false,
            options: [
              {
                type: "boolean",
                id: "speed",
                label: "Speed",
                defaultValue: false,
              },
            ],
          },
        ],
        policyProfiles: ["full"],
        provenance: { source: "managed" },
      });

      assert.strictEqual(catalog.generatedAgainst, "2026.08.11-e8db854");
      assert.strictEqual(catalog.models[0]?.default, true);
      assert.deepStrictEqual(catalog.rawModelIds, ["auto", "model-high", "model-high-fast"]);
      assert.deepStrictEqual(catalog.rawModelSelections?.["model-high-fast"], {
        model: "model",
        options: { effort: "high", speed: true },
      });
    }),
  );

  it.effect("rejects ambiguous model and option identities", () =>
    Effect.gen(function* () {
      const decodeCatalog = Schema.decodeEffect(HarnessManagedCatalog);
      const catalog = {
        generatedAgainst: "2026.08.11-e8db854",
        rawModelIds: ["model-low", "model-high"],
        rawModelSelections: {
          "model-low": { model: "model", options: { effort: "low" } },
          "model-high": { model: "model", options: { effort: "high" } },
        },
        models: [
          {
            value: "model",
            label: "Model",
            default: true,
            options: [
              {
                type: "select",
                id: "effort",
                label: "Effort",
                values: [
                  { value: "low", label: "Low" },
                  { value: "high", label: "High" },
                ],
                defaultValue: "high",
              },
            ],
          },
        ],
      } as const;

      const invalidCatalog = "Expected unique ids, valid raw model selections, and exactly one default model";

      yield* assertRejected(
        decodeCatalog({
          ...catalog,
          models: [
            { ...catalog.models[0], options: [...catalog.models[0].options, ...catalog.models[0].options] },
            catalog.models[0],
          ],
        }),
        invalidCatalog,
      );
      yield* assertRejected(
        decodeCatalog({ ...catalog, models: [{ ...catalog.models[0], default: false }] }),
        invalidCatalog,
      );
      yield* assertRejected(
        decodeCatalog({
          ...catalog,
          rawModelSelections: {
            ...catalog.rawModelSelections,
            "model-low": { model: "model", options: { effort: "bogus", ghost: true } },
          },
        }),
        invalidCatalog,
      );
      yield* assertRejected(
        decodeCatalog({
          ...catalog,
          rawModelSelections: {
            ...catalog.rawModelSelections,
            "model-high": { model: "model", options: { effort: "low" } },
          },
        }),
        invalidCatalog,
      );
    }),
  );
});

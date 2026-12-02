import {
  HarnessCatalogChoice,
  type HarnessModelOptionDescriptor,
  HarnessName,
  HarnessOptionCatalog,
  type ModelOptionSelections,
} from "@cogwork/contracts";
import { describe, expect, it, vi } from "@effect/vitest";
import * as Struct from "effect/Struct";
import { renderToStaticMarkup } from "react-dom/server";

import type { AvailableHarnessCatalog, ModelOptionState } from "../features/operation-settings";
import { TraitsMenu } from "./traits-menu";

const effort = {
  type: "select",
  id: "effort",
  label: "Effort",
  values: [
    { value: "low", label: "Low" },
    { value: "high", label: "High" },
  ],
  defaultValue: "high",
} satisfies HarnessModelOptionDescriptor;
const speed = {
  type: "boolean",
  id: "speed",
  label: "Speed",
  defaultValue: false,
} satisfies HarnessModelOptionDescriptor;

const model = HarnessCatalogChoice.make({ value: "model-a", label: "Model A", options: [effort, speed] });

const catalog = Struct.assign(
  HarnessOptionCatalog.make({
    models: [model],
    policyProfiles: ["full"],
    provenance: { source: "managed" },
  }),
  { harness: HarnessName.make("cursor") },
) satisfies AvailableHarnessCatalog;

const options = [
  { descriptor: effort, value: "high", source: "inherited" },
  { descriptor: speed, value: false, source: "default" },
] satisfies ReadonlyArray<ModelOptionState>;

describe("TraitsMenu", () => {
  it("summarizes inherited and default descriptor values", () => {
    const markup = renderToStaticMarkup(
      <TraitsMenu
        state={{ catalog, model, options }}
        actions={{ select: vi.fn<(options: ModelOptionSelections) => void>() }}
        meta={{ disabled: false }}
      />,
    );

    expect(markup).toContain('aria-label="Traits: High (inherited) · Speed Off (default)"');
    expect(markup).toContain('data-source="inherited"');
    expect(markup).toContain('data-source="default"');
    expect(markup).toContain("italic");
  });

  it("surfaces a stale selection instead of presenting its fallback as selected", () => {
    const staleOptions = [
      {
        descriptor: effort,
        value: "high",
        source: "stale",
        staleValue: "retired",
      },
    ] satisfies ReadonlyArray<ModelOptionState>;
    const markup = renderToStaticMarkup(
      <TraitsMenu
        state={{ catalog, model, options: staleOptions }}
        actions={{ select: vi.fn<(options: ModelOptionSelections) => void>() }}
        meta={{ disabled: false }}
      />,
    );

    expect(markup).toContain('aria-label="Traits: Effort: retired (stale)"');
    expect(markup).toContain('data-source="stale"');
    expect(markup).toContain("text-destructive");
  });

  it("renders nothing for a model without descriptors", () => {
    const markup = renderToStaticMarkup(
      <TraitsMenu
        state={{ catalog, model: HarnessCatalogChoice.make({ value: "plain", label: "Plain" }), options: [] }}
        actions={{ select: vi.fn<(options: ModelOptionSelections) => void>() }}
        meta={{ disabled: false }}
      />,
    );

    expect(markup).toBe("");
  });
});

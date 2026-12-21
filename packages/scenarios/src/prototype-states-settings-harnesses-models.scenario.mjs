// PROTOTYPE — throwaway. The states of the section "Models" of the account editor on the Harnesses page
// of the Settings pages prototype (wayfinder ticket #1739). Delete this file with the settings-prototype
// files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=harnesses";

const button = (window, name) => window.getByRole("button", { name, exact: true });
const tooltip = (window, text) => window.locator("[data-slot=tooltip-content]", { hasText: text });
const selectAccount = (window, name) => button(window, `Select ${name}`).click({ position: { x: 6, y: 6 } });
const pickerSwitch = (window, model) =>
  window.getByRole("switch", { name: `Show ${model} in the model picker` });
const filter = (window) => window.getByRole("textbox", { name: "Filter models" });
const slugField = (window) => window.getByPlaceholder("gpt-6.7-codex-ultra-preview");

const park = (reach) => async (window) => {
  await reach(window);
  await window.mouse.move(0, 0);
};

const still = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  await locator.waitFor();
};

const openAddForm = async (window) => {
  await button(window, "Add custom model").click();
  await still(button(window, "Add"));
};

const submitSlug = async (window, slug) => {
  await openAddForm(window);
  await slugField(window).fill(slug);
  await button(window, "Add").click();
};

const addCustomModel = async (window) => {
  await submitSlug(window, "my-model");
  await still(button(window, "Edit my-model"));
};

const slugError = (slug, message) =>
  park(async (window) => {
    await submitSlug(window, slug);
    await still(window.getByText(message));
  });

const filterCursorModels = async (window, text) => {
  await selectAccount(window, "Cursor");
  await filter(window).fill(text);
  await pickerSwitch(window, "Auto").waitFor({ state: "detached" });
};

prototypeStatesScenario({
  title:
    "Each state of the models of an account on the Harnesses page of the Settings prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Harnesses", level: 1 }),
  states: [
    {
      id: "settings-harnesses-models-codex",
      rows: "SP-HA-145, SP-HA-147, SP-HA-149 to SP-HA-154, SP-HA-156 to SP-HA-160, SP-HA-162 to SP-HA-165",
      place,
      reach: (window) => still(pickerSwitch(window, "GPT-5.1 Codex Mini")),
    },
    {
      id: "settings-harnesses-models-claude",
      rows: "SP-HA-149, SP-HA-155, SP-HA-162, SP-HA-165, SP-HA-166",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude");
        await still(pickerSwitch(window, "Claude Haiku 4.5"));
      }),
    },
    {
      id: "settings-harnesses-models-cursor",
      rows: "SP-HA-146, SP-HA-149, SP-HA-151, SP-HA-162",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Cursor");
        await still(filter(window));
      }),
    },
    {
      id: "settings-harnesses-models-filter",
      rows: "SP-HA-146, SP-HA-163, SP-HA-164",
      place,
      reach: park(async (window) => {
        await filterCursorModels(window, "claude");
        await still(pickerSwitch(window, "Claude Sonnet 4.5"));
      }),
    },
    {
      id: "settings-harnesses-models-filter-no-match",
      rows: "SP-HA-167",
      place,
      reach: park(async (window) => {
        await filterCursorModels(window, "llama");
        await still(window.getByText("No models match."));
      }),
    },
    {
      id: "settings-harnesses-models-all-hidden",
      rows: "SP-HA-148, SP-HA-149, SP-HA-155, SP-HA-166",
      place,
      reach: park(async (window) => {
        await button(window, "Disable all").click();
        await button(window, "Enable all").waitFor();
        await still(pickerSwitch(window, "GPT-5.1 Codex Mini"));
      }),
    },
    {
      id: "settings-harnesses-models-hidden-favorite",
      rows: "SP-HA-149, SP-HA-152, SP-HA-158, SP-HA-166",
      place,
      reach: park(async (window) => {
        await pickerSwitch(window, "GPT-5.2 Codex").click();
        await window.getByText("3 models · 1 hidden").waitFor();
        await still(pickerSwitch(window, "GPT-5.2 Codex"));
      }),
    },
    {
      id: "settings-harnesses-models-switch-tooltip",
      rows: "SP-HA-165",
      place,
      reach: async (window) => {
        await pickerSwitch(window, "GPT-5.2").hover();
        await tooltip(window, "Shown in picker").waitFor();
      },
    },
    {
      id: "settings-harnesses-models-hidden-switch-tooltip",
      rows: "SP-HA-165",
      place,
      reach: async (window) => {
        await selectAccount(window, "Claude");
        await pickerSwitch(window, "Claude Haiku 4.5").hover();
        await tooltip(window, "Hidden from picker").waitFor();
      },
    },
    {
      id: "settings-harnesses-models-add-custom-form",
      rows: "SP-HA-150, SP-HA-169 to SP-HA-172",
      place,
      reach: park(openAddForm),
    },
    {
      id: "settings-harnesses-models-add-custom-error-empty",
      rows: "SP-HA-173",
      place,
      reach: slugError("", "Enter a model slug."),
    },
    {
      id: "settings-harnesses-models-add-custom-error-built-in",
      rows: "SP-HA-174",
      place,
      reach: slugError("gpt-5.2", "That model is already built in."),
    },
    {
      id: "settings-harnesses-models-add-custom-error-too-long",
      rows: "SP-HA-175",
      place,
      reach: slugError("m".repeat(257), "Model slugs must be 256 characters or less."),
    },
    {
      id: "settings-harnesses-models-add-custom-error-already-saved",
      rows: "SP-HA-176",
      place,
      reach: park(async (window) => {
        await addCustomModel(window);
        await submitSlug(window, "my-model");
        await still(window.getByText("That custom model is already saved."));
      }),
    },
    {
      id: "settings-harnesses-models-custom-model",
      rows: "SP-HA-149, SP-HA-161, SP-HA-171, SP-HA-177, SP-HA-178, SP-HA-182",
      place,
      reach: park(addCustomModel),
    },
    {
      id: "settings-harnesses-models-custom-model-favorite",
      rows: "SP-HA-153, SP-HA-312",
      place,
      reach: park(async (window) => {
        await addCustomModel(window);
        await button(window, "Add my-model to favorites").click();
        await still(button(window, "Remove my-model from favorites"));
      }),
    },
    {
      id: "settings-harnesses-models-custom-model-switch-tooltip",
      rows: "SP-HA-177",
      place,
      reach: async (window) => {
        await addCustomModel(window);
        await pickerSwitch(window, "my-model").hover({ force: true });
        await tooltip(window, "Custom models are always shown in the picker").waitFor();
      },
    },
    {
      id: "settings-harnesses-models-custom-model-edit-tooltip",
      rows: "SP-HA-178",
      place,
      reach: async (window) => {
        await addCustomModel(window);
        await button(window, "Edit my-model").hover();
        await tooltip(window, "Edit name and options").waitFor();
      },
    },
    {
      id: "settings-harnesses-models-custom-model-remove-tooltip",
      rows: "SP-HA-182",
      place,
      reach: async (window) => {
        await addCustomModel(window);
        await button(window, "Remove my-model").hover();
        await tooltip(window, "Remove custom model").waitFor();
      },
    },
    {
      id: "settings-harnesses-models-custom-model-editor",
      rows: "SP-HA-178 to SP-HA-181",
      place,
      reach: park(async (window) => {
        await addCustomModel(window);
        await button(window, "Edit my-model").click();
        await still(button(window, "Save"));
      }),
    },
    {
      id: "settings-harnesses-models-custom-model-renamed",
      rows: "SP-HA-160, SP-HA-161, SP-HA-180",
      place,
      reach: park(async (window) => {
        await addCustomModel(window);
        await button(window, "Edit my-model").click();
        await window.getByPlaceholder("my-model").fill("My model");
        await button(window, "Save").click();
        await still(window.getByText("My model", { exact: true }));
      }),
    },
    {
      id: "settings-harnesses-models-window-below-40rem",
      rows: "SP-HA-162, SP-HA-169",
      place,
      viewport: { width: 600, height: 1000 },
      reach: park(openAddForm),
    },
  ],
});

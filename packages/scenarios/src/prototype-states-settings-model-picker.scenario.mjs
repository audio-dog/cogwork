// PROTOTYPE — throwaway. The states of the model picker and the effort control of the Settings pages
// prototype (wayfinder ticket #1739). Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const threads = "/settings-prototype?page=threads";
const projects = "/settings-prototype?page=projects&project=prj_cogwork";

const rowTitle = (window, name) => window.getByRole("heading", { name, exact: true, level: 3 });
const button = (window, name) => window.getByRole("button", { name, exact: true });
const trigger = (window, setting) => window.getByRole("button", { name: new RegExp(`^${setting}: `) });
const rail = (window) => window.getByRole("navigation", { name: "Providers" });
const search = (window) => window.getByRole("combobox", { name: "Search models" });
const modelRow = (window, model) => window.getByRole("option", { name: `${model} ,` });
const star = (window, model, name) => modelRow(window, model).getByRole("button", { name });
const effortItem = (window, level) => window.getByRole("menuitemradio", { name: level });

const scrollTo = (title) => async (window) => {
  await rowTitle(window, title).scrollIntoViewIfNeeded();
  await expect(rowTitle(window, title)).toBeInViewport({ ratio: 1 });
};

const openPicker = async (window, setting) => {
  await trigger(window, setting).click();
  await search(window).waitFor();
};

// A pointer that stays on a rail button or on a star opens its tooltip 600 ms later.
const openTab = async (window, setting, tab) => {
  await openPicker(window, setting);
  await rail(window).getByRole("button", { name: tab, exact: true }).click();
  await search(window).hover();
  await rail(window).getByRole("button", { name: tab, exact: true, pressed: true }).waitFor();
};

const pick = async (window, setting, model) => {
  await openPicker(window, setting);
  await search(window).fill(model);
  await modelRow(window, model).click();
  await rail(window).waitFor({ state: "hidden" });
  await rowTitle(window, setting).hover();
  await button(window, `${setting}: ${model}`).waitFor();
};

const openEffort = async (window, setting, lastLevel) => {
  await trigger(window, `${setting} effort`).click();
  await effortItem(window, lastLevel).waitFor();
};

const chooseEffort = async (window, setting, level) => {
  await openEffort(window, setting, level);
  await effortItem(window, level).click();
  await window.keyboard.press("Escape");
  await window.getByRole("menu").waitFor({ state: "hidden" });
  await rowTitle(window, setting).click();
  await button(window, `${setting} effort: ${level}`).waitFor();
};

const selectProject = async (window, name) => {
  await button(window, "Project scope: All projects").click();
  await window.getByRole("menuitemradio", { name, exact: true }).click();
  await button(window, `Project scope: ${name}`).waitFor();
};

const focusReadOnlyFallback = async (window) => {
  await window.getByRole("combobox", { name: "Default workspace" }).focus();
  await window.keyboard.press("Tab");
  await window.getByText("Saved on this machine. Select All projects to change it.").waitFor();
};

const searchModels = (text, shown) => async (window) => {
  await openTab(window, "Model", "Claude");
  await search(window).fill(text);
  await modelRow(window, "Opus 5").waitFor({ state: "hidden" });
  await shown(window).waitFor();
};

const hoverStar = (tab, model, name) => async (window) => {
  await openTab(window, "Model", tab);
  await star(window, model, name).hover();
  await expect(window.getByText(name, { exact: true })).toBeVisible();
};

prototypeStatesScenario({
  title: "Each state of the model picker of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { level: 1 }),
  states: [
    {
      id: "settings-model-picker-model-automatic",
      rows: "SP-MP-1, SP-MP-3 to SP-MP-6, SP-MP-24",
      place: threads,
    },
    {
      id: "settings-model-picker-fallback-none",
      rows: "SP-MP-3, SP-MP-6, SP-MP-24",
      place: threads,
      reach: scrollTo("Fallback model"),
    },
    {
      id: "settings-model-picker-text-generation",
      rows: "SP-MP-1, SP-MP-3, SP-MP-4, SP-MP-23, SP-MP-25",
      place: threads,
      reach: scrollTo("Text generation model"),
    },
    {
      id: "settings-model-picker-popover-favorites",
      rows: "SP-MP-7 to SP-MP-13, SP-MP-15, SP-MP-16, SP-MP-18 to SP-MP-20, SP-MP-59",
      place: threads,
      reach: (window) => openPicker(window, "Model"),
    },
    {
      id: "settings-model-picker-popover-claude",
      rows: "SP-MP-14, SP-MP-15, SP-MP-18, SP-MP-22",
      place: threads,
      reach: (window) => openTab(window, "Model", "Claude"),
    },
    {
      id: "settings-model-picker-popover-codex",
      rows: "SP-MP-14, SP-MP-15, SP-MP-18, SP-MP-22",
      place: threads,
      reach: (window) => openTab(window, "Model", "Codex"),
    },
    {
      id: "settings-model-picker-popover-cursor",
      rows: "SP-MP-14, SP-MP-15, SP-MP-18, SP-MP-22",
      place: threads,
      reach: (window) => openTab(window, "Model", "Cursor"),
    },
    {
      id: "settings-model-picker-popover-current-model",
      rows: "SP-MP-8, SP-MP-18",
      place: threads,
      reach: async (window) => {
        await pick(window, "Model", "Sonnet 5.5");
        await openPicker(window, "Model");
        await rail(window).getByRole("button", { name: "Claude", pressed: true }).waitFor();
      },
    },
    {
      id: "settings-model-picker-popover-rail-hover",
      rows: "SP-MP-12, SP-MP-14, SP-MP-60",
      place: threads,
      reach: async (window) => {
        await openPicker(window, "Model");
        await rail(window).getByRole("button", { name: "Codex" }).hover();
        await window.getByText("Codex", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-model-picker-popover-add-favorite-hover",
      rows: "SP-MP-20, SP-MP-60",
      place: threads,
      reach: hoverStar("Claude", "Sonnet 5.5", "Add to favorites"),
    },
    {
      id: "settings-model-picker-popover-remove-favorite-hover",
      rows: "SP-MP-20, SP-MP-60",
      place: threads,
      reach: hoverStar("Claude", "Opus 5", "Remove from favorites"),
    },
    {
      id: "settings-model-picker-popover-search",
      rows: "SP-MP-16, SP-MP-17, SP-MP-55",
      place: threads,
      reach: searchModels("gpt", (window) => modelRow(window, "GPT-5.6 mini")),
    },
    {
      id: "settings-model-picker-popover-no-models",
      rows: "SP-MP-21",
      place: threads,
      reach: searchModels("zzz", (window) => window.getByText("No models found")),
    },
    {
      id: "settings-model-picker-popover-no-favorites",
      rows: "SP-MP-21, SP-MP-56",
      place: threads,
      reach: async (window) => {
        await openPicker(window, "Model");
        await star(window, "Opus 5", "Remove from favorites").click();
        await star(window, "GPT-5.6", "Remove from favorites").click();
        await search(window).hover();
        await window.getByText("No favorites yet").waitFor();
      },
    },
    {
      id: "settings-model-picker-model-picked",
      rows: "SP-MP-3, SP-MP-4, SP-MP-6, SP-MP-23, SP-MP-25, SP-MP-52",
      place: threads,
      reach: async (window) => {
        await pick(window, "Model", "Opus 5");
        await button(window, "Model effort: Medium").waitFor();
      },
    },
    {
      id: "settings-model-picker-effort-menu-claude",
      rows: "SP-MP-26 to SP-MP-28",
      place: threads,
      reach: async (window) => {
        await pick(window, "Model", "Opus 5");
        await openEffort(window, "Model", "Max");
      },
    },
    {
      id: "settings-model-picker-effort-menu-codex",
      rows: "SP-MP-26 to SP-MP-28",
      place: threads,
      reach: async (window) => {
        await scrollTo("Text generation model")(window);
        await openEffort(window, "Text generation model", "Extra High");
      },
    },
    {
      id: "settings-model-picker-effort-max",
      rows: "SP-MP-23, SP-MP-53",
      place: threads,
      reach: async (window) => {
        await pick(window, "Model", "Opus 5");
        await chooseEffort(window, "Model", "Max");
      },
    },
    {
      id: "settings-model-picker-effort-extra-high",
      rows: "SP-MP-23, SP-MP-29",
      place: threads,
      reach: async (window) => {
        await pick(window, "Model", "Opus 5");
        await chooseEffort(window, "Model", "Max");
        await pick(window, "Model", "GPT-5.6");
        await button(window, "Model effort: Extra High").waitFor();
      },
    },
    {
      id: "settings-model-picker-cursor-no-effort",
      rows: "SP-MP-24, SP-MP-29",
      place: threads,
      reach: async (window) => {
        await pick(window, "Model", "Opus 5");
        await pick(window, "Model", "Composer 2.5");
        await trigger(window, "Model effort").waitFor({ state: "hidden" });
      },
    },
    {
      id: "settings-model-picker-read-only",
      rows: "SP-MP-2, SP-MP-51",
      place: `${threads}&project=prj_cogwork`,
      reach: focusReadOnlyFallback,
    },
    {
      id: "settings-model-picker-read-only-with-effort",
      rows: "SP-MP-2, SP-MP-51",
      place: threads,
      reach: async (window) => {
        await pick(window, "Fallback model", "Sonnet 5.5");
        await selectProject(window, "cogwork");
        await focusReadOnlyFallback(window);
      },
    },
    {
      id: "settings-model-picker-project-effort-without-model",
      rows: "SP-MP-30, SP-MP-53",
      place: threads,
      reach: async (window) => {
        await pick(window, "Model", "Opus 5");
        await selectProject(window, "cogwork");
        await chooseEffort(window, "Model", "High");
      },
    },
    {
      id: "settings-model-picker-writer-model",
      rows: "SP-MP-48, SP-MP-70",
      place: "/settings-prototype?page=source-control",
      reach: async (window) => {
        await button(window, "Advanced").click();
        await window.getByRole("switch", { name: "Use a separate source control writer model" }).click();
        await button(window, "Source control writer model: Haiku 5").waitFor();
      },
    },
    {
      id: "settings-model-picker-project-model",
      rows: "SP-MP-48",
      place: projects,
      reach: scrollTo("Model"),
    },
    {
      id: "settings-model-picker-project-model-picked",
      rows: "SP-MP-48, SP-MP-52",
      place: projects,
      reach: (window) => pick(window, "Model", "Sonnet 5.5"),
    },
    {
      id: "settings-model-picker-narrow",
      rows: "SP-MP-61",
      place: threads,
      viewport: { width: 320, height: 1000 },
      reach: (window) => chooseEffort(window, "Text generation model", "Extra High"),
    },
  ],
});

// PROTOTYPE — throwaway. The states of the two dialogs of "Project icon" on the Projects page of the
// Settings pages prototype (wayfinder ticket #1739). Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const cogwork = "/settings-prototype?page=projects&project=prj_cogwork";

const page = (window) => window.getByRole("main", { name: "Settings" });
const dialog = (window) => window.getByRole("dialog", { name: "Choose project icon" });
const resetButton = (window) => page(window).getByRole("button", { name: "Reset project icon to default" });

const openIconDialog = async (window) => {
  await page(window).getByRole("button", { name: "Choose a project icon", exact: true }).click();
  await dialog(window).getByRole("group", { name: "Icon type" }).waitFor();
};

const openTab = async (window, tab, control) => {
  await openIconDialog(window);
  await dialog(window).getByRole("button", { name: tab, exact: true }).click();
  await control(window).waitFor();
};

const lettersField = (window) => dialog(window).getByRole("textbox", { name: "Letters" });
const emojiField = (window) => dialog(window).getByRole("textbox", { name: "Custom emoji" });

const saveIcon = async (window) => {
  await dialog(window).getByRole("button", { name: "Save icon" }).click();
  await dialog(window).waitFor({ state: "hidden" });
  await resetButton(window).waitFor();
};

const saveMonogram = async (window) => {
  await openTab(window, "Monogram", lettersField);
  await lettersField(window).fill("c9");
  await dialog(window).getByRole("button", { name: "violet" }).click();
  await saveIcon(window);
};

const openFileDialog = async (window) => {
  await page(window).getByRole("button", { name: "Choose a project icon file" }).click();
  await dialog(window).getByPlaceholder("Search image files…").waitFor();
};

const pickFile = async (window) => {
  await openFileDialog(window);
  await dialog(window).getByRole("button", { name: "logo.png" }).click();
  await dialog(window).waitFor({ state: "hidden" });
  await resetButton(window).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Project icon dialogs of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: /^Project scope/ }),
  states: [
    {
      id: "settings-projects-icon-dialog-icons",
      rows: "SP-PR-28 to SP-PR-37, SP-PR-45 to SP-PR-47",
      place: cogwork,
      reach: openIconDialog,
    },
    {
      id: "settings-projects-icon-dialog-icons-search",
      rows: "SP-PR-35, SP-PR-36",
      place: cogwork,
      reach: async (window) => {
        await openIconDialog(window);
        await dialog(window).getByRole("searchbox", { name: "Search icons" }).fill("bo");
        await dialog(window).getByRole("button", { name: "folder" }).waitFor({ state: "hidden" });
      },
    },
    {
      id: "settings-projects-icon-dialog-icons-none-found",
      rows: "SP-PR-38",
      place: cogwork,
      reach: async (window) => {
        await openIconDialog(window);
        await dialog(window).getByRole("searchbox", { name: "Search icons" }).fill("zebra");
        await dialog(window).getByText("No icons found.").waitFor();
      },
    },
    {
      id: "settings-projects-icon-dialog-icon-and-colour-picked",
      rows: "SP-PR-34, SP-PR-37",
      place: cogwork,
      reach: async (window) => {
        await openIconDialog(window);
        await dialog(window).getByRole("button", { name: "rocket" }).click();
        await dialog(window).getByRole("button", { name: "rose" }).click();
        await dialog(window).getByRole("button", { name: "rose", pressed: true }).waitFor();
      },
    },
    {
      id: "settings-projects-icon-dialog-emoji",
      rows: "SP-PR-31, SP-PR-33, SP-PR-43, SP-PR-44",
      place: cogwork,
      reach: (window) => openTab(window, "Emoji", emojiField),
    },
    {
      id: "settings-projects-icon-dialog-emoji-pasted",
      rows: "SP-PR-44",
      place: cogwork,
      reach: async (window) => {
        await openTab(window, "Emoji", emojiField);
        await emojiField(window).fill("🦊");
        await dialog(window).getByRole("button", { name: "🚀", pressed: false }).waitFor();
      },
    },
    {
      id: "settings-projects-icon-dialog-monogram",
      rows: "SP-PR-31, SP-PR-33, SP-PR-39 to SP-PR-41",
      place: cogwork,
      reach: (window) => openTab(window, "Monogram", lettersField),
    },
    {
      id: "settings-projects-icon-dialog-monogram-not-valid",
      rows: "SP-PR-39, SP-PR-42, SP-PR-46",
      place: cogwork,
      reach: async (window) => {
        await openTab(window, "Monogram", lettersField);
        await lettersField(window).fill("cog");
        await dialog(window).getByRole("button", { name: "Save icon", disabled: true }).waitFor();
      },
    },
    {
      id: "settings-projects-icon-saved-icon",
      rows: "SP-PR-11, SP-PR-13, SP-PR-14, SP-PR-46",
      place: cogwork,
      reach: async (window) => {
        await openIconDialog(window);
        await dialog(window).getByRole("button", { name: "rocket" }).click();
        await saveIcon(window);
      },
    },
    {
      id: "settings-projects-icon-saved-emoji",
      rows: "SP-PR-11, SP-PR-13, SP-PR-46",
      place: cogwork,
      reach: async (window) => {
        await openTab(window, "Emoji", emojiField);
        await dialog(window).getByRole("button", { name: "🧪" }).click();
        await saveIcon(window);
      },
    },
    {
      id: "settings-projects-icon-saved-monogram",
      rows: "SP-PR-11, SP-PR-13, SP-PR-40, SP-PR-46",
      place: cogwork,
      reach: saveMonogram,
    },
    {
      id: "settings-projects-icon-dialog-of-saved-monogram",
      rows: "SP-PR-28, SP-PR-32, SP-PR-33, SP-PR-40",
      place: cogwork,
      reach: async (window) => {
        await saveMonogram(window);
        await openIconDialog(window);
        await lettersField(window).waitFor();
      },
    },
    {
      id: "settings-projects-icon-file-dialog",
      rows: "SP-PR-48 to SP-PR-50, SP-PR-52, SP-PR-53, SP-PR-55 to SP-PR-57, SP-PR-59",
      place: cogwork,
      reach: openFileDialog,
    },
    {
      id: "settings-projects-icon-file-dialog-search",
      rows: "SP-PR-50",
      place: cogwork,
      reach: async (window) => {
        await openFileDialog(window);
        await dialog(window).getByPlaceholder("Search image files…").fill("logo");
        await dialog(window).getByRole("button", { name: "favicon.svg" }).waitFor({ state: "hidden" });
      },
    },
    {
      id: "settings-projects-icon-file-dialog-no-match",
      rows: "SP-PR-54",
      place: cogwork,
      reach: async (window) => {
        await openFileDialog(window);
        await dialog(window).getByPlaceholder("Search image files…").fill("zebra");
        await dialog(window).getByRole("button", { name: "favicon.svg" }).waitFor({ state: "hidden" });
      },
    },
    {
      id: "settings-projects-icon-saved-file",
      rows: "SP-PR-11, SP-PR-13, SP-PR-53",
      place: cogwork,
      reach: pickFile,
    },
    {
      id: "settings-projects-icon-reset-tooltip",
      rows: "SP-PR-14",
      place: cogwork,
      reach: async (window) => {
        await pickFile(window);
        await resetButton(window).hover();
        await window.getByText("Reset to default", { exact: true }).waitFor();
      },
    },
  ],
});

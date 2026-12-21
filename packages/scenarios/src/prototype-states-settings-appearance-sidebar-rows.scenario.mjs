// PROTOTYPE — throwaway. The states of the dialog "Sidebar thread rows" of the Appearance page of the
// Settings pages prototype (wayfinder ticket #1739). Delete this file with the settings-prototype files.
// The window is 1200 high, because the dialog is higher than a window of 1000 and scrolls there.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=appearance";

const rowTitle = (window) => window.getByRole("heading", { name: "Sidebar thread rows", level: 3 });
const dialog = (window) => window.getByRole("dialog", { name: "Sidebar thread rows" });
const lane = (window, name) => dialog(window).getByRole("group", { name, exact: true });
const chip = (window, name) => dialog(window).getByRole("button", { name: `Move ${name}`, exact: true });
const spacer = (window, laneName) => lane(window, laneName).getByRole("button", { name: "Move Spacer" });
const widthHandle = (window) => dialog(window).getByRole("button", { name: "Preview width" });
const preview = (window) => widthHandle(window).locator("..");
const formItem = (window, name) => window.getByRole("menuitemradio", { name, exact: true });

const openDialog = async (window) => {
  await rowTitle(window).scrollIntoViewIfNeeded();
  await window.getByRole("button", { name: "Customize", exact: true }).click();
  await dialog(window).waitFor();
};

const pressTimes = async (locator, key, times) => {
  for (const _ of Array.from({ length: times })) await locator.press(key);
};

// A chip that moves to a different line loses the focus. The dialog then takes the focus, also from
// a chip that got the focus in the same frame, and a key then goes to the dialog. So a chip gets a
// key only after it kept the focus for one frame.
const moveChip = async (window, locator, key) => {
  await expect(async () => {
    await locator.focus();
    await window.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    await expect(locator).toBeFocused({ timeout: 100 });
  }).toPass();
  await window.keyboard.press(key);
};

const openFormMenu = async (window, name) => {
  await dialog(window)
    .getByRole("button", { name: `Show ${name} as`, exact: true })
    .click();
  await window.getByRole("menu", { name: `Show ${name} as` }).waitFor();
};

const chooseForm = async (window, name, form) => {
  await openFormMenu(window, name);
  await formItem(window, form).click();
  await dialog(window).getByRole("heading").click({ force: true });
  await window.getByRole("menu").waitFor({ state: "hidden" });
  await expect(chip(window, name)).toContainText(form);
};

const showBranch = async (window) => {
  await moveChip(window, chip(window, "Branch and worktree"), "ArrowUp");
  await dialog(window).getByText("Drop an item here to hide it.").waitFor();
};

const addSpacer = async (window) => {
  await dialog(window).getByRole("button", { name: "Spacer", exact: true }).click();
  await dialog(window).getByRole("button", { name: "Reset", disabled: false }).waitFor();
};

const inDialog = (act) => async (window) => {
  await openDialog(window);
  await act(window);
};

prototypeStatesScenario({
  title: "Each state of the dialog Sidebar thread rows of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1200 },
  ready: (window) => window.getByRole("heading", { name: "Appearance", level: 1 }),
  states: [
    {
      id: "settings-appearance-sidebar-rows-dialog",
      rows: "SP-AP-70 to SP-AP-77, SP-AP-79, SP-AP-80, SP-AP-82 to SP-AP-88, SP-AP-90 to SP-AP-101, SP-AP-116 to SP-AP-122",
      place,
      reach: openDialog,
    },
    {
      id: "settings-appearance-sidebar-rows-sample-selected",
      rows: "SP-AP-78",
      place,
      reach: inDialog(async (window) => {
        await dialog(window).getByRole("button", { name: "docs 2m Rename the settings sections" }).click();
        await dialog(window).getByRole("button", { name: "docs 2m", pressed: true }).waitFor();
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-samples-moved",
      rows: "SP-AP-75",
      place,
      reach: inDialog(async (window) => {
        await dialog(window).getByRole("button", { name: "Randomize", exact: true }).click();
        await expect(dialog(window).getByRole("button").nth(1)).toContainText("Rename the settings sections");
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-preview-minimum-width",
      rows: "SP-AP-76, SP-AP-80, SP-AP-81",
      place,
      reach: inDialog(async (window) => {
        await pressTimes(widthHandle(window), "ArrowLeft", 4);
        await expect(preview(window)).toHaveCSS("width", "208px");
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-preview-maximum-width",
      rows: "SP-AP-76, SP-AP-81",
      place,
      reach: inDialog(async (window) => {
        await pressTimes(widthHandle(window), "ArrowRight", 30);
        await expect(preview(window)).not.toHaveCSS("width", "256px");
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-spacer-added",
      rows: "SP-AP-84, SP-AP-101, SP-AP-121",
      place,
      reach: inDialog(addSpacer),
    },
    {
      id: "settings-appearance-sidebar-rows-spacer-removed",
      rows: "SP-AP-80, SP-AP-101, SP-AP-107, SP-AP-109",
      place,
      reach: inDialog(async (window) => {
        await moveChip(window, spacer(window, "Top"), "ArrowDown");
        await moveChip(window, spacer(window, "Middle"), "ArrowDown");
        await moveChip(window, spacer(window, "Bottom").nth(1), "ArrowDown");
        await expect(chip(window, "Spacer")).toHaveCount(1);
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-chip-hover",
      rows: "SP-AP-90, SP-AP-102",
      place,
      reach: inDialog(async (window) => {
        await chip(window, "Pull request").hover();
        await expect(window.getByText("Pull request", { exact: true })).toHaveCount(2);
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-chip-focus",
      rows: "SP-AP-90, SP-AP-102",
      place,
      reach: inDialog(async (window) => {
        await dialog(window).getByRole("button", { name: "Spacer", exact: true }).focus();
        await window.keyboard.press("Tab");
        await expect(window.getByText("Project icon", { exact: true })).toHaveCount(2);
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-title-form-menu",
      rows: "SP-AP-91, SP-AP-110 to SP-AP-113",
      place,
      reach: inDialog((window) => openFormMenu(window, "Thread title")),
    },
    {
      id: "settings-appearance-sidebar-rows-branch-form-menu",
      rows: "SP-AP-94, SP-AP-110, SP-AP-111, SP-AP-114, SP-AP-115",
      place,
      reach: inDialog((window) => openFormMenu(window, "Branch and worktree")),
    },
    {
      id: "settings-appearance-sidebar-rows-title-wrapped",
      rows: "SP-AP-80, SP-AP-91, SP-AP-113",
      place,
      reach: inDialog((window) => chooseForm(window, "Thread title", "Wrap to two lines")),
    },
    {
      id: "settings-appearance-sidebar-rows-branch-shown",
      rows: "SP-AP-80, SP-AP-89, SP-AP-94, SP-AP-109, SP-AP-114",
      place,
      reach: inDialog(showBranch),
    },
    {
      id: "settings-appearance-sidebar-rows-branch-icon-only",
      rows: "SP-AP-80, SP-AP-94, SP-AP-115",
      place,
      reach: inDialog(async (window) => {
        await showBranch(window);
        await chooseForm(window, "Branch and worktree", "Icon only");
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-time-hidden",
      rows: "SP-AP-88, SP-AP-109, SP-AP-116",
      place,
      reach: inDialog(async (window) => {
        await moveChip(window, chip(window, "Time and status"), "ArrowDown");
        await moveChip(window, chip(window, "Time and status"), "ArrowDown");
        await moveChip(window, chip(window, "Time and status"), "ArrowDown");
        await lane(window, "Hidden").getByRole("button", { name: "Move Time and status" }).waitFor();
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-same-height",
      rows: "SP-AP-79, SP-AP-119, SP-AP-120",
      place,
      reach: inDialog(async (window) => {
        await dialog(window).getByText("Same height", { exact: true }).click();
        await dialog(window).getByRole("radio", { name: "Same height", checked: true }).waitFor();
      }),
    },
    {
      id: "settings-appearance-sidebar-rows-dialog-narrow",
      rows: "SP-AP-70, SP-AP-85, SP-AP-120",
      place,
      viewport: { width: 600, height: 1200 },
      reach: openDialog,
    },
    {
      id: "settings-appearance-sidebar-rows-changed",
      rows: "SP-AP-53 to SP-AP-55, SP-AP-122",
      place,
      reach: inDialog(async (window) => {
        await addSpacer(window);
        await dialog(window).getByRole("button", { name: "Done", exact: true }).click();
        await rowTitle(window).hover();
        await window.getByRole("button", { name: "Reset sidebar thread rows to default" }).waitFor();
      }),
    },
    // This state is the last one: the mouse button stays down after it.
    {
      id: "settings-appearance-sidebar-rows-title-dragged",
      rows: "SP-AP-103, SP-AP-106",
      place,
      reach: inDialog(async (window) => {
        await chip(window, "Thread title").hover();
        await window.mouse.down();
        await lane(window, "Bottom").hover();
        await expect(lane(window, "Hidden").locator("div").first()).toHaveCSS("opacity", "0.5");
      }),
    },
  ],
});

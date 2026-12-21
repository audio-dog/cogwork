// PROTOTYPE — throwaway. The states of the controls, the menu and the undo notice of a thread row of
// the chat home layout prototype (wayfinder ticket #1535). Delete this file with the
// layout-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/layout-prototype";

const pointerToMainView = (window) => window.mouse.move(700, 200);
const closeMenu = (window) => window.mouse.click(700, 200);

const rowButton = (window, title) => window.getByRole("button", { name: new RegExp(title) });
const rowControl = (window, name) => window.getByRole("button", { name });
const menuItem = (window, name) => window.getByRole("menuitem", { name });
const openShelf = (window, label) =>
  window.getByRole("button", { name: new RegExp(`^${label} \\d`) }).click();

const showRowControls = async (window, title, control) => {
  await rowButton(window, title).hover();
  await rowControl(window, control).hover();
  await rowControl(window, control).waitFor();
};

const openRowMenu = async (window, title, item) => {
  await rowButton(window, title).click({ button: "right" });
  await menuItem(window, item).waitFor();
};

const openSubmenu = async (window, trigger, item) => {
  await menuItem(window, trigger).hover();
  await menuItem(window, item).waitFor();
};

const showUndoNotice = async (window) => {
  await pointerToMainView(window);
  await window.getByRole("button", { name: "Undo" }).waitFor();
};

const showUndoNoticeAndShelf = async (window, label, lastRow) => {
  await openShelf(window, label);
  await rowButton(window, lastRow).scrollIntoViewIfNeeded();
  await showUndoNotice(window);
};

const tabTo = async (window, target) => {
  while (!(await target.evaluate((element) => element === document.activeElement))) {
    await window.keyboard.press("Tab");
  }
};

prototypeStatesScenario({
  title: "Each state of the controls of a thread row of the chat home layout prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "New thread", exact: true }),
  states: [
    {
      id: "chat-home-row-controls",
      rows: "LP-68 to LP-70, LP-74",
      place,
      reach: (window) => showRowControls(window, "Cursor Publish Tool", "Settle thread"),
    },
    {
      id: "chat-home-row-keyboard-focus",
      rows: "LP-12, LP-69",
      place,
      reach: async (window) => {
        await window.getByRole("searchbox", { name: "Search threads" }).click();
        await pointerToMainView(window);
        await tabTo(window, rowButton(window, "Chat Home Layout"));
        await expect(rowControl(window, "Settle thread")).toBeVisible();
      },
    },
    {
      id: "chat-home-row-snooze-menu",
      rows: "LP-69, LP-72",
      place,
      reach: async (window) => {
        await rowButton(window, "Cursor Publish Tool").hover();
        await rowControl(window, "Snooze thread").click();
        await menuItem(window, /In 1 hour/).waitFor();
      },
    },
    {
      id: "chat-home-working-row-hover",
      rows: "LP-54, LP-70",
      place,
      reach: async (window) => {
        await openShelf(window, "Working");
        await rowButton(window, "Steer Scenario").hover();
        await window.getByText("GPT-5.6", { exact: true }).waitFor();
      },
    },
    {
      id: "chat-home-snoozed-row-controls",
      rows: "LP-71",
      place,
      reach: async (window) => {
        await openShelf(window, "Snoozed");
        await showRowControls(window, "Drizzle Update", "Wake thread now");
      },
    },
    {
      id: "chat-home-settled-row-controls",
      rows: "LP-71",
      place,
      reach: async (window) => {
        await openShelf(window, "Settled");
        await showRowControls(window, "ADR 0055 Wording", "Un-settle thread");
      },
    },
    {
      id: "chat-home-folder-row-controls",
      rows: "LP-68, LP-70",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: "View", exact: true }).click();
        await window.getByRole("menuitemradio", { name: "Project" }).click();
        await closeMenu(window);
        await showRowControls(window, "Flaky Banner Scenario", "Settle thread");
      },
    },
    {
      id: "chat-home-pinned-row-unpin-hover",
      rows: "LP-73",
      place,
      reach: async (window) => {
        await rowControl(window, "Unpin thread").hover();
        await window.getByText("Unpin thread", { exact: true }).waitFor();
      },
    },
    {
      id: "chat-home-row-menu",
      rows: "LP-75 to LP-82, LP-84 to LP-88",
      place,
      reach: (window) => openRowMenu(window, "Cursor Publish Tool", "Delete"),
    },
    {
      id: "chat-home-row-menu-snooze-submenu",
      rows: "LP-78",
      place,
      reach: async (window) => {
        await openRowMenu(window, "Cursor Publish Tool", "Snooze");
        await openSubmenu(window, "Snooze", /In 1 hour/);
      },
    },
    {
      id: "chat-home-row-menu-copy-submenu",
      rows: "LP-84",
      place,
      reach: async (window) => {
        await openRowMenu(window, "Cursor Publish Tool", "Copy");
        await openSubmenu(window, "Copy", "Thread ID");
      },
    },
    {
      id: "chat-home-row-menu-pinned-working-thread",
      rows: "LP-76, LP-81, LP-86",
      place,
      reach: (window) => openRowMenu(window, "Chat Home Layout", "Unpin thread"),
    },
    {
      id: "chat-home-row-menu-snoozed-thread",
      rows: "LP-78",
      place,
      reach: async (window) => {
        await openShelf(window, "Snoozed");
        await openRowMenu(window, "Drizzle Update", "Wake thread");
      },
    },
    {
      id: "chat-home-row-menu-settled-thread-no-project",
      rows: "LP-77, LP-83, LP-84",
      place,
      reach: async (window) => {
        await openShelf(window, "Settled");
        await openRowMenu(window, "Linear Key Regex", "Turn into project");
      },
    },
    {
      id: "chat-home-row-menu-project-in-scope",
      rows: "LP-82",
      place,
      reach: async (window) => {
        await window.getByRole("combobox", { name: /^Projects/ }).click();
        await window.getByRole("option", { name: "cogwork" }).click();
        await openRowMenu(window, "Cursor Publish Tool", "Show all projects");
      },
    },
    {
      id: "chat-home-undo-notice-settled",
      rows: "LP-52, LP-91, LP-94",
      place,
      reach: async (window) => {
        await rowButton(window, "Reply Formatting").hover();
        await rowControl(window, "Settle thread").click();
        await showUndoNoticeAndShelf(window, "Settled", "Data Folder Sort");
      },
    },
    {
      id: "chat-home-undo-notice-snoozed",
      rows: "LP-52, LP-91",
      place,
      reach: async (window) => {
        await rowButton(window, "Reply Formatting").hover();
        await rowControl(window, "Snooze thread").click();
        await menuItem(window, /Tomorrow/).click();
        await showUndoNoticeAndShelf(window, "Snoozed", "Drizzle Update");
      },
    },
    {
      id: "chat-home-undo-notice-unpinned",
      rows: "LP-33, LP-73, LP-91",
      place,
      reach: async (window) => {
        await rowControl(window, "Unpin thread").click();
        await showUndoNoticeAndShelf(window, "Working", "Welcome Card Order");
      },
    },
    {
      id: "chat-home-undo-notice-open-thread-archived",
      rows: "LP-86, LP-90, LP-91",
      place,
      reach: async (window) => {
        await rowButton(window, "Lint Rule Pack main").click();
        await rowButton(window, "Lint Rule Pack main").click({ button: "right" });
        await menuItem(window, "Archive thread").click();
        await showUndoNotice(window);
      },
    },
  ],
});

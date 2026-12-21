// PROTOTYPE — throwaway. The states of the header and the details card of the open thread of the chat
// home layout prototype (wayfinder ticket #1535).
// Delete this file with the layout-prototype files.

import { inThread, place, ready, viewport } from "./prototype-states-chat-thread.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const layout = "Chat Home Layout";

const button = (window, name) => window.getByRole("button", { name });
const title = (window) => button(window, `Thread actions for ${layout}`);
const titleField = (window) => window.getByRole("textbox", { name: "Thread title" });
const card = (window) => window.getByRole("complementary", { name: "Thread details" });

const openCard = async (window) => {
  await button(window, "Toggle thread details").click();
  await card(window).waitFor();
};

const openItemsMenu = async (window) => {
  await card(window).click({ button: "right", position: { x: 20, y: 20 } });
  await window.getByRole("menuitem", { name: "Reset to default" }).waitFor();
};

const showEachItem = async (window) => {
  await openItemsMenu(window);
  for (const item of ["Agent tasks", "Usage limits", "Context window"])
    await window.getByRole("menuitemcheckbox", { name: item }).click();
  await window.keyboard.press("Escape");
  await window.getByRole("region", { name: "Context window" }).waitFor();
};

const startRename = async (window) => {
  await title(window).dblclick();
  await titleField(window).waitFor();
};

const details = (id, rows, thread, steps, options) => ({
  id,
  rows,
  place,
  reach: inThread(
    thread,
    async (window) => {
      await openCard(window);
      await steps?.(window);
    },
    options,
  ),
});

prototypeStatesScenario({
  title:
    "Each state of the header and the details card of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "chat-thread-title-hover",
      rows: "LP-292",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await title(window).hover();
          await title(window).waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-title-menu",
      rows: "LP-292",
      place,
      reach: inThread(layout, async (window) => {
        await title(window).click();
        await window.getByRole("menuitem", { name: "Find in thread" }).waitFor();
      }),
    },
    {
      id: "chat-thread-title-rename",
      rows: "LP-292",
      place,
      reach: inThread(layout, startRename),
    },
    {
      id: "chat-thread-title-empty-warning",
      rows: "LP-292",
      place,
      reach: inThread(layout, async (window) => {
        await startRename(window);
        await titleField(window).fill("");
        await titleField(window).press("Enter");
        await window.getByText("Thread title cannot be empty").waitFor();
      }),
    },
    details("chat-thread-details-card", "LP-293, LP-294", layout),
    details("chat-thread-details-choose-editor-menu", "LP-293", layout, async (window) => {
      await button(window, "Choose editor").click();
      await window.getByRole("menu").waitFor();
    }),
    details("chat-thread-details-items-menu", "LP-293", layout, openItemsMenu),
    details("chat-thread-details-all-items", "LP-293", layout, showEachItem),
    details("chat-thread-details-previous-agents", "LP-294", layout, async (window) => {
      await button(window, /^Previous agents/).click();
      await card(window).getByText("Check MessageScroller anchoring").waitFor();
    }),
    details(
      "chat-thread-details-lineage-running",
      "LP-294",
      "Electron Cache Bisect",
      (window) =>
        card(window)
          .getByRole("button", { name: /^Stop subagent/ })
          .waitFor(),
      { under: "Working" },
    ),
    details("chat-thread-details-lineage-parent", "LP-294", "Minimap Left Side", (window) =>
      card(window)
        .getByRole("button", { name: /^Chat Home Layout/ })
        .waitFor(),
    ),
  ],
});

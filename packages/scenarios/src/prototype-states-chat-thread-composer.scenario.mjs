// PROTOTYPE — throwaway. The states of the composer of the open thread of the chat home layout
// prototype (wayfinder ticket #1535): its primary button, its queue, the model picker, the
// Permission modes, and the compact toggle.
// Delete this file with the layout-prototype files.

import {
  inThread,
  place,
  prompt,
  queue,
  ready,
  scrollTo,
  send,
  viewport,
} from "./prototype-states-chat-thread.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const layout = "Chat Home Layout";
const formatting = "Reply Formatting";
const fork = "Minimap Left Side";
const cursor = "Cursor Publish Tool";
const draft = "Put the minimap on the left edge.";

const button = (window, name) => window.getByRole("button", { name });
const click = (window, name) => button(window, name).click();

const startTurn = async (window) => {
  await send(window, formatting, "Fold the work log by default.");
  await button(window, "Stop generation").waitFor();
};

const queueMessages = async (window, count) => {
  await startTurn(window);
  for (const text of [
    "Keep the last reply in view.",
    "Keep the plan card in view.",
    "Add the minimap.",
    "Run the typecheck.",
  ].slice(0, count))
    await queue(window, formatting, text);
  await window.getByRole("region", { name: `${count} queued messages` }).waitFor();
};

const favorites = (window) => window.getByRole("button", { name: "Favorites", exact: true });

const openModelPicker = async (window) => {
  await click(window, "Opus 5, Medium");
  await window.getByRole("combobox", { name: "Search models" }).waitFor();
};

const openPickerPermissions = async (window) => {
  await openModelPicker(window);
  await click(window, "Permissions: Supervised");
  await window.getByRole("group", { name: "Permissions" }).waitFor();
};

prototypeStatesScenario({
  title:
    "Each state of the composer of the open thread of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "chat-thread-composer-draft",
      rows: "LP-278, LP-279, LP-280, LP-281",
      place,
      reach: inThread(layout, async (window) => {
        await prompt(window, layout).fill(draft);
        await window.getByRole("button", { name: "Submit message", disabled: false }).waitFor();
      }),
    },
    {
      id: "chat-thread-composer-history-recall",
      rows: "LP-289",
      place,
      reach: inThread(layout, async (window) => {
        await prompt(window, layout).press("ArrowUp");
        await window.getByRole("button", { name: "Submit message", disabled: false }).waitFor();
      }),
    },
    {
      id: "chat-thread-composer-stop-tooltip",
      rows: "LP-281",
      place,
      reach: inThread(
        formatting,
        async (window) => {
          await startTurn(window);
          await button(window, "Stop generation").hover();
          await window.getByText("Interrupt", { exact: true }).waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-composer-steer-tooltip",
      rows: "LP-281, LP-282",
      place,
      reach: inThread(
        formatting,
        async (window) => {
          await startTurn(window);
          await prompt(window, formatting).fill(draft);
          await button(window, "Steer message").hover();
          await window.getByText(/^Click to steer/).waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-queue",
      rows: "LP-283",
      place,
      reach: inThread(formatting, (window) => queueMessages(window, 2)),
    },
    {
      id: "chat-thread-queue-folded",
      rows: "LP-283",
      place,
      reach: inThread(formatting, async (window) => {
        await queueMessages(window, 4);
        await button(window, "Show all 4 queued").waitFor();
      }),
    },
    {
      id: "chat-thread-queue-show-all",
      rows: "LP-283",
      place,
      reach: inThread(formatting, async (window) => {
        await queueMessages(window, 4);
        await click(window, "Show all 4 queued");
        await button(window, "Show fewer").waitFor();
      }),
    },
    {
      id: "chat-thread-queue-editing",
      rows: "LP-283",
      place,
      reach: inThread(formatting, async (window) => {
        await queueMessages(window, 2);
        await button(window, "Edit queued message").first().click();
        await button(window, "Update queued message").waitFor();
      }),
    },
    {
      id: "chat-thread-scroll-to-end-queued",
      rows: "LP-203",
      place,
      reach: inThread(formatting, async (window) => {
        await queueMessages(window, 2);
        await scrollTo(window, window.getByRole("heading", { name: "Timeline polish: what changed" }));
        await button(window, /^Scroll to end · 2 queued/).waitFor();
      }),
    },
    {
      id: "chat-thread-model-picker",
      rows: "LP-284",
      place,
      reach: inThread(layout, openModelPicker),
    },
    {
      id: "chat-thread-model-picker-favorites",
      rows: "LP-284",
      place,
      reach: inThread(layout, async (window) => {
        await openModelPicker(window);
        await favorites(window).click();
        await window.getByRole("button", { name: "Favorites", exact: true, pressed: true }).waitFor();
      }),
    },
    {
      id: "chat-thread-model-picker-favorites-empty",
      rows: "LP-284",
      place,
      reach: inThread(layout, async (window) => {
        await openModelPicker(window);
        await favorites(window).click();
        await button(window, "Remove from favorites").first().click();
        await click(window, "Remove from favorites");
        await window.getByText("No favorites yet").waitFor();
      }),
    },
    {
      id: "chat-thread-model-picker-search",
      rows: "LP-284",
      place,
      reach: inThread(layout, async (window) => {
        await openModelPicker(window);
        await window.getByRole("combobox", { name: "Search models" }).fill("5.");
        await window.getByRole("option", { name: /^GPT-5\.6 mini/ }).waitFor();
      }),
    },
    {
      id: "chat-thread-model-picker-search-no-match",
      rows: "LP-284",
      place,
      reach: inThread(layout, async (window) => {
        await openModelPicker(window);
        await window.getByRole("combobox", { name: "Search models" }).fill("no such model");
        await window.getByText("No models found").waitFor();
      }),
    },
    {
      id: "chat-thread-model-picker-other-harness",
      rows: "LP-284",
      place,
      reach: inThread(layout, async (window) => {
        await openModelPicker(window);
        await click(window, "Codex");
        await window.getByRole("option", { name: /^GPT-5\.6 mini/ }).waitFor();
      }),
    },
    {
      id: "chat-thread-model-picker-no-effort-levels",
      rows: "LP-284",
      place,
      reach: inThread(cursor, async (window) => {
        await click(window, "Composer 2.5");
        await window.getByText("No effort levels").waitFor();
      }),
    },
    {
      id: "chat-thread-model-picker-permissions",
      rows: "LP-284, LP-285",
      place,
      reach: inThread(layout, openPickerPermissions),
    },
    {
      id: "chat-thread-permission-chip",
      rows: "LP-280, LP-285",
      place,
      reach: inThread(layout, async (window) => {
        await openPickerPermissions(window);
        await click(window, "Auto-accept edits");
        await window.keyboard.press("Escape");
        await window.getByRole("combobox", { name: "Search models" }).waitFor({ state: "hidden" });
        await button(window, "Permissions: Auto-accept edits").waitFor();
      }),
    },
    {
      id: "chat-thread-permission-chip-popover",
      rows: "LP-285",
      place,
      reach: inThread(cursor, async (window) => {
        await click(window, "Permissions: Full access");
        await window.getByRole("group", { name: "Permissions" }).waitFor();
      }),
    },
    {
      id: "chat-thread-permission-mode-not-supported",
      rows: "LP-285",
      place,
      reach: inThread(
        cursor,
        async (window) => {
          await click(window, "Permissions: Full access");
          // A forced hover does not wait for the popover to stop, so a hover that waits goes first.
          await button(window, "Auto-accept edits").hover();
          await button(window, "Supervised").hover({ force: true });
          await window.getByText("Cursor doesn't support approvals yet.").waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-compact-and-send",
      rows: "LP-288",
      place,
      reach: inThread(
        fork,
        async (window) => {
          await click(window, "Compact 214k tokens of history before sending");
          await prompt(window, fork).fill(draft);
          await button(window, "Compact and send").hover();
          await window.getByText("Summarize 214k tokens of history, then send").waitFor();
        },
        { pointerStays: true },
      ),
    },
  ],
});

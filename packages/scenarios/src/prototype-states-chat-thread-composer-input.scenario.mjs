// PROTOTYPE — throwaway. The states of what a person puts in the composer of the open thread of the
// chat home layout prototype (wayfinder ticket #1535): the `@`, `$` and `/` menus, the chips, and the
// attachments.
// Delete this file with the layout-prototype files.

import { inThread, place, prompt, ready, viewport } from "./prototype-states-chat-thread.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const layout = "Chat Home Layout";
const lastReply = /^The View menu now has a Worktree grouping/;
const button = (window, name) => window.getByRole("button", { name });

const openMenu = async (window, text, list) => {
  await prompt(window, layout).fill(text);
  await window.getByRole("list", { name: list }).waitFor();
};

// After a pick the composer puts the caret back in the next frame. Text that comes before that frame
// gets the caret at its start, and the menu of that text does not open.
const pick = async (window, text, item, chip) => {
  await prompt(window, layout).fill(text);
  await button(window, item).click();
  await button(window, `Remove ${chip}`).waitFor();
  await window.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
};

const cite = async (window) => {
  await window.getByText(lastReply).dblclick();
  await button(window, "Cite selection in composer").click();
  await button(window, "Add comment to citation").waitFor();
};

const menu = (id, text, list) => ({
  id,
  rows: "LP-289",
  place,
  reach: inThread(layout, (window) => openMenu(window, text, list)),
});

prototypeStatesScenario({
  title: "Each state of the input of the composer of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    menu("chat-thread-composer-at-menu", "@", "Files and folders"),
    menu("chat-thread-composer-skill-menu", "$", "Skills"),
    menu("chat-thread-composer-slash-menu", "/", "Commands"),
    {
      id: "chat-thread-composer-menu-no-match",
      rows: "LP-289",
      place,
      reach: inThread(layout, async (window) => {
        await prompt(window, layout).fill("/no-such-command");
        await window.getByText("No matching command.").waitFor();
      }),
    },
    {
      id: "chat-thread-composer-context-chips",
      rows: "LP-289, LP-290",
      place,
      reach: inThread(layout, async (window) => {
        await pick(window, "@", /^layout-prototype-composer\.tsx/, "layout-prototype-composer.tsx");
        await pick(window, "@Mini", /^Minimap Left Side cogwork/, "Minimap Left Side");
        await pick(window, "$", /^code-review/, "code-review");
      }),
    },
    {
      id: "chat-thread-composer-citation-chip",
      rows: "LP-239, LP-290",
      place,
      reach: inThread(layout, cite),
    },
    {
      id: "chat-thread-composer-citation-comment",
      rows: "LP-290",
      place,
      reach: inThread(layout, async (window) => {
        await cite(window);
        await button(window, "Add comment to citation").click();
        await window.getByRole("textbox", { name: "Comment on selected text" }).waitFor();
      }),
    },
    {
      id: "chat-thread-composer-thread-chip-dropped",
      rows: "LP-291",
      place,
      reach: inThread(layout, async (window) => {
        await button(window, /Flaky Banner Scenario/)
          .first()
          .dragTo(prompt(window, layout));
        await button(window, "Remove Flaky Banner Scenario").waitFor();
      }),
    },
    {
      id: "chat-thread-composer-attachments",
      rows: "LP-286",
      place,
      reach: inThread(layout, async (window) => {
        const chooser = window.waitForEvent("filechooser");
        await button(window, "Attach files").click();
        await (
          await chooser
        ).setFiles([
          { name: "row-spacing.md", mimeType: "text/markdown", buffer: Buffer.from("28px") },
          { name: "sidebar-rows.css", mimeType: "text/css", buffer: Buffer.from("28px") },
        ]);
        await button(window, "Remove sidebar-rows.css").waitFor();
      }),
    },
    {
      id: "chat-thread-composer-file-drag-over",
      rows: "LP-286",
      place,
      reach: inThread(layout, async (window) => {
        const dataTransfer = await window.evaluateHandle(() => {
          const transfer = new DataTransfer();
          transfer.items.add(new File(["28px"], "row-spacing.md", { type: "text/markdown" }));
          return transfer;
        });
        await prompt(window, layout).dispatchEvent("dragover", { dataTransfer });
        await window.locator("[data-file-drag-over]").waitFor();
      }),
    },
  ],
});

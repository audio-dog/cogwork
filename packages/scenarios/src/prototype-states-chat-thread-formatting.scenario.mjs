// PROTOTYPE — throwaway. The states of the formatting in a reply of the open thread of the chat home
// layout prototype (wayfinder ticket #1535). The thread "Reply Formatting" has each format in one reply.
// Delete this file with the layout-prototype files.

import { inThread, place, ready, scrollTo, viewport } from "./prototype-states-chat-thread.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const formatting = "Reply Formatting";
const image = "The timeline with a folded turn";

const button = (window, name) => window.getByRole("button", { name });
const heading = (window, name) => window.getByRole("heading", { name });
const diagram = (window) => button(window, "Expand diagram");

const inReply = (steps, options) => inThread(formatting, steps, options);

const at = (target) => inReply((window) => scrollTo(window, target(window)));

const openDetails = async (window) => {
  await scrollTo(window, button(window, "Files that changed"));
  await button(window, "Files that changed").click();
  await button(window, "layout-prototype-chat.ts").last().waitFor();
};

const openLightbox = async (window) => {
  await button(window, `Preview ${image}`).click();
  await window.getByRole("dialog", { name: "Expanded image preview" }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the formatting of a reply of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "chat-thread-formatting-text-and-lists",
      rows: "LP-243, LP-251, LP-253",
      place,
      reach: at((window) => heading(window, "Timeline polish: what changed")),
    },
    {
      id: "chat-thread-formatting-task-list-and-quote",
      rows: "LP-243, LP-244",
      place,
      reach: at((window) => heading(window, "Before you merge")),
    },
    {
      id: "chat-thread-formatting-callouts",
      rows: "LP-244, LP-245",
      place,
      reach: at((window) => window.getByRole("note").filter({ hasText: "Warning" })),
    },
    {
      id: "chat-thread-formatting-code-blocks",
      rows: "LP-245",
      place,
      reach: at((window) => window.getByText("The change to the work log:")),
    },
    {
      id: "chat-thread-formatting-shell-and-markdown-fences",
      rows: "LP-245",
      place,
      reach: at((window) => button(window, "Run in terminal")),
    },
    {
      id: "chat-thread-formatting-code-wrapped",
      rows: "LP-245",
      place,
      reach: inReply(async (window) => {
        await scrollTo(window, button(window, "Run in terminal"));
        await button(window, "Wrap lines").nth(5).click();
        await button(window, "Disable line wrap").waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-markdown-fence-rendered",
      rows: "LP-245",
      place,
      reach: inReply(async (window) => {
        await scrollTo(window, button(window, "Run in terminal"));
        await button(window, "Show rendered markdown").click();
        await button(window, "Show markdown source").waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-diagram-table-math",
      rows: "LP-246, LP-248",
      place,
      reach: at((window) => heading(window, "Measurements")),
    },
    {
      id: "chat-thread-formatting-diagram-code",
      rows: "LP-248",
      place,
      reach: inReply(async (window) => {
        await scrollTo(window, diagram(window));
        await button(window, "Show code").click();
        await button(window, "Show diagram").waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-diagram-expanded",
      rows: "LP-248",
      place,
      reach: inReply(async (window) => {
        await scrollTo(window, diagram(window));
        await diagram(window).click();
        await window.getByRole("dialog", { name: "Expanded image preview" }).waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-table-copy-menu",
      rows: "LP-246",
      place,
      reach: inReply(async (window) => {
        await scrollTo(window, button(window, "Copy table"));
        await button(window, "Copy table").click();
        await window.getByRole("menuitem", { name: "Copy as PNG" }).waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-details-open",
      rows: "LP-247, LP-249",
      place,
      reach: inReply(openDetails),
    },
    {
      id: "chat-thread-formatting-links-and-footnotes",
      rows: "LP-243, LP-249, LP-250, LP-252",
      place,
      reach: inReply(),
    },
    {
      id: "chat-thread-formatting-image-lightbox",
      rows: "LP-249",
      place,
      reach: inReply(openLightbox),
    },
    {
      id: "chat-thread-formatting-image-zoomed",
      rows: "LP-249",
      place,
      reach: inReply(async (window) => {
        await openLightbox(window);
        await button(window, `${image}, zoomable image`).click();
        await button(window, `${image}, zoomable image`).waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-link-hover",
      rows: "LP-250",
      place,
      reach: inReply(
        async (window) => {
          await window.getByRole("link", { name: "t3code on GitHub" }).hover();
          await window.getByRole("link", { name: "t3code on GitHub" }).waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-formatting-link-menu",
      rows: "LP-250",
      place,
      reach: inReply(async (window) => {
        await window.getByRole("link", { name: "t3code on GitHub" }).click({ button: "right" });
        await window.getByRole("menuitem", { name: "Copy Link" }).waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-file-chip-menu",
      rows: "LP-251",
      place,
      reach: inReply(async (window) => {
        await button(window, "README.md").click({ button: "right" });
        await window.getByRole("menuitem", { name: "Copy full path" }).waitFor();
      }),
    },
    {
      id: "chat-thread-formatting-thread-unavailable-tooltip",
      rows: "LP-252",
      place,
      reach: inReply(
        async (window) => {
          await window.getByLabel("Unavailable context, the archived spike").hover();
          await window.getByText("Thread no longer available").waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-formatting-skill-popover",
      rows: "LP-253",
      place,
      reach: inReply(async (window) => {
        await scrollTo(window, button(window, "Skill review-pr"));
        await button(window, "Skill review-pr").click();
        await window.getByText("No description is available for this skill.").waitFor();
      }),
    },
  ],
});

// PROTOTYPE — throwaway. The states of the messages of the person and the replies of the agent in the
// open thread of the chat home layout prototype (wayfinder ticket #1535).
// Delete this file with the layout-prototype files.

import { expect } from "./cogwork.mjs";
import {
  inThread,
  loadEarlierTurns,
  loaded,
  place,
  queue,
  ready,
  scrollTo,
  send,
  viewport,
} from "./prototype-states-chat-thread.mjs";
import { prototypeStatesScenario, whileTimersWait } from "./prototype-states.mjs";

const layout = "Chat Home Layout";
const formatting = "Reply Formatting";
const lastMessage = "Show worktree groups in the sidebar too.";
const lastReply = /^The View menu now has a Worktree grouping/;
const cutOffReply = /^I'll change the lane to 48rem/;
const trigger = /^Morning summary · Each weekday at 09:00/;
const longMessage = Array.from(
  { length: 16 },
  (_, step) => `Step ${step + 1}: compare the row spacing of the sidebar with t3code.`,
).join("\n\n");

const button = (window, name) => window.getByRole("button", { name });
const click = (window, name) => button(window, name).click();

const htmlRender = (window) => window.getByTitle("Fold states").first();
const htmlRenderPage = (frame) => frame.contentFrame().getByText("You stopped after 41s");

// `scrollIntoViewIfNeeded` does nothing when the target shows already, so the place of the target
// in the picture depended on the moment of the call. This puts the target in the middle each time.
const toMiddle = (target) => target.evaluate((element) => element.scrollIntoView({ block: "center" }));

const showAttachments = async (window) => {
  await loadEarlierTurns(window);
  const preview = button(window, "Preview Image");
  await scrollTo(window, preview);
  await loaded(window.getByRole("img", { name: "Image", exact: true }));
  await toMiddle(preview);
};

const openPlanActions = async (window) => {
  await scrollTo(window, button(window, "Plan actions"));
  await click(window, "Plan actions");
};

const openFullScreen = async (window) => {
  await scrollTo(window, htmlRender(window));
  await htmlRender(window).hover();
  await click(window, "Open full screen");
  await htmlRenderPage(window.getByRole("dialog").getByTitle("Fold states")).waitFor();
};

const openWorktreeSetup = async (window, fold) => {
  await click(window, fold);
  await window.getByRole("region", { name: "Worktree setup" }).waitFor();
};

prototypeStatesScenario({
  title:
    "Each state of the messages of the open thread of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "chat-thread-message-hover",
      rows: "LP-227, LP-229, LP-231",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await window.getByText(lastMessage).hover();
          await button(window, "Edit from here").last().waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-message-time-tooltip",
      rows: "LP-231, LP-236",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await window.getByText(lastReply).hover();
          await window
            .getByRole("paragraph")
            .filter({ hasText: /^\S+ \d{1,2}:\d{2}/ })
            .last()
            .hover();
          await window.getByText(/\d(st|nd|rd|th) December 2026$/).waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-message-edit-from-here-dialog",
      rows: "LP-230",
      place,
      reach: inThread(layout, async (window) => {
        await window.getByText(lastMessage).hover();
        await button(window, "Edit from here").last().click();
        await window.getByRole("alertdialog", { name: "Edit from here?" }).waitFor();
      }),
    },
    {
      id: "chat-thread-message-long-folded",
      rows: "LP-228",
      place,
      reach: inThread(formatting, async (window) => {
        await send(window, formatting, longMessage);
        await button(window, "Show full message").waitFor();
      }),
    },
    {
      id: "chat-thread-message-long-open",
      rows: "LP-228",
      place,
      reach: inThread(formatting, async (window) => {
        await send(window, formatting, longMessage);
        await click(window, "Show full message");
        await button(window, "Show less").waitFor();
      }),
    },
    {
      id: "chat-thread-messages-grouped",
      rows: "LP-220, LP-227, LP-229",
      place,
      reach: inThread(formatting, async (window) => {
        await send(window, formatting, "Fold the work log by default.");
        await button(window, "Stop generation").waitFor();
        await queue(window, formatting, "Keep the last reply in view.");
        await queue(window, formatting, "And keep the plan card in view.");
        // The second steer groups with the first only when it comes before the reply to the first
        // starts, which is about 35 ms later.
        await whileTimersWait(window, async () => {
          await window.keyboard.press("ControlOrMeta+Shift+Enter");
          await window.keyboard.press("ControlOrMeta+Shift+Enter");
        });
        await window.getByRole("region", { name: /queued message/ }).waitFor({ state: "hidden" });
        await expect(button(window, /Cut off by a steer/)).toHaveCount(1);
      }),
    },
    {
      id: "chat-thread-message-attachments",
      rows: "LP-232, LP-233",
      place,
      reach: inThread(layout, showAttachments),
    },
    {
      id: "chat-thread-message-image-preview",
      rows: "LP-232",
      place,
      reach: inThread(layout, async (window) => {
        await showAttachments(window);
        await click(window, "Preview Image");
        await window.getByRole("dialog", { name: "Image" }).waitFor();
      }),
    },
    {
      id: "chat-thread-message-pasted-text-preview",
      rows: "LP-232",
      place,
      reach: inThread(layout, async (window) => {
        await showAttachments(window);
        await click(window, "Preview Pasted text");
        await window.getByRole("dialog", { name: "Pasted text" }).waitFor();
      }),
    },
    {
      id: "chat-thread-message-trigger-open",
      rows: "LP-234",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await scrollTo(window, button(window, trigger));
          await click(window, trigger);
          await button(window, "Open automation").waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-reply-hover",
      rows: "LP-236",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await window.getByText(lastReply).hover();
          await button(window, "Fork from this response").last().waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-reply-interrupted",
      rows: "LP-220, LP-237",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await click(window, /^Attempt 1/);
          await window.getByText(cutOffReply).hover();
          await window.getByText("interrupted", { exact: true }).last().waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-reply-selection-toolbar",
      rows: "LP-239",
      place,
      reach: inThread(layout, async (window) => {
        await window.getByText(lastReply).dblclick();
        await window.getByRole("toolbar", { name: "Selection actions" }).waitFor();
      }),
    },
    {
      id: "chat-thread-plan-card",
      rows: "LP-240",
      place,
      reach: inThread(layout, (window) => scrollTo(window, button(window, "Expand plan"))),
    },
    {
      id: "chat-thread-plan-card-expanded",
      rows: "LP-240",
      place,
      reach: inThread(layout, async (window) => {
        await scrollTo(window, button(window, "Plan actions"));
        await click(window, "Expand plan");
        await button(window, "Collapse plan").waitFor();
      }),
    },
    {
      id: "chat-thread-plan-actions-menu",
      rows: "LP-240",
      place,
      reach: inThread(layout, async (window) => {
        await openPlanActions(window);
        await window.getByRole("menuitem", { name: "Save to workspace" }).waitFor();
      }),
    },
    {
      id: "chat-thread-plan-save-dialog",
      rows: "LP-240",
      place,
      reach: inThread(layout, async (window) => {
        await openPlanActions(window);
        await window.getByRole("menuitem", { name: "Save to workspace" }).click();
        await window.getByRole("dialog", { name: "Save plan to workspace" }).waitFor();
      }),
    },
    {
      id: "chat-thread-html-render-hover",
      rows: "LP-241",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await scrollTo(window, htmlRender(window));
          await htmlRender(window).hover();
          await button(window, "Open full screen").waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-html-render-full-screen",
      rows: "LP-241",
      place,
      reach: inThread(layout, openFullScreen),
    },
    {
      id: "chat-thread-html-render-zoomed-in",
      rows: "LP-241",
      place,
      reach: inThread(layout, async (window) => {
        await openFullScreen(window);
        await click(window, "Zoom in");
        await button(window, "Reset zoom").filter({ hasText: "125%" }).waitFor();
      }),
    },
    {
      id: "chat-thread-worktree-setup-running",
      rows: "LP-242, LP-277",
      place,
      reach: inThread("Welcome Card Order", (window) => openWorktreeSetup(window, "Worked"), {
        under: "Working",
      }),
    },
    {
      id: "chat-thread-worktree-setup-details",
      rows: "LP-242",
      place,
      reach: inThread(
        "Welcome Card Order",
        async (window) => {
          await openWorktreeSetup(window, "Worked");
          await window.getByRole("button", { name: "Details", exact: true }).click();
          await window.getByText("pnpm install --frozen-lockfile").waitFor();
        },
        { under: "Working" },
      ),
    },
    {
      id: "chat-thread-worktree-ready",
      rows: "LP-242, LP-275",
      place,
      reach: inThread("Steer Scenario", (window) => openWorktreeSetup(window, "Worked for 2m"), {
        under: "Working",
      }),
    },
  ],
});

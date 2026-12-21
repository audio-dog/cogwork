// PROTOTYPE — throwaway. The states of the banners and the status lines of the open thread of the
// chat home layout prototype (wayfinder ticket #1535).
// Delete this file with the layout-prototype files.

import { inThread, place, prompt, ready, send, viewport } from "./prototype-states-chat-thread.mjs";
import { clockAfter, prototypeStatesScenario } from "./prototype-states.mjs";

const layout = "Chat Home Layout";
const usageLimit = "Lint Rule Pack";
const background = "Electron Cache Bisect";
const goal = "Steer Scenario";
const openingReply = "Found the cause. Here's the change I'm going to make.";

const button = (window, name) => window.getByRole("button", { name });
const click = (window, name) => button(window, name).click();

const startFreshSession = async (window, title) => {
  await prompt(window, title).fill("/clear");
  await prompt(window, title).press("Enter");
  await button(window, "Keep the current session").waitFor();
};

const replyTo = async (window, reply) => {
  await window.getByText(reply).hover();
  await button(window, "Reply to this response").last().click();
  await button(window, "Cancel reply").waitFor();
};

const runBanner = (id, title) => ({
  id,
  rows: "LP-277",
  place,
  reach: inThread(title, (window) => button(window, "Open workflow").waitFor()),
});

prototypeStatesScenario({
  title:
    "Each state of the banners and the status lines of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "chat-thread-error-banner-full",
      rows: "LP-265",
      place,
      reach: inThread("Cursor Publish Tool", async (window) => {
        await click(window, "Show full error");
        await button(window, "Show less").waitFor();
      }),
    },
    {
      id: "chat-thread-harness-not-signed-in",
      rows: "LP-265",
      place,
      reach: inThread("Linear Key Regex", (window) => button(window, "Set up Claude").waitFor(), {
        under: "Settled",
      }),
    },
    {
      id: "chat-thread-usage-limit-resume-and-snooze",
      rows: "LP-268",
      place,
      reach: inThread(usageLimit, async (window) => {
        await click(window, "Resume at reset");
        await click(window, "Snooze until reset");
        await button(window, "Wake now").waitFor();
      }),
    },
    {
      id: "chat-thread-usage-limit-continued",
      rows: "LP-268",
      place,
      reach: inThread(usageLimit, async (window) => {
        await click(window, "Continue on Sonnet 5.5");
        await button(window, "Sonnet 5.5, Medium").waitFor();
      }),
    },
    {
      id: "chat-thread-dock-stacked-banners",
      rows: "LP-266, LP-268, LP-270, LP-271",
      place,
      reach: inThread(usageLimit, async (window) => {
        await startFreshSession(window, usageLimit);
        await replyTo(window, openingReply);
      }),
    },
    {
      id: "chat-thread-fresh-session-banner",
      rows: "LP-270",
      place,
      reach: inThread(layout, (window) => startFreshSession(window, layout)),
    },
    {
      id: "chat-thread-reply-banner",
      rows: "LP-271",
      place,
      reach: inThread(layout, (window) => replyTo(window, /^The View menu now has a Worktree grouping/)),
    },
    {
      id: "chat-thread-branch-changed-banner",
      rows: "LP-269",
      place,
      reach: inThread("Section Menu Jump", (window) => button(window, "Restore branch").waitFor()),
    },
    {
      id: "chat-thread-background-work",
      rows: "LP-260, LP-273, LP-274",
      place,
      reach: inThread(background, (window) => button(window, "Open question").waitFor(), {
        under: "Working",
      }),
    },
    {
      id: "chat-thread-background-work-details",
      rows: "LP-273",
      place,
      reach: inThread(
        background,
        async (window) => {
          await window.getByRole("button", { name: "Details", exact: true }).click();
          await window.getByRole("dialog", { name: "Background work" }).waitFor();
        },
        { under: "Working" },
      ),
    },
    {
      id: "chat-thread-background-command-running",
      rows: "LP-273",
      place,
      reach: inThread(layout, async (window) => {
        await send(window, layout, "Now add the minimap on the left edge.");
        await button(window, "Stop generation").waitFor();
        await clockAfter(window, 7);
        await button(window, "Worked for 7s").waitFor();
      }),
    },
    {
      id: "chat-thread-goal-paused",
      rows: "LP-275",
      place,
      reach: inThread(goal, (window) => button(window, "Goal paused").waitFor(), { under: "Working" }),
    },
    {
      id: "chat-thread-goal-objective-popover",
      rows: "LP-275",
      place,
      reach: inThread(
        goal,
        async (window) => {
          await button(window, "Goal paused").hover();
          await window.getByRole("dialog", { name: "Goal objective" }).waitFor();
        },
        { under: "Working", pointerStays: true },
      ),
    },
    {
      id: "chat-thread-goal-resumed",
      rows: "LP-275",
      place,
      reach: inThread(
        goal,
        async (window) => {
          await click(window, "Resume");
          await button(window, "Goal set").waitFor();
        },
        { under: "Working" },
      ),
    },
    {
      id: "chat-thread-snoozed-line",
      rows: "LP-276",
      place,
      reach: inThread("Drizzle Update", (window) => button(window, "Wake now").waitFor(), {
        under: "Snoozed",
      }),
    },
    {
      id: "chat-thread-settled-line",
      rows: "LP-276",
      place,
      reach: inThread("ADR 0055 Wording", (window) => button(window, "Un-settle").waitFor(), {
        under: "Settled",
      }),
    },
    runBanner("chat-thread-run-banner-needs-you", "Open Instance Command"),
    runBanner("chat-thread-run-banner-completed", "Panel Focus Loss"),
    runBanner("chat-thread-run-banner-stopped", "CLI Output Recorder"),
    runBanner("chat-thread-run-banner-failed", "Run 1533 Retro"),
  ],
});

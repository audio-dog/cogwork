// PROTOTYPE — throwaway. The states of the timeline of the open thread of the chat home layout
// prototype (wayfinder ticket #1535): its scroll, its work log, its folds, and its navigation.
// Delete this file with the layout-prototype files.

import {
  inThread,
  loadEarlierTurns,
  loaded,
  place,
  ready,
  scrollTo,
  send,
  viewport,
} from "./prototype-states-chat-thread.mjs";
import { clockAfter, prototypeStatesScenario } from "./prototype-states.mjs";

const layout = "Chat Home Layout";
const background = "Electron Cache Bisect";
const longTurn = "Worked for 11m 54s";
const failedGroup = "Changed 1 file and ran 1 command, tool call failed";
const failedCommand = "pnpm --filter @cogwork/desktop typecheck:web, tool call failed";
const prCommand = "gh pr list --search 'review:required' --json number,title";
const webSearch = "Searched content-visibility auto virtualized chat list scroll anchoring";
const fileSearch = "Searched isListedThreadLineage in .repos/t3code/apps/web/src";

const button = (window, name) => window.getByRole("button", { name });
const click = (window, name) => button(window, name).click();

const openFold = async (window, name) => {
  await scrollTo(window, button(window, name));
  await click(window, name);
};

const openFirstWorkGroup = async (window) => {
  await loadEarlierTurns(window);
  await click(window, "Worked for 2m 10s");
  await click(window, "Read 2 files and searched files");
  await window.getByRole("region", { name: "Tool calls" }).waitFor();
};

const openFind = async (window) => {
  await click(window, `Thread actions for ${layout}`);
  await window.getByRole("menuitem", { name: "Find in thread" }).click();
  await window.getByRole("searchbox", { name: "Find in thread" }).waitFor();
};

const find = async (window, query, count) => {
  await openFind(window);
  await window.getByRole("searchbox", { name: "Find in thread" }).fill(query);
  await window.getByRole("status").filter({ hasText: count }).waitFor();
};

prototypeStatesScenario({
  title:
    "Each state of the timeline of the open thread of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "chat-thread-timeline-end",
      rows: "LP-201, LP-217, LP-220, LP-222, LP-225, LP-229, LP-278 to LP-281, LP-287",
      place,
      reach: inThread(layout),
    },
    {
      id: "chat-thread-timeline-first-shown-turn",
      rows: "LP-203, LP-205, LP-234",
      place,
      reach: inThread(layout, async (window) => {
        await scrollTo(window, button(window, "Load earlier turns"));
        await button(window, "Scroll to end").waitFor();
      }),
    },
    {
      id: "chat-thread-timeline-earlier-turns-loaded",
      rows: "LP-205",
      place,
      reach: inThread(layout, loadEarlierTurns),
    },
    {
      id: "chat-thread-timeline-parent-divider",
      rows: "LP-207, LP-222, LP-288",
      place,
      reach: inThread("Minimap Left Side", (window) => button(window, "Open parent thread").waitFor()),
    },
    {
      id: "chat-thread-turn-working",
      rows: "LP-208, LP-209, LP-230, LP-281",
      place,
      reach: inThread(layout, async (window) => {
        await send(window, layout, "Now add the minimap on the left edge.");
        await window.getByText("Thinking", { exact: true }).first().waitFor();
      }),
    },
    {
      id: "chat-thread-turn-live-tool-call",
      rows: "LP-208, LP-210, LP-275",
      place,
      reach: inThread(
        "Steer Scenario",
        async (window) => {
          await send(window, "Steer Scenario", "Go ahead.");
          await button(window, "Running pnpm").waitFor();
        },
        { under: "Working" },
      ),
    },
    {
      id: "chat-thread-turn-stopped",
      rows: "LP-218",
      place,
      reach: inThread(layout, async (window) => {
        await send(window, layout, "Now add the minimap on the left edge.");
        await button(window, /^Read \.repos/).waitFor();
        await clockAfter(window, 2);
        await click(window, "Stop generation");
        await button(window, "You stopped after 2s").waitFor();
      }),
    },
    {
      id: "chat-thread-turn-fold-hover",
      rows: "LP-217",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await button(window, "Worked for 1m 35s").hover();
          await button(window, "Worked for 1m 35s").waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-turn-fold-open",
      rows: "LP-209, LP-210, LP-217",
      place,
      reach: inThread(layout, async (window) => {
        await openFold(window, "Worked for 1m 36s");
        await button(window, webSearch).waitFor();
      }),
    },
    {
      id: "chat-thread-thought-open",
      rows: "LP-209",
      place,
      reach: inThread(layout, async (window) => {
        await openFold(window, "Worked for 1m 36s");
        await click(window, "The person wants a plan first. Keep it to the timeline.");
        await button(window, "Thought").waitFor();
      }),
    },
    {
      id: "chat-thread-web-search-open",
      rows: "LP-215",
      place,
      reach: inThread(layout, async (window) => {
        await openFold(window, "Worked for 1m 36s");
        await click(window, webSearch);
        await window.getByRole("link", { name: "Scroll anchoring explained" }).waitFor();
      }),
    },
    {
      id: "chat-thread-command-open",
      rows: "LP-211",
      place,
      reach: inThread(layout, async (window) => {
        await openFold(window, "Worked for 41s");
        await click(window, prCommand);
        await window.getByText(/^\[\{"number":1722/).waitFor();
      }),
    },
    {
      id: "chat-thread-edit-open",
      rows: "LP-214",
      place,
      reach: inThread(layout, async (window) => {
        await click(window, "Worked for 1m 35s");
        await click(window, "Changed 1 file");
        await button(window, "Open diff").waitFor();
      }),
    },
    {
      id: "chat-thread-work-group",
      rows: "LP-210, LP-264",
      place,
      reach: inThread(layout, async (window) => {
        await loadEarlierTurns(window);
        await click(window, "Worked for 2m 10s");
        await window.getByText("Signed in to Linear").waitFor();
      }),
    },
    {
      id: "chat-thread-work-group-open",
      rows: "LP-210",
      place,
      reach: inThread(layout, openFirstWorkGroup),
    },
    {
      id: "chat-thread-file-read-open",
      rows: "LP-212",
      place,
      reach: inThread(layout, async (window) => {
        await openFirstWorkGroup(window);
        await click(window, "Read .repos/t3code/apps/web/src/components/Sidebar.tsx");
        await window.getByRole("region", { name: "File contents" }).waitFor();
      }),
    },
    {
      id: "chat-thread-file-search-open",
      rows: "LP-213",
      place,
      reach: inThread(layout, async (window) => {
        await openFirstWorkGroup(window);
        await click(window, fileSearch);
        await window.getByText("2 matches").waitFor();
      }),
    },
    {
      id: "chat-thread-viewed-images",
      rows: "LP-216",
      place,
      reach: inThread(layout, async (window) => {
        await loadEarlierTurns(window);
        await click(window, "Worked for 3m 2s");
        await loaded(window.getByRole("img", { name: "t3code-sidebar.png" }));
        await window.getByRole("img", { name: "t3code-sidebar.png" }).scrollIntoViewIfNeeded();
      }),
    },
    {
      id: "chat-thread-subagents-group",
      rows: "LP-210, LP-223, LP-233, LP-238",
      place,
      reach: inThread(layout, async (window) => {
        await openFold(window, longTurn);
        await button(window, failedGroup).waitFor();
      }),
    },
    {
      id: "chat-thread-command-failed-open",
      rows: "LP-210, LP-211",
      place,
      reach: inThread(layout, async (window) => {
        await openFold(window, longTurn);
        await click(window, failedGroup);
        await click(window, failedCommand);
        await window.getByText("exit 2").waitFor();
      }),
    },
    {
      id: "chat-thread-subagents-open",
      rows: "LP-223",
      place,
      reach: inThread(layout, async (window) => {
        await openFold(window, longTurn);
        await click(window, /^3 subagents/);
        await window.getByText("Check MessageScroller anchoring").waitFor();
      }),
    },
    {
      id: "chat-thread-subagent-running",
      rows: "LP-223",
      place,
      reach: inThread(
        background,
        async (window) => {
          await click(window, "Worked for 1m 4s");
          await button(window, "Stop subagent Read the Electron 43 release notes").waitFor();
        },
        { under: "Working" },
      ),
    },
    {
      id: "chat-thread-attempt-open",
      rows: "LP-220",
      place,
      reach: inThread(layout, async (window) => {
        await click(window, /^Attempt 1/);
        await window.getByText(/^I'll change the lane to 48rem/).waitFor();
      }),
    },
    {
      id: "chat-thread-compaction-line",
      rows: "LP-217, LP-221, LP-241",
      place,
      reach: inThread(layout, (window) => scrollTo(window, window.getByText(/^Context compacted/))),
    },
    {
      id: "chat-thread-run-interrupted-line",
      rows: "LP-222, LP-258, LP-259, LP-265",
      place,
      reach: inThread("Cursor Publish Tool", (window) => button(window, "Retry").waitFor()),
    },
    {
      id: "chat-thread-minimap-preview",
      rows: "LP-225",
      place,
      reach: inThread(
        layout,
        async (window) => {
          await button(window, /^Jump to message/).hover();
          await button(window, "Jump to message: Go. Start with step 1.").waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-find-bar",
      rows: "LP-203, LP-226",
      place,
      reach: inThread(layout, openFind),
    },
    {
      id: "chat-thread-find-matches",
      rows: "LP-226",
      place,
      reach: inThread(layout, (window) => find(window, "worktree", /^1\/\d+$/)),
    },
    {
      id: "chat-thread-find-no-match",
      rows: "LP-226",
      place,
      reach: inThread(layout, (window) => find(window, "no such words", "0/0")),
    },
    {
      id: "chat-thread-find-match-in-fold",
      rows: "LP-226",
      place,
      reach: inThread(layout, async (window) => {
        await find(window, "review:required", "1/1");
        await button(window, prCommand).waitFor();
      }),
    },
  ],
});

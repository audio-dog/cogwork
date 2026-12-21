// PROTOTYPE — throwaway. The states of the open thread of the chat home layout prototype (wayfinder
// ticket #1535) that only the prototype bar set: the sample notices and the modes of the tool calls.
// The search params `thread`, `notices` and `toolCalls` hold them, so no state clicks a sidebar row.
// Delete this file with the layout-prototype files.

import { expect } from "./cogwork.mjs";
import { loaded, prompt, restPointer, scrollTo, send, viewport } from "./prototype-states-chat-thread.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const fork = { id: "t-fork", title: "Minimap Left Side" };
const layout = { id: "t-layout", title: "Chat Home Layout" };
const steer = { id: "t-working-2", title: "Steer Scenario" };
const longTurn = "Worked for 11m 54s";
const failedCommand = "pnpm --filter @cogwork/desktop typecheck:web, tool call failed";
const firstSentenceOfThought = "A steer must arrive while a tool runs.";

const withNotices = (kinds) => `/layout-prototype?thread=${fork.id}&notices=${kinds}`;
const withToolCalls = (thread, mode) => `/layout-prototype?thread=${thread.id}&toolCalls=${mode}`;

const timeline = (window) => window.getByRole("region", { name: "Messages", exact: true });
const button = (window, name) => window.getByRole("button", { name });

// The scroller follows a change of height one frame later, and it hides its scrollbar thumb for 180 ms
// after that. No role shows that.
const scrollRests = async (window) => {
  await window.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await timeline(window).and(window.locator("[data-autoscrolling]")).waitFor({ state: "detached" });
};

// The frame of the HTML render is 160px high until its page loads, and the image of the last reply
// gets its height when it loads. The scroller follows them to the end.
const layoutThreadIsComplete = async (window) => {
  await prompt(window, layout.title).waitFor();
  await expect(window.getByTitle("Fold states")).not.toHaveJSProperty("offsetHeight", 160);
  await loaded(window.getByRole("img", { name: "The timeline with a folded turn" }));
  await timeline(window).and(window.locator('[data-scrollable~="end"]')).waitFor({ state: "detached" });
};

const notice = (id, rows, kinds, shown) => ({
  id,
  rows,
  place: withNotices(kinds),
  reach: async (window) => {
    await prompt(window, fork.title).waitFor();
    await shown(window).waitFor();
  },
});

const longTurnOpen = (id, mode, shown) => ({
  id,
  rows: "LP-224",
  place: withToolCalls(layout, mode),
  reach: async (window) => {
    await layoutThreadIsComplete(window);
    await scrollTo(window, button(window, longTurn));
    await button(window, longTurn).click();
    await shown(window).waitFor();
    await restPointer(window);
    await scrollRests(window);
  },
});

prototypeStatesScenario({
  title:
    "Each state of the open thread of the chat home layout prototype that the prototype bar set shows with no error",
  viewport,
  ready: timeline,
  states: [
    notice("chat-thread-harness-not-set-up", "LP-265", "provider-setup", (window) =>
      button(window, "Set up Claude"),
    ),
    notice("chat-thread-held-send-banner", "LP-270", "held-send", (window) =>
      window.getByText("Sending once 2 images are ready"),
    ),
    notice(
      "chat-thread-dock-four-banners",
      "LP-266, LP-268 to LP-270",
      "usage-limit,fresh-session,held-send,branch-changed",
      (window) => button(window, "Restore branch"),
    ),
    notice("chat-thread-stop-not-answered", "LP-272", "stopping", (window) => button(window, "Force stop")),
    notice("chat-thread-woke-from-snooze-line", "LP-276", "woke", (window) => button(window, "Dismiss")),
    longTurnOpen("chat-thread-tool-calls-hide-successful", "hideSuccessful", (window) =>
      button(window, failedCommand),
    ),
    longTurnOpen("chat-thread-tool-calls-hide-all", "hideAll", (window) => button(window, /^3 subagents/)),
    {
      id: "chat-thread-tool-calls-zen",
      rows: "LP-224",
      place: withToolCalls(layout, "zen"),
      reach: async (window) => {
        await layoutThreadIsComplete(window);
        await scrollTo(window, window.getByText("Go. Start with step 1."));
        await restPointer(window);
        await scrollRests(window);
      },
    },
    {
      id: "chat-thread-tool-calls-zen-working",
      rows: "LP-208, LP-224",
      place: withToolCalls(steer, "zen"),
      reach: async (window) => {
        await send(window, steer.title, "Go ahead.");
        await window.getByText(firstSentenceOfThought, { exact: true }).first().waitFor();
        await restPointer(window);
        await scrollRests(window);
      },
    },
  ],
});

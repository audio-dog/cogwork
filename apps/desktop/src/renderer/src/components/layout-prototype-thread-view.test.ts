// PROTOTYPE of wayfinder ticket #1728

import { ThreadFollowItem } from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import { eventItems, historyEnd, idle, log, running, start } from "./layout-prototype-thread-fixtures";
import { followItems, noThreadFollow, type ThreadFollow } from "./layout-prototype-thread-follow";
import { noScript, shownThread, steerStateOf } from "./layout-prototype-thread-view";
import { timelineRows } from "./layout-prototype-timeline-rows";

const rowsOf = ({ timeline, held }: ThreadFollow) => {
  const shown = shownThread(timeline.messages, timeline.pendingInputs, held.hasEarlier);
  return timelineRows({
    messages: shown.messages,
    script: noScript,
    running: false,
    runStartedAt: 0,
    runDurations: {},
    interrupted: {},
    shownTurns: shown.shownTurns,
    foldsToggled: [],
  }).map(({ kind, id }) => [kind, id]);
};

const secondTurnStart = 6;
const steerAccepted = 10;

describe("shownThread", () => {
  it("shows Load earlier turns above a thread that has earlier turns, and hides none of its turns", () => {
    const lastTurn = followItems(noThreadFollow, [
      start(secondTurnStart, true),
      ThreadFollowItem.cases.Carried.make({ event: log[3] }),
      idle,
      ...eventItems(log.slice(secondTurnStart)),
      historyEnd,
    ]);

    expect(rowsOf(lastTurn)).toEqual([
      ["load-earlier", "load-earlier"],
      ["person", "user-in-2"],
      ["assistant-text", "reply-2-0"],
      ["person", "user-in-3"],
    ]);
  });

  it("shows no Load earlier turns above a thread that the window has from its start", () => {
    const fromTheStart = followItems(noThreadFollow, [start(0, false), idle, ...eventItems(log), historyEnd]);

    expect(rowsOf(fromTheStart).map(([kind]) => kind)).toEqual([
      "person",
      "assistant-text",
      "person",
      "assistant-text",
      "person",
    ]);
  });

  it("shows a steer that no turn took yet as a message that waits, and marks it read when a turn took it", () => {
    const sent = followItems(noThreadFollow, [
      start(0, false),
      running,
      ...eventItems(log.slice(0, steerAccepted)),
    ]);
    const read = followItems(sent, eventItems(log.slice(steerAccepted)));
    const shown = shownThread(sent.timeline.messages, sent.timeline.pendingInputs, false);

    expect(shown.messages.at(-1)?.id).toBe("user-in-3");
    expect(steerStateOf(sent.timeline, "user-in-3")).toBe("waiting");
    expect(steerStateOf(read.timeline, "user-in-3")).toBe("read");
    expect(steerStateOf(read.timeline, "user-in-2")).toBe("none");
  });
});

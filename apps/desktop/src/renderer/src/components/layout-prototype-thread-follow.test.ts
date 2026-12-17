// PROTOTYPE of wayfinder ticket #1728

import { foldThreadEvents, type ThreadEvent, ThreadFollowItem, ThreadFollowStart } from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import {
  accepted,
  applied,
  cursorAt,
  eventItems,
  eventsOf,
  historyEnd,
  idle,
  log,
  running,
  start,
} from "./layout-prototype-thread-fixtures";
import { followItems, followStartOf, noThreadFollow, withEarlier } from "./layout-prototype-thread-follow";

const uncut = followItems(noThreadFollow, [start(0, false), running, ...eventItems(log), historyEnd]);

const secondTurnStart = 6;
const secondTurn = log.slice(secondTurnStart);
const carriedIntoSecondTurn = ThreadFollowItem.cases.Carried.make({ event: log[3] });
const lastTurnOpened = followItems(noThreadFollow, [
  start(secondTurnStart, true),
  carriedIntoSecondTurn,
  idle,
  ...eventItems(secondTurn),
  historyEnd,
]);
const firstTurn = {
  carried: [],
  events: log.slice(0, secondTurnStart),
  after: cursorAt(0),
  hasEarlier: false,
};

describe("followItems", () => {
  it("gives a stream that was cut after each event and continued from its cursor the timeline of the uncut stream", () => {
    expect(uncut.timeline.messages.map(({ id }) => id)).toEqual([
      "user-in-1",
      "reply-1",
      "user-in-2",
      "reply-2",
      "user-in-3",
    ]);
    log.slice(0, -1).forEach((lastBeforeCut, index) => {
      const cut = followItems(noThreadFollow, [
        start(0, false),
        running,
        ...eventItems(log.slice(0, index + 1)),
      ]);
      const continued = followItems(cut, [running, ...eventItems(log.slice(index + 1)), historyEnd]);

      expect(followStartOf(cut)).toEqual(
        ThreadFollowStart.cases.After.make({ cursor: lastBeforeCut.cursor }),
      );
      expect(continued).toEqual(uncut);
    });
  });

  it("gives the same result when the same items are applied to the same value again", () => {
    const cut = followItems(noThreadFollow, [start(0, false), ...eventItems(log.slice(0, 9))]);
    const tail = eventItems(log.slice(9));

    const once = followItems(cut, tail);
    const again = followItems(cut, tail);

    expect(again.timeline).toEqual(once.timeline);
    expect(again.held.events).toHaveLength(log.length);
  });

  it("drops the state on a Gap, so the thread opens again with its last turns", () => {
    const afterGap = followItems(uncut, [ThreadFollowItem.cases.Gap.make({ reason: "truncated" })]);

    expect(afterGap).toEqual(noThreadFollow);
    expect(followStartOf(afterGap)).toEqual(ThreadFollowStart.cases.LastTurns.make({ turns: 10 }));
  });

  it("starts from the opening again when the daemon gives a new Start", () => {
    const opened = followItems(noThreadFollow, [start(secondTurnStart, true), carriedIntoSecondTurn, idle]);
    const openedAgain = followItems(opened, [start(secondTurnStart, true), carriedIntoSecondTurn, idle]);

    expect(openedAgain.held.carried).toHaveLength(1);
  });
});

describe("withEarlier", () => {
  it("puts the earlier turns before the held events, and later events still apply to the full fold", () => {
    const nextTurn: ReadonlyArray<ThreadEvent> = eventsOf(
      [accepted("in-4", "fourth"), applied("in-4")],
      log.length,
    );

    expect(lastTurnOpened.timeline.messages.map(({ id }) => id)).toEqual([
      "user-in-2",
      "reply-2",
      "user-in-3",
    ]);
    const merged = withEarlier(lastTurnOpened, cursorAt(secondTurnStart), firstTurn);
    const live = followItems(merged, eventItems(nextTurn));

    expect(merged.timeline).toEqual(uncut.timeline);
    expect(merged.held).toEqual({ carried: [], events: log, after: cursorAt(0), hasEarlier: false });
    expect(live.timeline).toEqual(foldThreadEvents({ carried: [], events: [...log, ...nextTurn] }));
  });

  it("ignores a read that was made for a different opening of the thread", () => {
    const merged = withEarlier(lastTurnOpened, cursorAt(secondTurnStart), firstTurn);

    expect(withEarlier(merged, cursorAt(secondTurnStart), firstTurn)).toBe(merged);
  });
});

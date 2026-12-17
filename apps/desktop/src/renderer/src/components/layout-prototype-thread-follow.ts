// PROTOTYPE of wayfinder ticket #1728

import {
  foldThreadEvents,
  makeThreadFold,
  noThreadEvents,
  type ThreadCursor,
  type ThreadEarlierTurns,
  type ThreadEvents,
  type ThreadFold,
  ThreadFollowItem,
  ThreadFollowStart,
  type ThreadState,
  type ThreadTimeline,
  withEarlierTurns,
} from "@cogwork/contracts";

export const openedTurns = 10;
export const earlierTurnsPerRead = 4;

export interface ThreadFollow {
  readonly held: ThreadEvents;
  readonly timeline: ThreadTimeline;
  readonly state: ThreadState | null;
  readonly historyEnded: boolean;
}

export const noThreadFollow: ThreadFollow = {
  held: noThreadEvents,
  timeline: foldThreadEvents(noThreadEvents),
  state: null,
  historyEnded: false,
};

const folds = new WeakMap<ThreadFollow, ThreadFold>();

function foldOfEvents(held: ThreadEvents) {
  const fold = makeThreadFold();
  held.carried.forEach(fold.carry);
  held.events.forEach(fold.apply);
  return fold;
}

function takeFold(follow: ThreadFollow) {
  const kept = folds.get(follow);
  folds.delete(follow);
  return kept ?? foldOfEvents(follow.held);
}

function withFold(follow: Omit<ThreadFollow, "timeline">, fold: ThreadFold): ThreadFollow {
  const next = { ...follow, timeline: fold.timeline() };
  folds.set(next, fold);
  return next;
}

const opensAgain = ThreadFollowItem.isAnyOf(["Start", "Gap"]);

const openedBy = (item: ThreadFollowItem | undefined): ThreadFollow =>
  ThreadFollowItem.guards.Start(item)
    ? { ...noThreadFollow, held: { ...noThreadEvents, after: item.after, hasEarlier: item.hasEarlier } }
    : noThreadFollow;

export function followItems(follow: ThreadFollow, items: ReadonlyArray<ThreadFollowItem>): ThreadFollow {
  const opening = items.findLastIndex(opensAgain);
  const base = opening < 0 ? follow : openedBy(items[opening]);
  const rest = items.slice(opening + 1);
  const carried = rest.flatMap((item) => (ThreadFollowItem.guards.Carried(item) ? [item.event] : []));
  const events = rest.flatMap((item) => (ThreadFollowItem.guards.Event(item) ? [item.event] : []));
  const fold = takeFold(base);
  carried.forEach(fold.carry);
  events.forEach(fold.apply);
  return withFold(
    {
      held: {
        ...base.held,
        carried: [...base.held.carried, ...carried],
        events: [...base.held.events, ...events],
      },
      state: rest.findLast(ThreadFollowItem.guards.State)?.state ?? base.state,
      historyEnded: base.historyEnded || rest.some(ThreadFollowItem.guards.HistoryEnd),
    },
    fold,
  );
}

export const followStartOf = ({ timeline }: ThreadFollow): ThreadFollowStart =>
  timeline.cursor === null
    ? ThreadFollowStart.cases.LastTurns.make({ turns: openedTurns })
    : ThreadFollowStart.cases.After.make({ cursor: timeline.cursor });

export function withEarlier(
  follow: ThreadFollow,
  before: ThreadCursor,
  earlier: ThreadEarlierTurns,
): ThreadFollow {
  if (follow.held.after !== before) return follow;
  const held = withEarlierTurns(follow.held, earlier);
  return withFold({ ...follow, held }, foldOfEvents(held));
}

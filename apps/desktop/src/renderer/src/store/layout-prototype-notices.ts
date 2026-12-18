// PROTOTYPE — throwaway. What the person did with the banners and the status lines of the open
// thread of the chat home layout prototype (wayfinder ticket #1535), keyed by the thread id. The
// notices themselves are in `layout-prototype-chat.ts`.
// Delete this file with the other layout-prototype files.

import { useAtom, useAtomValue } from "@effect/atom-react";
import * as DateTime from "effect/DateTime";
import * as Atom from "effect/reactivity/Atom";

import { layoutPrototypeChatAtoms } from "./layout-prototype-chat";

export interface NoticeChoices {
  /** SA-06: the background commands that the person stopped. The prototype cannot end a command. */
  readonly stoppedCommands: ReadonlyArray<string>;
  /** E2 */
  readonly resumeAtReset: boolean;
  readonly snoozedUntilReset: boolean;
  /** E9 */
  readonly goalResumed: boolean;
}

const noChoices: NoticeChoices = {
  stoppedCommands: [],
  resumeAtReset: false,
  snoozedUntilReset: false,
  goalResumed: false,
};

const noticeChoicesAtom = Atom.make<Readonly<Record<string, NoticeChoices>>>({});

export function useNoticeChoices(threadId: string) {
  const [all, setAll] = useAtom(noticeChoicesAtom);
  const choices = all[threadId] ?? noChoices;
  return {
    choices,
    update: (patch: Partial<NoticeChoices>) => setAll({ ...all, [threadId]: { ...choices, ...patch } }),
  };
}

const currentMillis = () => DateTime.nowUnsafe().epochMilliseconds;

const shownAtAtom = Atom.family((_key: string) => Atom.make(currentMillis()));

/** The time when a line with this key first showed. The atom is not kept alive: it starts again after the line goes. */
export function useShownAt(key: string) {
  return useAtomValue(shownAtAtom(key));
}

/** TC-06: the press on Stop, when the composer recorded one. */
export function useStopRequestedAt(threadId: string) {
  return useAtomValue(layoutPrototypeChatAtoms.stopRequestedAt)[threadId];
}

// PROTOTYPE — throwaway. The state of the prototype "a Park and a shared problem in 'Needs you'"
// (WR-Q13 of wayfinder ticket #1767): the variant in the search param `needsYou`, what waits for the
// person, and what the person can do about it. Delete this file with the other layout-prototype
// files.

import { useAtom } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { layoutPrototypeAtoms } from "../store/layout-prototype";
import {
  layoutPrototypeNeedsYouAtoms,
  type NeedsYouVariant,
  needsYouVariantOf,
} from "../store/layout-prototype-needs-you";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { openProblems, parkGroups, retried } from "./layout-prototype-needs-you-data";
import { chatNeedsYou, isPark, needsYou } from "./layout-prototype-runs-data";
import { applyThreadAction } from "./layout-prototype-thread-actions";

export function useNeedsYouVariant() {
  const variant = needsYouVariantOf(useSearch({ from: "/layout-prototype" }));
  const navigate = useNavigate({ from: "/layout-prototype" });
  const setVariant = (next: NeedsYouVariant) =>
    navigate({
      search: (current) => ({
        ...current,
        needsYou: next === "off" ? undefined : next,
        // Only variant C has the page of a cause, so a different variant goes back to the thread.
        surface: current.surface === "needs-you" ? undefined : current.surface,
      }),
      replace: true,
    });
  return { variant, setVariant };
}

const isAsk = (thread: Thread) => chatNeedsYou(thread) || (needsYou(thread) && !isPark(thread));

export function useNeedsYou() {
  const { state, meta: shown } = usePrototype();
  const [threads, setThreads] = useAtom(layoutPrototypeAtoms.threads);
  const [, setUndo] = useAtom(layoutPrototypeAtoms.undo);
  const [fixedProblems, setFixedProblems] = useAtom(layoutPrototypeNeedsYouAtoms.fixedProblems);
  const search = useSearch({ from: "/layout-prototype" });
  const navigate = useNavigate({ from: "/layout-prototype" });
  const problems = openProblems(shown.threads, fixedProblems);
  const groups = parkGroups(shown.threads);
  const asks = shown.threads.filter(isAsk);
  const parkCount = groups.reduce((count, group) => count + group.parks.length, 0);
  // An undo record holds the threads as they were before it, so a change of more than one thread
  // removes the record: its undo would bring back the Parks.
  const replaceThreads = (next: ReadonlyArray<Thread>) => {
    setThreads(next);
    setUndo(null);
  };
  return {
    state: {
      fixedProblems,
      openCause: state.surface === "needs-you" ? (search.cause ?? null) : null,
    },
    actions: {
      tryAgain: (ids: ReadonlyArray<string>) =>
        replaceThreads(threads.map((thread) => (ids.includes(thread.id) ? retried(thread) : thread))),
      settle: (ids: ReadonlyArray<string>) =>
        replaceThreads(ids.reduce((list, id) => applyThreadAction(list, id, { kind: "settle" }), threads)),
      fix: (problemId: string) => setFixedProblems([...fixedProblems, problemId]),
      openCause: (cause: string) =>
        navigate({ search: (current) => ({ ...current, surface: "needs-you", cause }), replace: true }),
    },
    meta: {
      problems,
      groups,
      asks,
      /** WR-Q1: the count does not follow the Project scope. A shared problem counts one time. */
      count: asks.length + parkCount + problems.length,
    },
  };
}

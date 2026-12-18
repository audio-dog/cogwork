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
import { openProblems, parkGroups } from "./layout-prototype-needs-you-data";
import { chatNeedsYou, isPark, needsYou } from "./layout-prototype-runs-data";
import { retried } from "./layout-prototype-thread-actions";

export function useNeedsYouVariant() {
  const variant = needsYouVariantOf(useSearch({ from: "/layout-prototype" }).needsYou);
  const navigate = useNavigate({ from: "/layout-prototype" });
  const setVariant = (next: NeedsYouVariant) =>
    navigate({ search: (current) => ({ ...current, needsYou: next }), replace: true });
  return { variant, setVariant };
}

/** A thread that waits for an answer of the person: an approval, a question, or a plan. */
const isAsk = (thread: Thread) => chatNeedsYou(thread) || (needsYou(thread) && !isPark(thread));

const settled = (thread: Thread): Thread => ({ ...thread, shelf: "settled", unread: false });

export function useNeedsYou() {
  const { state } = usePrototype();
  const [threads, setThreads] = useAtom(layoutPrototypeAtoms.threads);
  const [fixedProblems, setFixedProblems] = useAtom(layoutPrototypeNeedsYouAtoms.fixedProblems);
  const search = useSearch({ from: "/layout-prototype" });
  const navigate = useNavigate({ from: "/layout-prototype" });
  const problems = openProblems(threads, fixedProblems);
  const groups = parkGroups(threads);
  const asks = threads.filter(isAsk);
  const parkCount = groups.reduce((count, group) => count + group.parks.length, 0);
  const change = (ids: ReadonlyArray<string>, next: (thread: Thread) => Thread) =>
    setThreads(threads.map((thread) => (ids.includes(thread.id) ? next(thread) : thread)));
  return {
    state: {
      fixedProblems,
      openCause: state.surface === "needs-you" ? (search.cause ?? null) : null,
    },
    actions: {
      tryAgain: (ids: ReadonlyArray<string>) => change(ids, retried),
      settle: (ids: ReadonlyArray<string>) => change(ids, settled),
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

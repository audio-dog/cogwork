// PROTOTYPE — throwaway. The local state of the request panels of the chat home layout prototype
// (wayfinder ticket #1535): the question that the panel shows, the question that the person folded,
// the single choice that waits to advance, and the typed secret. A record is keyed by the tool call
// id of the request. No atom is kept alive, so the state starts again when a person leaves the
// prototype.
// Delete this file with the other layout-prototype files.

import { useAtom } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";

const withKey = <Value>(record: Readonly<Record<string, Value>>, key: string, value: Value) => ({
  ...record,
  [key]: value,
});

const withoutKey = <Value>(record: Readonly<Record<string, Value>>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([candidate]) => candidate !== key));

interface Advance {
  readonly requestId: string;
  readonly questionId: string;
}

const atoms = {
  /** D5: the question that shows, by request. A request starts at its first question. */
  activeQuestions: Atom.make<Readonly<Record<string, string>>>({}),
  /** D5: the question whose options the person hid, by request. */
  collapsedQuestions: Atom.make<Readonly<Record<string, string>>>({}),
  /** D5: a single-select choice advances to the next question 200 ms after the person makes it. */
  advance: Atom.make<Advance | null>(null),
  /** D8 */
  secretDrafts: Atom.make<Readonly<Record<string, string>>>({}),
  revealedSecrets: Atom.make<ReadonlyArray<string>>([]),
};

/** D5: the state of the question panel of one request. */
export function useQuestionPanelState(requestId: string, firstQuestionId: string) {
  const [activeQuestions, setActiveQuestions] = useAtom(atoms.activeQuestions);
  const [collapsedQuestions, setCollapsedQuestions] = useAtom(atoms.collapsedQuestions);
  const [advance, setAdvance] = useAtom(atoms.advance);
  const activeQuestionId = activeQuestions[requestId] ?? firstQuestionId;
  return {
    activeQuestionId,
    collapsed: collapsedQuestions[requestId] === activeQuestionId,
    advancingFrom: advance?.requestId === requestId ? advance.questionId : null,
    showQuestion: (questionId: string) =>
      setActiveQuestions((current) => withKey(current, requestId, questionId)),
    setCollapsed: (collapsed: boolean) =>
      setCollapsedQuestions((current) =>
        collapsed ? withKey(current, requestId, activeQuestionId) : withoutKey(current, requestId),
      ),
    startAdvance: (questionId: string) => setAdvance({ requestId, questionId }),
    stopAdvance: () => setAdvance(null),
  };
}

/** D8: the value that the person typed into a secret request, and whether it shows. */
export function useSecretDraft(requestId: string) {
  const [drafts, setDrafts] = useAtom(atoms.secretDrafts);
  const [revealed, setRevealed] = useAtom(atoms.revealedSecrets);
  return {
    value: drafts[requestId] ?? "",
    revealed: revealed.includes(requestId),
    setValue: (value: string) => setDrafts((current) => withKey(current, requestId, value)),
    toggleRevealed: () =>
      setRevealed((current) =>
        current.includes(requestId)
          ? current.filter((candidate) => candidate !== requestId)
          : [...current, requestId],
      ),
    clear: () => setDrafts((current) => withoutKey(current, requestId)),
  };
}

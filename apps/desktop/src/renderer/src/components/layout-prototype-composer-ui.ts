// PROTOTYPE — throwaway. The hook that reads the composer atoms of the chat home layout prototype
// (wayfinder ticket #1535). The components import this file, not `effect`, so they may render nothing.
// Delete this file with the other layout-prototype files.

import { useAtom } from "@effect/atom-react";
import type { QueuedMessage } from "@tanstack/ai-client";
import * as Predicate from "effect/Predicate";

import { layoutPrototypeComposerAtoms as atoms } from "../store/layout-prototype-composer";

/** The text of a queued message. A multimodal one keeps its text parts. */
export function queuedText(message: QueuedMessage) {
  if (Predicate.isString(message.content)) return message.content;
  const { content } = message.content;
  if (Predicate.isString(content)) return content;
  return content.map((part) => (part.type === "text" ? part.content : "")).join("");
}

export function useComposerUi() {
  const [caret, setCaret] = useAtom(atoms.caret);
  const [menuIndex, setMenuIndex] = useAtom(atoms.menuIndex);
  const [dismissedTrigger, setDismissedTrigger] = useAtom(atoms.dismissedTrigger);
  const [historyIndex, setHistoryIndex] = useAtom(atoms.historyIndex);
  const [modelPickerOpen, setModelPickerOpen] = useAtom(atoms.modelPickerOpen);
  const [pickerTab, setPickerTab] = useAtom(atoms.pickerTab);
  const [pickerQuery, setPickerQuery] = useAtom(atoms.pickerQuery);
  const [favoriteModels, setFavoriteModels] = useAtom(atoms.favoriteModels);
  const [permissionsOpen, setPermissionsOpen] = useAtom(atoms.permissionsOpen);
  const [queueShowAll, setQueueShowAll] = useAtom(atoms.queueShowAll);
  const [stopTimedOut, setStopTimedOut] = useAtom(atoms.stopTimedOut);
  const [citationEditing, setCitationEditing] = useAtom(atoms.citationEditing);
  return {
    caret,
    setCaret,
    menuIndex,
    setMenuIndex,
    dismissedTrigger,
    setDismissedTrigger,
    historyIndex,
    setHistoryIndex,
    modelPickerOpen,
    setModelPickerOpen,
    pickerTab,
    setPickerTab,
    pickerQuery,
    setPickerQuery,
    favoriteModels,
    toggleFavorite: (model: string) =>
      setFavoriteModels(
        favoriteModels.includes(model)
          ? favoriteModels.filter((candidate) => candidate !== model)
          : [...favoriteModels, model],
      ),
    permissionsOpen,
    setPermissionsOpen,
    queueShowAll,
    setQueueShowAll,
    stopTimedOut,
    setStopTimedOut,
    citationEditing,
    setCitationEditing,
  };
}

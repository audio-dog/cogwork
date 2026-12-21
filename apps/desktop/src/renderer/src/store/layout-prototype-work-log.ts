// PROTOTYPE — throwaway. The setting of the work log of the chat home layout prototype (wayfinder
// ticket #1535): which tool calls the timeline shows. After the "Tool calls in chat" setting of
// t3code (`SettingsPanels.tsx`, `ToolCallVisibility` in `contracts/src/settings.ts`). The atom is kept
// alive, so the setting stays when a person opens another thread.
// Delete this file with the other layout-prototype files.

import { useAtom } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";

export type ToolCallVisibility = "showAll" | "hideSuccessful" | "hideAll" | "zen";

/** A18: the values in the order and with the labels of t3code. */
export const toolCallVisibilities: ReadonlyArray<{
  readonly value: ToolCallVisibility;
  readonly label: string;
}> = [
  { value: "showAll", label: "Show all" },
  { value: "hideSuccessful", label: "Hide successful" },
  { value: "hideAll", label: "Hide all" },
  { value: "zen", label: "Zen" },
];

export const toolCallVisibilityOf = (value: string | undefined) =>
  toolCallVisibilities.find((option) => option.value === value)?.value ?? "showAll";

export const toolCallVisibilityAtom = Atom.make<ToolCallVisibility>("showAll").pipe(Atom.keepAlive);

export const useToolCallVisibility = () => useAtom(toolCallVisibilityAtom);

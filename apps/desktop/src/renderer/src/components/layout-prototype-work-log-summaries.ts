// PROTOTYPE — throwaway. The labels and summaries of the tool calls of the chat home layout prototype
// (wayfinder ticket #1535), after `TimelineWorkGroupRows.tsx` and `TimelineToolActivityIcon.tsx` of
// t3code, with the labels of `summarizeToolGroup` and `workEntryHiddenByToolCallVisibility` of its
// client runtime.
// Delete this file with the other layout-prototype files.

import {
  RiEditBoxLine,
  RiEyeLine,
  RiGlobalLine,
  RiHammerLine,
  RiSearchLine,
  RiTerminalBoxLine,
} from "@remixicon/react";

import { plural } from "../features/format";
import type { ToolCallVisibility } from "../store/layout-prototype-work-log";
import type { WorkToolCall } from "./layout-prototype-timeline-rows";
import type { IconComponent } from "./layout-prototype-work-log-visual-system";

// ---------------------------------------------------------------------------------------------
// Labels and summaries
// ---------------------------------------------------------------------------------------------

type ToolAction = "command" | "read" | "file-search" | "edit" | "search";

export function actionOf(call: WorkToolCall): ToolAction {
  switch (call.name) {
    case "bash":
      return "command";
    case "read_file":
    case "view_image":
      return "read";
    case "search_files":
      return "file-search";
    case "edit_file":
      return "edit";
    case "web_search":
      return "search";
  }
}

/** `toolGroupSummaryIconName` of t3code, in Remix icons. */
export function actionIcon(action: ToolAction | "mixed"): IconComponent {
  switch (action) {
    case "command":
      return RiTerminalBoxLine;
    case "read":
      return RiEyeLine;
    case "file-search":
      return RiSearchLine;
    case "edit":
      return RiEditBoxLine;
    case "search":
      return RiGlobalLine;
    case "mixed":
      return RiHammerLine;
  }
}

const programOf = (command: string) => command.trim().split(/\s+/)[0] ?? "";

function liveCommandLabel(command: string) {
  const program = programOf(command);
  return program === "" ? "Running command" : `Running ${program}`;
}

/** `formatSearchToolLabel` of t3code. */
const fileSearchLabel = (pattern: string, path: string | undefined) =>
  path === undefined ? `Searched ${pattern}` : `Searched ${pattern} in ${path}`;

/** The label of one call: `workEntryDisplayLabel`, or `liveWorkEntryLabel` while it runs. */
export function callLabel(call: WorkToolCall, live: boolean) {
  switch (call.name) {
    case "bash":
      return live ? liveCommandLabel(call.input.command) : call.input.command.trim();
    case "read_file":
    case "view_image":
      return `Read ${call.input.path}`;
    case "search_files":
      return fileSearchLabel(call.input.pattern, call.input.path);
    case "edit_file":
      return call.input.path;
    case "web_search":
      return `Searched ${call.input.query}`;
  }
}

function filesOf(call: WorkToolCall) {
  if (call.name === "read_file" || call.name === "view_image" || call.name === "edit_file") {
    return [call.input.path];
  }
  return [];
}

/** `toolGroupActionCount`: a read or an edit counts its files, once each. */
function actionCount(action: ToolAction, calls: ReadonlyArray<WorkToolCall>) {
  if (action !== "read" && action !== "edit") return calls.length;
  return new Set(calls.flatMap(filesOf)).size;
}

function actionLabel(action: ToolAction, count: number) {
  switch (action) {
    case "read":
      return `Read ${plural(count, "file")}`;
    case "edit":
      return `Changed ${plural(count, "file")}`;
    case "command":
      return `Ran ${plural(count, "command")}`;
    case "search":
      return `Searched the web ${plural(count, "time")}`;
    case "file-search":
      return "Searched files";
  }
}

const actionPriority = (action: ToolAction) => (action === "command" || action === "edit" ? 0 : 1);

function joinClauses(items: ReadonlyArray<string>) {
  if (items.length < 2) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

const sentenceCase = (label: string, index: number) =>
  index === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1);

function callsByAction(calls: ReadonlyArray<WorkToolCall>) {
  const groups = new Map<ToolAction, Array<WorkToolCall>>();
  for (const call of calls) {
    const action = actionOf(call);
    const group = groups.get(action);
    if (group) group.push(call);
    else groups.set(action, [call]);
  }
  return [...groups];
}

/** A8: `summarizeToolGroup` of t3code: the two most telling actions, then a count of the rest. */
export function summarizeToolGroup(calls: ReadonlyArray<WorkToolCall>) {
  const summaries = callsByAction(calls).map(([action, entries], index) => ({
    index,
    count: entries.length,
    priority: actionPriority(action),
    label: actionLabel(action, actionCount(action, entries)),
  }));
  const selected = [...summaries]
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .slice(0, 2)
    .sort((a, b) => a.index - b.index);
  const labels = selected.map(({ label }) => label);
  const remaining = calls.length - selected.reduce((count, group) => count + group.count, 0);
  const rest =
    remaining > 0 ? [`Performed ${remaining} other ${remaining === 1 ? "action" : "actions"}`] : [];
  return joinClauses([...labels, ...rest].map(sentenceCase));
}

export function summaryIcon(calls: ReadonlyArray<WorkToolCall>) {
  const actions = new Set(calls.map(actionOf));
  const [only] = actions;
  return actions.size === 1 && only !== undefined ? actionIcon(only) : actionIcon("mixed");
}

export const callFailed = (call: WorkToolCall) =>
  call.failed || (call.name === "bash" && call.output !== undefined && call.output.exitCode !== 0);

export const callPending = (call: WorkToolCall) => call.output === undefined && !call.failed;

export const failedLabel = (label: string) => `${label}, tool call failed`;

/** A18: `workEntryHiddenByToolCallVisibility` of t3code. "Hide successful" keeps failures and live calls. */
export function shownCalls(calls: ReadonlyArray<WorkToolCall>, visibility: ToolCallVisibility) {
  if (visibility === "showAll") return calls;
  if (visibility === "hideSuccessful") return calls.filter((call) => callPending(call) || callFailed(call));
  return [];
}

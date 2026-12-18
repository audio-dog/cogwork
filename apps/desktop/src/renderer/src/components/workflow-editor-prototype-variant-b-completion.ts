// PROTOTYPE — throwaway. The menu at the caret of the text column of variant B of the Workflow
// editor prototype (wayfinder ticket #1536): `@` in the instructions names a Cogwork Tool, a Skill
// or an MCP server, and a value of the front matter completes from the catalogs. Delete this file
// with the other workflow-editor-prototype files.

import { harnessOf, type HarnessKey } from "./workflow-editor-prototype-catalog";
import type { WorkflowEditorContextValue } from "./workflow-editor-prototype-context";
import { type McpServer, mcpServerStateLabels, type Mention } from "./workflow-editor-prototype-data";
import { splitDocument } from "./workflow-editor-prototype-document";
import { lineEndOf, lineStartOf } from "./workflow-editor-prototype-variant-b-lines";

type EditorMeta = WorkflowEditorContextValue["meta"];

export interface CompletionTrigger {
  /** `mention`: `@` in the instructions. Each other value is a key of the front matter. */
  readonly field: string;
  readonly query: string;
  /** The text from `start` to `end` is what a choice replaces. */
  readonly start: number;
  readonly end: number;
}

export interface CompletionItem {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  /** The text that goes into the document. */
  readonly insert: string;
  /** The state of an MCP server that is not ready. */
  readonly note: string | null;
  /** The MCP server that `requires` gets with this choice. */
  readonly server: string | null;
}

export interface CompletionGroup {
  readonly label: string;
  readonly items: ReadonlyArray<CompletionItem>;
}

/** Where the instructions start. A text with no front matter is all instructions. */
export const bodyStartOf = (text: string) => {
  const { frontMatter, body } = splitDocument(text);
  return frontMatter === null ? 0 : text.length - body.length;
};

const mentionBefore = /(?:^|[\s([{"'])@([\w-]*)$/;
const wordAfter = /^[\w-]*/;

const mentionTrigger = (text: string, caret: number): CompletionTrigger | undefined => {
  const match = mentionBefore.exec(text.slice(lineStartOf(text, caret), caret));
  if (!match) return undefined;
  const after = wordAfter.exec(text.slice(caret))?.[0] ?? "";
  const query = match[1];
  return { field: "mention", query, start: caret - query.length - 1, end: caret + after.length };
};

const valueBefore =
  /^\s*(?:- )?(when|workflow|harness|model|permission-mode|works-in|sends-to):[ \t]+([^#{[]*)$/;

const valueTrigger = (text: string, caret: number): CompletionTrigger | undefined => {
  const match = valueBefore.exec(text.slice(lineStartOf(text, caret), caret));
  if (!match) return undefined;
  const query = match[2];
  return { field: match[1], query, start: caret - query.length, end: lineEndOf(text, caret) };
};

/** The menu that the text before the caret opens. A selection opens no menu. */
export const completionTriggerOf = (text: string, caret: number) =>
  caret >= bodyStartOf(text) ? mentionTrigger(text, caret) : valueTrigger(text, caret);

const item = (key: string, description: string): CompletionItem => ({
  key,
  label: key,
  description,
  insert: key,
  note: null,
  server: null,
});

const serverNote = (server: McpServer | undefined) =>
  server === undefined || server.state === "ready" ? null : mcpServerStateLabels[server.state];

const mentionItem = (mention: Mention, servers: ReadonlyArray<McpServer>): CompletionItem => ({
  key: `${mention.kind}:${mention.name}`,
  label: mention.name,
  description: mention.description,
  insert: mention.insert,
  note: mention.kind === "server" ? serverNote(servers.find((server) => server.name === mention.name)) : null,
  server: mention.kind === "server" ? mention.name : null,
});

const mentionGroups = (meta: EditorMeta): ReadonlyArray<CompletionGroup> =>
  meta.catalogs.mentionGroups.map((group) => ({
    label: group.label,
    items: group.mentions.map((mention) => mentionItem(mention, meta.catalogs.servers)),
  }));

const triggerGroups = (meta: EditorMeta): ReadonlyArray<CompletionGroup> => {
  const groups = meta.view?.form === "message" ? ["Schedule"] : meta.catalogs.triggerGroups;
  return groups.map((group) => ({
    label: group,
    items: meta.catalogs.triggers
      .filter((entry) => entry.group === group)
      .map((entry) =>
        item(entry.key, entry.system === null ? entry.label : `${entry.label}, ${entry.system}`),
      ),
  }));
};

const plainName = /^[A-Za-z0-9][\w .-]*$/;

/** A name that YAML reads as a text with no quotes stays as it is. */
const yamlText = (name: string) =>
  plainName.test(name) ? name : `"${name.replaceAll('"', String.raw`\"`)}"`;

const workflowItem = (name: string, sentence: string): CompletionItem => ({
  key: name,
  label: name,
  description: sentence,
  insert: yamlText(name),
  note: null,
  server: null,
});

const harnessKeyOf = (meta: EditorMeta): HarnessKey => meta.view?.harness ?? "claude";

type GroupsOf = (meta: EditorMeta) => ReadonlyArray<CompletionGroup>;

const groupsOfField = new Map<string, GroupsOf>([
  ["mention", mentionGroups],
  ["when", triggerGroups],
  [
    "workflow",
    (meta) => [
      {
        label: "Workflows that start a Run",
        items: meta.workflows
          .filter((workflow) => workflow.form === "run" && workflow.name !== meta.view?.name)
          .map((workflow) => workflowItem(workflow.name, workflow.sentence)),
      },
    ],
  ],
  [
    "harness",
    (meta) => [
      { label: "Harnesses", items: meta.catalogs.harnesses.map((entry) => item(entry.key, entry.label)) },
    ],
  ],
  [
    "model",
    (meta) => [
      {
        label: `Models of ${harnessOf(harnessKeyOf(meta)).label}`,
        items: harnessOf(harnessKeyOf(meta)).models.map((model) => item(model.key, model.label)),
      },
    ],
  ],
  [
    "permission-mode",
    (meta) => [
      {
        label: "Permission modes",
        items: meta.catalogs.permissionModes.map((mode) => item(mode.key, mode.label)),
      },
    ],
  ],
  [
    "works-in",
    () => [
      {
        label: "Where a Run works",
        items: [item("worktree", "A worktree"), item("project", "The Project folder")],
      },
    ],
  ],
  [
    "sends-to",
    (meta) => [
      {
        label: "Chat threads",
        items: meta.catalogs.threads.map((thread) => item(thread.id, thread.title)),
      },
    ],
  ],
]);

const startsWithQuery = (candidate: CompletionItem, query: string) =>
  candidate.label.toLowerCase().startsWith(query);

/** A name that starts with the text is first, then a name that has it, then a description that has it. */
const rankOf = (candidate: CompletionItem, query: string) => {
  if (startsWithQuery(candidate, query)) return 0;
  if (candidate.label.toLowerCase().includes(query)) return 1;
  return candidate.description.toLowerCase().includes(query) ? 2 : undefined;
};

const ranked = (candidate: CompletionItem, query: string) => {
  const rank = rankOf(candidate, query);
  return rank === undefined ? [] : [{ candidate, rank }];
};

const filtered = (group: CompletionGroup, query: string): CompletionGroup => ({
  label: group.label,
  items: group.items
    .flatMap((candidate) => ranked(candidate, query))
    .toSorted((left, right) => left.rank - right.rank)
    .map((entry) => entry.candidate),
});

/** The groups of the menu, with only the rows that the text after the trigger finds. */
export const completionGroupsOf = (
  trigger: CompletionTrigger,
  meta: EditorMeta,
): ReadonlyArray<CompletionGroup> => {
  const query = trigger.query.trim().toLowerCase();
  return (groupsOfField.get(trigger.field)?.(meta) ?? [])
    .map((group) => filtered(group, query))
    .filter((group) => group.items.length > 0);
};

export interface OpenMenu {
  readonly trigger: CompletionTrigger;
  readonly groups: ReadonlyArray<CompletionGroup>;
  /** The rows of all groups, in the order of the menu. */
  readonly items: ReadonlyArray<CompletionItem>;
  readonly activeIndex: number;
  /** The place of the menu: the line from 1, and the columns from 0 of the text before the caret. */
  readonly line: number;
  readonly from: number;
  readonly to: number;
}

interface MenuRequest {
  readonly text: string;
  readonly caret: number;
  /** The row that the person went to. `null`: the row that the text finds best. */
  readonly index: number | null;
}

/** The first row whose name starts with the text, also when a group before it has a weaker row. */
const bestIndexOf = (items: ReadonlyArray<CompletionItem>, trigger: CompletionTrigger) => {
  const query = trigger.query.trim().toLowerCase();
  return Math.max(
    0,
    items.findIndex((candidate) => startsWithQuery(candidate, query)),
  );
};

const menuOf = (
  request: MenuRequest,
  trigger: CompletionTrigger,
  groups: ReadonlyArray<CompletionGroup>,
): OpenMenu => {
  const items = groups.flatMap((group) => group.items);
  // The place of a value has the space before it, so the place is never an empty text.
  const lead = trigger.field === "mention" ? 0 : 1;
  const from = trigger.start - lineStartOf(request.text, trigger.start) - lead;
  return {
    trigger,
    groups,
    items,
    activeIndex:
      request.index === null ? bestIndexOf(items, trigger) : Math.min(request.index, items.length - 1),
    line: request.text.slice(0, trigger.start).split("\n").length,
    from,
    to: from + lead + request.caret - trigger.start,
  };
};

/** A value that is complete needs no menu, so that Enter makes a new line. */
const isComplete = (menu: OpenMenu, text: string) =>
  menu.items.length === 1 && menu.items[0].insert === text.slice(menu.trigger.start, menu.trigger.end);

const shownMenu = (menu: OpenMenu, text: string) =>
  menu.items.length === 0 || isComplete(menu, text) ? null : menu;

/** The menu that the text before the caret opens, or `null`. */
export const openMenuOf = (request: MenuRequest, meta: EditorMeta) => {
  const trigger = completionTriggerOf(request.text, request.caret);
  return trigger === undefined
    ? null
    : shownMenu(menuOf(request, trigger, completionGroupsOf(trigger, meta)), request.text);
};

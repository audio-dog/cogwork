// PROTOTYPE — throwaway. The `@`, `$` and `/` menus of the composer of the chat home layout prototype
// (wayfinder ticket #1535), after t3code: `detectComposerTrigger` of `composer-logic.ts`, the items of
// `useComposerMenuItems.ts` and `composerSlashCommandSearch.ts`, the keys of `composerCommandKey.ts`,
// and the drawer of `ComposerCommandMenu.tsx`. The files, skills and Harness commands are mock data.
// Delete this file with the other layout-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { RiFileLine, RiFolderLine, RiQuestionAnswerLine, RiUserLine } from "@remixicon/react";
import type { RefObject } from "react";

import type { ComposerContext } from "../store/layout-prototype-chat";
import { useChatSession } from "./layout-prototype-chat-context";
import { useComposerHarness } from "./layout-prototype-composer-model";
import { useComposerUi } from "./layout-prototype-composer-ui";
import { usePrototype } from "./layout-prototype-context";
import { type Harness, projects } from "./layout-prototype-data";

type TriggerKind = "path" | "slash-command" | "skill";

interface ComposerTrigger {
  readonly kind: TriggerKind;
  readonly query: string;
  readonly rangeStart: number;
  readonly rangeEnd: number;
}

type ComposerSlashCommand = "model" | "side" | "btw" | "clear";

type ComposerMenuItem =
  | {
      readonly id: string;
      readonly type: "path";
      readonly pathKind: "file" | "folder";
      readonly label: string;
      readonly description: string;
    }
  | { readonly id: string; readonly type: "thread"; readonly label: string; readonly description: string }
  | {
      readonly id: string;
      readonly type: "slash-command";
      readonly command: ComposerSlashCommand;
      readonly label: string;
      readonly description: string;
    }
  | {
      readonly id: string;
      readonly type: "provider-slash-command";
      readonly label: string;
      readonly description: string;
    }
  | {
      readonly id: string;
      readonly type: "skill";
      readonly source: "repo" | "personal";
      readonly label: string;
      readonly description: string;
    };

const triggerPrefixes: ReadonlyArray<readonly [string, TriggerKind]> = [
  ["/", "slash-command"],
  ["$", "skill"],
  ["@", "path"],
];

/** `detectComposerTrigger`: the token before the caret opens a menu when it starts with `/`, `$` or `@`. */
function detectComposerTrigger(text: string, caret: number): ComposerTrigger | undefined {
  const before = text.slice(0, caret);
  const tokenStart = before.search(/\S*$/);
  const token = before.slice(tokenStart);
  const match = triggerPrefixes.find(([prefix]) => token.startsWith(prefix));
  if (!match) return undefined;
  return { kind: match[1], query: token.slice(1), rangeStart: tokenStart, rangeEnd: caret };
}

const triggerKey = (trigger: ComposerTrigger) => `${trigger.rangeStart}:${trigger.kind}`;

const mockFiles: ReadonlyArray<string> = [
  "apps/desktop/src/renderer/src/components/layout-prototype-composer.tsx",
  "apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx",
  "apps/desktop/src/renderer/src/components/layout-prototype-chat-provider.tsx",
  "apps/desktop/src/renderer/src/components/",
  "packages/ui/src/components/input-group.tsx",
  "packages/ui/src/styles/globals.css",
  "AGENTS.md",
  "CODING_STANDARDS.md",
  "docs/agents/product.md",
];

const mockSkills: ReadonlyArray<Extract<ComposerMenuItem, { type: "skill" }>> = [
  {
    id: "skill-tdd",
    type: "skill",
    source: "personal",
    label: "tdd",
    description: "Test-driven development. Use when the user wants to build features or fix bugs test-first.",
  },
  {
    id: "skill-diagnosing-bugs",
    type: "skill",
    source: "personal",
    label: "diagnosing-bugs",
    description: "Diagnosis loop for hard bugs and performance regressions.",
  },
  {
    id: "skill-code-review",
    type: "skill",
    source: "personal",
    label: "code-review",
    description: "Review changes since a fixed point along two axes — Standards and Spec.",
  },
  {
    id: "skill-shadcn",
    type: "skill",
    source: "repo",
    label: "shadcn",
    description: "Manages shadcn components and projects.",
  },
  {
    id: "skill-react-composition-patterns",
    type: "skill",
    source: "repo",
    label: "react-composition-patterns",
    description: "React composition patterns that scale.",
  },
];

const builtInCommands: ReadonlyArray<Extract<ComposerMenuItem, { type: "slash-command" }>> = [
  {
    id: "slash-model",
    type: "slash-command",
    command: "model",
    label: "/model",
    description: "Switch response model for this thread",
  },
  {
    id: "slash-side",
    type: "slash-command",
    command: "side",
    label: "/side",
    description: "Ask a side question in a new side chat",
  },
  { id: "slash-btw", type: "slash-command", command: "btw", label: "/btw", description: "Same as /side" },
  {
    id: "slash-clear",
    type: "slash-command",
    command: "clear",
    label: "/clear",
    description: "Start a fresh session; earlier messages stay visible",
  },
];

const harnessCommands: Readonly<Record<Harness, ReadonlyArray<readonly [string, string]>>> = {
  claude: [
    ["/compact", "Clear conversation history but keep a summary in context"],
    ["/review", "Review a pull request"],
    ["/init", "Initialize a new CLAUDE.md file with codebase documentation"],
  ],
  codex: [
    ["/review", "Review my current changes and find issues"],
    ["/diff", "Show git diff (including untracked files)"],
    ["/compact", "Summarize conversation to prevent hitting the context limit"],
  ],
  cursor: [["/summarize", "Summarize the conversation to free context"]],
};

const promptStartOnly: ReadonlyArray<ComposerSlashCommand> = ["side", "btw", "clear"];

/** `slashCommandItemsForPromptPosition`: Harness commands, `/side`, `/btw` and `/clear` only open a message. */
function slashItems(harness: Harness, atPromptStart: boolean): ReadonlyArray<ComposerMenuItem> {
  const provider: ReadonlyArray<ComposerMenuItem> = harnessCommands[harness].map(([label, description]) => ({
    id: `provider-${label}`,
    type: "provider-slash-command",
    label,
    description,
  }));
  if (atPromptStart) return [...builtInCommands, ...provider];
  return builtInCommands.filter((item) => !promptStartOnly.includes(item.command));
}

const baseName = (path: string) => path.replace(/\/$/, "").split("/").at(-1) ?? path;
const dirName = (path: string) => path.replace(/\/$/, "").split("/").slice(0, -1).join("/");

function matchScore(item: ComposerMenuItem, query: string) {
  const label = item.label.toLowerCase().replace(/^\//, "");
  if (label.startsWith(query)) return 0;
  if (label.includes(query)) return 1;
  if (item.description.toLowerCase().includes(query)) return 2;
  return undefined;
}

function scored(item: ComposerMenuItem, query: string) {
  const score = matchScore(item, query);
  return score === undefined ? [] : [{ item, score }];
}

function rankItems(items: ReadonlyArray<ComposerMenuItem>, rawQuery: string) {
  const query = rawQuery.toLowerCase();
  return items
    .flatMap((item) => scored(item, query))
    .toSorted((left, right) => left.score - right.score)
    .map((entry) => entry.item);
}

const contextOf = (item: ComposerMenuItem): ComposerContext | undefined => {
  if (item.type === "path") return { id: item.id, kind: "file", label: item.label };
  if (item.type === "thread") return { id: item.id, kind: "thread", label: item.label };
  if (item.type === "skill") return { id: item.id, kind: "skill", label: item.label };
  return undefined;
};

/** F11: the menu of the token before the caret, and what a pick does. */
export function useComposerMenu(textareaRef: RefObject<HTMLTextAreaElement | null>) {
  const { state, actions, meta } = useChatSession();
  const { meta: layout } = usePrototype();
  const ui = useComposerUi();
  const harness = useComposerHarness();
  const detected = detectComposerTrigger(state.draft, ui.caret);
  const trigger = detected && ui.dismissedTrigger !== triggerKey(detected) ? detected : undefined;

  function itemsOf(open: ComposerTrigger): ReadonlyArray<ComposerMenuItem> {
    if (open.kind === "skill") return mockSkills;
    if (open.kind === "slash-command") {
      return slashItems(harness, state.draft.slice(0, open.rangeStart).trim() === "");
    }
    const files: ReadonlyArray<ComposerMenuItem> = mockFiles.map((path) => ({
      id: `path-${path}`,
      type: "path",
      pathKind: path.endsWith("/") ? "folder" : "file",
      label: baseName(path),
      description: dirName(path),
    }));
    const projectFolders: ReadonlyArray<ComposerMenuItem> = projects.map((project) => ({
      id: `project-${project.name}`,
      type: "path",
      pathKind: "folder",
      label: project.name,
      description: "Project",
    }));
    const threadItems: ReadonlyArray<ComposerMenuItem> = layout.threads
      .filter((thread) => thread.id !== meta.thread.id)
      .map((thread) => ({
        id: `thread-${thread.id}`,
        type: "thread",
        label: thread.title,
        description: thread.project ?? "No project",
      }));
    return [...files, ...projectFolders, ...threadItems];
  }

  const items = trigger ? rankItems(itemsOf(trigger), trigger.query) : [];
  const activeIndex = Math.min(ui.menuIndex, Math.max(items.length - 1, 0));

  function replaceToken(open: ComposerTrigger, replacement: string) {
    const next = state.draft.slice(0, open.rangeStart) + replacement + state.draft.slice(open.rangeEnd);
    const caret = open.rangeStart + replacement.length;
    actions.setDraft(next);
    ui.setCaret(caret);
    ui.setMenuIndex(0);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(caret, caret);
    });
  }

  function runSlashCommand(open: ComposerTrigger, command: ComposerSlashCommand) {
    if (command === "side" || command === "btw") {
      replaceToken(open, `/${command} `);
      return;
    }
    replaceToken(open, "");
    if (command === "model") ui.setModelPickerOpen(true);
    if (command === "clear") actions.setFreshSession(true);
  }

  function pick(item: ComposerMenuItem) {
    if (!trigger) return;
    if (item.type === "slash-command") {
      runSlashCommand(trigger, item.command);
      return;
    }
    if (item.type === "provider-slash-command") {
      replaceToken(trigger, `${item.label} `);
      return;
    }
    replaceToken(trigger, "");
    const context = contextOf(item);
    if (context && !state.contexts.some((candidate) => candidate.id === context.id)) {
      actions.addContext(context);
    }
  }

  return {
    trigger,
    items,
    activeIndex,
    pick,
    highlight: ui.setMenuIndex,
    move: (delta: number) =>
      ui.setMenuIndex((activeIndex + delta + items.length) % Math.max(items.length, 1)),
    pickActive: () => {
      const item = items[activeIndex];
      if (item) pick(item);
      return item !== undefined;
    },
    dismiss: () => {
      if (trigger) ui.setDismissedTrigger(triggerKey(trigger));
    },
  };
}

export type ComposerMenu = ReturnType<typeof useComposerMenu>;

const listLabels: Readonly<Record<TriggerKind, string>> = {
  path: "Files and folders",
  "slash-command": "Commands",
  skill: "Skills",
};

const emptyTexts: Readonly<Record<TriggerKind, string>> = {
  path: "No matching files or folders.",
  "slash-command": "No matching command.",
  skill: "No skills found. Try / to browse provider commands.",
};

function MenuItemIcon({ item }: { item: ComposerMenuItem }) {
  if (item.type === "path" && item.pathKind === "folder") {
    return <RiFolderLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />;
  }
  if (item.type === "path")
    return <RiFileLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />;
  if (item.type === "thread") {
    return <RiQuestionAnswerLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />;
  }
  return null;
}

/** `SkillSourceBadge` with the skill suffix, as the `$` menu shows it. */
function SkillSourceBadge({ source }: { source: "repo" | "personal" }) {
  if (source === "repo") {
    return (
      <Badge variant="secondary" className="ms-auto">
        <RiFolderLine data-icon="inline-start" />
        Repo Skill
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="ms-auto">
      <RiUserLine data-icon="inline-start" />
      Personal Skill
    </Badge>
  );
}

function MenuRow({
  item,
  index,
  active,
  menu,
}: {
  item: ComposerMenuItem;
  index: number;
  active: boolean;
  menu: ComposerMenu;
}) {
  return (
    <li>
      <button
        type="button"
        tabIndex={-1}
        data-highlighted={active || undefined}
        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => {
          if (!active) menu.highlight(index);
        }}
        onClick={() => menu.pick(item)}
      >
        <MenuItemIcon item={item} />
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="max-w-[45%] min-w-0 shrink-0 truncate text-xs font-medium">{item.label}</span>
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{item.description}</span>
          {item.type === "skill" && <SkillSourceBadge source={item.source} />}
        </span>
      </button>
    </li>
  );
}

/** The drawer of `ComposerCommandMenu`: it tucks its bottom under the card, as t3code attaches it. */
export function ComposerCommandMenu({ menu, trigger }: { menu: ComposerMenu; trigger: TriggerKind }) {
  return (
    <div
      data-composer-command-drawer=""
      className="absolute inset-x-[1.375rem] bottom-[calc(100%-1rem-1px)] overflow-hidden rounded-t-2xl border border-b-0 bg-popover pb-[calc(1rem+1px)] text-popover-foreground shadow-md"
    >
      {menu.items.length > 0 ? (
        <ul aria-label={listLabels[trigger]} className="flex max-h-72 flex-col gap-px overflow-y-auto p-1">
          {menu.items.map((item, index) => (
            <MenuRow
              key={item.id}
              item={item}
              index={index}
              active={index === menu.activeIndex}
              menu={menu}
            />
          ))}
        </ul>
      ) : (
        <p className="px-5 pt-3.5 pb-3 text-xs text-muted-foreground">{emptyTexts[trigger]}</p>
      )}
    </div>
  );
}

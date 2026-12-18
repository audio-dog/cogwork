// PROTOTYPE — throwaway. The instructions as a text field in the reading view of variant C of the
// Workflow editor, for a correction by hand: `@` opens a menu of the Cogwork Tools, the Skills and
// the MCP servers, and a choice writes the name into the text (wayfinder ticket #1536). Delete this
// file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Textarea } from "@cogwork/ui/components/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiAtLine, RiMagicLine, RiPlugLine, RiToolsLine } from "@remixicon/react";
import { type KeyboardEvent, type RefObject, useRef } from "react";

import { variantCAtoms } from "../store/workflow-editor-prototype-variant-c";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import {
  mcpServerStateLabels,
  type Mention,
  type MentionGroup,
  type MentionKind,
} from "./workflow-editor-prototype-data";
import { writeBody, writeFrontMatter } from "./workflow-editor-prototype-document";
import { useVariantC } from "./workflow-editor-prototype-variant-c-context";
import { PartHeading } from "./workflow-editor-prototype-variant-c-marks";

export const mentionIcons: Readonly<Record<MentionKind, typeof RiToolsLine>> = {
  tool: RiToolsLine,
  skill: RiMagicLine,
  server: RiPlugLine,
};

interface MentionToken {
  /** The place of the `@` in the instructions. */
  readonly start: number;
  readonly query: string;
}

/** The `@` and the letters after it, when the caret is at their end. */
const tokenBefore = (body: string, caret: number): MentionToken | undefined => {
  const found = /(?:^|[\s(])@([\w-]*)$/.exec(body.slice(0, caret));
  return found ? { start: caret - found[1].length - 1, query: found[1].toLowerCase() } : undefined;
};

const matching = (groups: ReadonlyArray<MentionGroup>, query: string): ReadonlyArray<MentionGroup> =>
  groups.map((group) => ({
    kind: group.kind,
    label: group.label,
    mentions: group.mentions.filter((mention) => mention.name.includes(query)),
  }));

/** The `@` menu of the instructions field: the token before the caret, the rows, and what a pick does. */
function useMentionMenu(fieldRef: RefObject<HTMLTextAreaElement | null>) {
  const { state, actions, meta } = useWorkflowEditor();
  const [menu, setMenu] = useAtom(variantCAtoms.mentionMenu(state.workflowId));
  const found = tokenBefore(state.body, menu.caret);
  const token = found !== undefined && found.start !== menu.dismissedAt ? found : undefined;
  const groups = token === undefined ? [] : matching(meta.catalogs.mentionGroups, token.query);
  const mentions = groups.flatMap((group) => group.mentions);
  const preferred = mentions.findIndex((mention) => mention.name.startsWith(token?.query ?? ""));
  const activeIndex = Math.min(menu.index ?? Math.max(preferred, 0), Math.max(mentions.length - 1, 0));

  const placeCaret = (caret: number) =>
    requestAnimationFrame(() => {
      fieldRef.current?.focus();
      fieldRef.current?.setSelectionRange(caret, caret);
    });

  const pick = (mention: Mention) => {
    if (token === undefined) return;
    const body = `${state.body.slice(0, token.start)}${mention.insert}${state.body.slice(menu.caret)}`;
    const requires = meta.view?.requires ?? [];
    const required =
      mention.kind !== "server" || meta.view?.form !== "run" || requires.includes(mention.name);
    const withBody = writeBody(state.text, body);
    // One write for the text and for `requires`: each action of the editor starts from the draft of
    // the last render, so a second action in this handler drops the first.
    actions.setText(
      required ? withBody : writeFrontMatter(withBody, ["requires"], [...requires, mention.name]),
    );
    const caret = token.start + mention.insert.length;
    setMenu({ caret, index: null, dismissedAt: null });
    placeCaret(caret);
  };

  return {
    open: token !== undefined,
    groups,
    mentions,
    activeIndex,
    pick,
    pickActive: () => {
      const mention = mentions[activeIndex];
      if (mention !== undefined) pick(mention);
    },
    move: (delta: number) =>
      setMenu({
        caret: menu.caret,
        index: (activeIndex + delta + mentions.length) % Math.max(mentions.length, 1),
        dismissedAt: menu.dismissedAt,
      }),
    highlight: (index: number) => setMenu({ caret: menu.caret, index, dismissedAt: menu.dismissedAt }),
    dismiss: () => setMenu({ caret: menu.caret, index: null, dismissedAt: token?.start ?? null }),
    setCaret: (caret: number) => setMenu({ caret, index: null, dismissedAt: menu.dismissedAt }),
    /** Writes an `@` at the caret, which opens the menu. */
    start: () => {
      const caret = fieldRef.current?.selectionStart ?? state.body.length;
      const before = state.body.slice(0, caret);
      const gap = before === "" || /\s$/.test(before) ? "" : " ";
      actions.setBody(`${before}${gap}@${state.body.slice(caret)}`);
      setMenu({ caret: caret + gap.length + 1, index: null, dismissedAt: null });
      placeCaret(caret + gap.length + 1);
    },
  };
}

type MentionMenu = ReturnType<typeof useMentionMenu>;

function MentionRow({ mention, menu }: { mention: Mention; menu: MentionMenu }) {
  const { meta } = useWorkflowEditor();
  const Icon = mentionIcons[mention.kind];
  const index = menu.mentions.indexOf(mention);
  const active = index === menu.activeIndex;
  const server = meta.catalogs.servers.find(
    (candidate) => mention.kind === "server" && candidate.name === mention.name,
  );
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
        onClick={() => menu.pick(mention)}
      >
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="shrink-0 font-mono text-xs font-medium">{mention.name}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {server === undefined ? mention.description : mcpServerStateLabels[server.state]}
        </span>
      </button>
    </li>
  );
}

function MentionMenuPanel({ menu }: { menu: MentionMenu }) {
  return (
    <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
      {menu.groups.map(
        (group) =>
          group.mentions.length > 0 && (
            <section key={group.kind} aria-label={group.label}>
              <p className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">{group.label}</p>
              <ul className="flex flex-col gap-px">
                {group.mentions.map((mention) => (
                  <MentionRow key={mention.name} mention={mention} menu={menu} />
                ))}
              </ul>
            </section>
          ),
      )}
      {menu.mentions.length === 0 && (
        <p className="px-2 py-2 text-xs text-muted-foreground">
          No Cogwork Tool, Skill or MCP server has this name.
        </p>
      )}
    </div>
  );
}

function menuKey(event: KeyboardEvent<HTMLTextAreaElement>, menu: MentionMenu) {
  if (event.key === "Escape") {
    menu.dismiss();
    return true;
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    menu.move(event.key === "ArrowDown" ? 1 : -1);
    return true;
  }
  if (event.key !== "Enter" && event.key !== "Tab") return false;
  menu.pickActive();
  return true;
}

/** The part "Instructions" while a person changes the text by hand. */
export function InstructionsEditor({ children }: { children: string }) {
  const { state, actions } = useWorkflowEditor();
  const variant = useVariantC();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const menu = useMentionMenu(fieldRef);
  return (
    <section className="flex flex-col gap-2">
      <div className="-my-1 flex h-6 items-center gap-1">
        <PartHeading>{children}</PartHeading>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="Name a Cogwork Tool, a Skill or an MCP server"
                className="ml-auto text-muted-foreground"
                onClick={menu.start}
              />
            }
          >
            <RiAtLine />
          </TooltipTrigger>
          <TooltipContent side="top">Name a Cogwork Tool, a Skill or an MCP server</TooltipContent>
        </Tooltip>
        <Button size="xs" variant="outline" onClick={() => variant.actions.setInstructionsEditing(false)}>
          Done
        </Button>
      </div>
      <div className="relative">
        <Textarea
          ref={fieldRef}
          aria-label={children}
          value={state.body}
          spellCheck={false}
          className={cn("max-h-[26rem] min-h-40 px-3 py-2.5 leading-relaxed md:text-sm")}
          onChange={(event) => {
            actions.setBody(event.currentTarget.value);
            menu.setCaret(event.currentTarget.selectionStart);
          }}
          onSelect={(event) => menu.setCaret(event.currentTarget.selectionStart)}
          onKeyDown={(event) => {
            if (menu.open && !event.nativeEvent.isComposing && menuKey(event, menu)) event.preventDefault();
          }}
        />
        {menu.open && <MentionMenuPanel menu={menu} />}
      </div>
    </section>
  );
}

// PROTOTYPE — throwaway. The mention menu of the instructions in variant A of the Workflow editor
// (wayfinder ticket #1536): the Cogwork Tools, the Skills and the MCP servers, at the caret, after
// the `@` menu of the chat composer. Delete this file with the other workflow-editor-prototype
// files.

import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiAtLine, RiPlugLine, RiSparkling2Line, RiToolsLine } from "@remixicon/react";

import type { CaretAnchor } from "../store/workflow-editor-prototype-variant-a";
import { mcpServerStateLabels, type MentionKind } from "./workflow-editor-prototype-data";
import { useComposer } from "./workflow-editor-prototype-variant-a-composer-context";
import type { MentionRow, MentionRowGroup } from "./workflow-editor-prototype-variant-a-composer-mentions";

/** Yellow text on the card is hard to read, so warning text is the warning colour made darker. */
export const warningTextClassName = "text-[color:color-mix(in_oklch,var(--warning),var(--foreground)_45%)]";

export function MentionKindIcon({ kind }: { kind: MentionKind }) {
  if (kind === "server") return <RiPlugLine aria-hidden />;
  if (kind === "skill") return <RiSparkling2Line aria-hidden />;
  return <RiToolsLine aria-hidden />;
}

function ServerStateNote({ row }: { row: MentionRow }) {
  if (row.serverState === null || row.serverState === "ready") return null;
  return (
    <span className={`shrink-0 text-xs ${warningTextClassName}`}>
      {mcpServerStateLabels[row.serverState]}
    </span>
  );
}

function MentionMenuRow({ row }: { row: MentionRow }) {
  const { state, actions } = useComposer();
  const active = row.index === state.activeIndex;
  return (
    <li>
      <button
        type="button"
        tabIndex={-1}
        data-wfa-mention-row={row.index}
        data-highlighted={active || undefined}
        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
        // The field keeps the focus, so the arrow keys and the next letters still go to it.
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => {
          if (!active) actions.highlight(row.index);
        }}
        onClick={() => actions.pick(row.mention)}
      >
        <MentionKindIcon kind={row.mention.kind} />
        <span className="shrink-0 text-xs font-medium">{row.mention.name}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {row.mention.description}
        </span>
        <ServerStateNote row={row} />
      </button>
    </li>
  );
}

function MentionMenuGroup({ group }: { group: MentionRowGroup }) {
  return (
    <li>
      <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">{group.label}</div>
      <ul aria-label={group.label} className="flex flex-col gap-px">
        {group.rows.map((row) => (
          <MentionMenuRow key={row.mention.name} row={row} />
        ))}
      </ul>
    </li>
  );
}

const menuPlace = (anchor: CaretAnchor) =>
  anchor.above ? { left: anchor.left, bottom: anchor.bottom } : { left: anchor.left, top: anchor.top };

/** Open point 2: the menu of `@`, at the line of the caret. */
export function MentionMenu() {
  const { state } = useComposer();
  if (state.token === undefined || state.anchor === null) return null;
  return (
    <div
      data-wfa-mention-menu=""
      style={menuPlace(state.anchor)}
      className="absolute z-20 my-1 w-88 max-w-full overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-md"
    >
      {state.rows.length === 0 ? (
        <p className="px-3 py-2.5 text-xs text-muted-foreground">
          No Cogwork Tool, Skill or MCP server has this name.
        </p>
      ) : (
        <ul className="flex max-h-72 flex-col overflow-y-auto p-1 pt-0">
          {state.groups.map((group) => (
            <MentionMenuGroup key={group.kind} group={group} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** The same menu for a person who does not know the key: the button types the `@`. */
export function MentionButton() {
  const { actions } = useComposer();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Add a Tool, a Skill or an MCP server"
            className="text-muted-foreground"
            onMouseDown={(event) => event.preventDefault()}
            onClick={actions.insertAtSign}
          />
        }
      >
        <RiAtLine />
      </TooltipTrigger>
      <TooltipContent side="top">Add a Tool, a Skill or an MCP server</TooltipContent>
    </Tooltip>
  );
}

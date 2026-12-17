// PROTOTYPE — throwaway. The menu at the caret of the text column of variant B of the Workflow
// editor prototype (wayfinder ticket #1536): the Cogwork Tools, the Skills and the MCP servers after
// `@` in the instructions, and the values of a setting in the front matter. The text field keeps
// the focus, and its keys move in the menu. Delete this file with the other
// workflow-editor-prototype files.

import { Badge } from "@cogwork/ui/components/badge";

import type { CompletionGroup, CompletionItem } from "./workflow-editor-prototype-variant-b-completion";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";

function MenuRow({ item }: { item: CompletionItem }) {
  const { state, actions } = useDocumentEditor();
  const index = state.menu?.items.indexOf(item) ?? -1;
  const active = index === state.menu?.activeIndex;
  return (
    <li>
      <button
        type="button"
        tabIndex={-1}
        data-highlighted={active || undefined}
        className="flex w-full cursor-default items-center gap-2 rounded-md px-2 py-1 text-left outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => {
          if (!active) actions.highlightInMenu(index);
        }}
        onClick={() => actions.pickFromMenu(item)}
      >
        <span className="shrink-0 font-mono text-xs">{item.label}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{item.description}</span>
        {item.note !== null && <Badge variant="outline">{item.note}</Badge>}
      </button>
    </li>
  );
}

function MenuGroup({ group }: { group: CompletionGroup }) {
  return (
    <li>
      <div className="px-2 pt-1.5 pb-0.5 text-xs font-medium text-muted-foreground">{group.label}</div>
      <ul aria-label={group.label} className="flex flex-col gap-px">
        {group.items.map((item) => (
          <MenuRow key={item.key} item={item} />
        ))}
      </ul>
    </li>
  );
}

export function CompletionMenu() {
  const { state, meta } = useDocumentEditor();
  if (state.menu === null) return null;
  return (
    <div
      ref={meta.menuRef}
      className="wfb-menu overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10"
    >
      <ul className="flex max-h-72 flex-col overflow-y-auto p-1">
        {state.menu.groups.map((group) => (
          <MenuGroup key={group.label} group={group} />
        ))}
      </ul>
    </div>
  );
}

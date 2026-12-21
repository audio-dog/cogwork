# Workflows and Runs layout, and the prototype switcher

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: `layout-prototype-frame.tsx`, `layout-prototype-runs-*.tsx` (ticket #1755) and `prototype-switcher.tsx` (9 files).

## Rows

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `layout-prototype-frame.tsx` | `IconLink` | `Button` with `aria-pressed` and a variant that changes with the state ("secondary" or "ghost"): the Workflows toggle of the sidebar footer | `toggle.tsx`: `Toggle` | It is the `render` of a `TooltipTrigger`. The same component makes the plain "Usage" button, which then sends `aria-pressed="false"` with no toggle job. `Toggle` has no icon size and its pressed look is `bg-muted`. |
| `layout-prototype-runs-variant-a.tsx` | `ModeTabs` | `span` count pill in a `TabsTrigger`: `rounded-full bg-warning/20 px-1.5 text-[10px] leading-4 tabular-nums` | `badge.tsx`: `Badge` | `Badge` has no warning variant and is larger (`h-5 px-2 text-xs`). Variants B and D copy the same pill. |
| `layout-prototype-runs-variant-b.tsx` | `FilterChips` | Segmented single choice (All, Chats, Runs, Needs you) made of `Button`s with a variant by state. No `aria-pressed` and no group | `toggle-group.tsx`: `ToggleGroup`, `ToggleGroupItem`; or `tabs.tsx`: `Tabs`, `TabsList`, `TabsTrigger` (as `FilterBar` of variant C) | One filter is always on. The row wraps and holds the Workflow filter menu at `ml-auto`. `ToggleGroup` is `w-fit` with no wrap. No item size is equal to `xs`. |
| `layout-prototype-runs-variant-b.tsx` | `FilterChips` | `span` count pill in the "Needs you" button | `badge.tsx`: `Badge` | Same as `ModeTabs`. |
| `layout-prototype-runs-variant-d.tsx` | `FilterChips` | Three `Button`s with `aria-pressed` and a variant by state | `toggle-group.tsx`: `ToggleGroup`, `ToggleGroupItem` | Comment: "No chip pressed is "All": a press on the pressed chip lets it go." That is a single `ToggleGroup` with an empty value permitted. The smallest `ToggleGroupItem` is `sm` (`h-7 px-2.5`). The chips hide below 14rem by a container query. |
| `layout-prototype-runs-variant-d.tsx` | `WaitingCount` | `span` count pill: `rounded-full bg-warning/20 px-1.5 text-[10px] leading-4 tabular-nums` | `badge.tsx`: `Badge` | Used in a `Button`, a `DropdownMenuTrigger` and a `DropdownMenuRadioItem`. Same risk as `ModeTabs`. |

## Scroll regions

Each row is a scroll region made with an `overflow-*` class. The part is `scroll-area.tsx`: `ScrollArea`.

| File | Component | What scrolls |
| --- | --- | --- |
| `layout-prototype-runs-variant-b.tsx` | `WorkflowsSection` | The list of Workflows in the sidebar section (`max-h-36 overflow-y-auto` on the part `SidebarMenu`) |
| `layout-prototype-runs-variant-c.tsx` | `RunsTable` | The Runs table: `div` `min-h-0 flex-1 overflow-y-auto` around `Table` |

## Looked at, and a part does not fit

| File | Component | What | Part | Reason |
| --- | --- | --- | --- | --- |
| `layout-prototype-frame.tsx`, `layout-prototype-runs-variant-c.tsx` | `WorkflowCrumb`, `RunsCrumb` | Breadcrumb: `nav`, `ol`, `li`, "/" | none | `packages/ui` has no breadcrumb part. shadcn has one, so the build can add it with the CLI. |
| `layout-prototype-frame.tsx` | `UndoNoticeShown` | `<output>` "Settled, Undo" text that goes away after 5 s | `alert.tsx` | One line of text in the sidebar footer with no box. `packages/ui` has no toast part. |
| `layout-prototype-frame.tsx` | `PanelRegion` | `aside` right panel `w-[min(540px,45%)] border-l`, shown by state | `resizable.tsx`; `sheet.tsx` | A fixed width with no drag handle. It is a column in the flow, not an overlay. |
| `layout-prototype-frame.tsx` | `SidebarResize` | `SidebarResizeHandle` from `./sidebar-resize` | `sidebar.tsx`: `SidebarRail` | Not a prototype file. It is a component of the app, out of scope. |
| `layout-prototype-runs-strip.tsx` | `RunStatusLabel` | `span` icon and status word in a colour | `badge.tsx` | No background, border or padding. |
| `layout-prototype-runs-list.tsx`, `layout-prototype-runs-variant-d.tsx` | `FilterTriggerLabel`, `FilterMenu` | Dot `absolute size-1.5 rounded-full` on a trigger | `badge.tsx` | A status dot. No part gives a dot. |
| `layout-prototype-runs-list.tsx`, `layout-prototype-runs-variant-b.tsx` | `GroupedRunList`, `WorkflowsSection` | Count as plain text in a `SidebarGroupLabel` | `sidebar.tsx`: `SidebarMenuBadge` | Plain text in a group label. `SidebarMenuBadge` is `absolute` in a `SidebarMenuItem`. |
| `layout-prototype-runs-variant-c.tsx` | `WorkflowsEntry` | `<button type="button" aria-label>` as `render` of `SidebarMenuSubButton` | `button.tsx` | Render prop. The default element of the part is `a`. |
| `prototype-switcher.tsx` | `PrototypeSwitcher` | Floating pill bar: `rounded-full border bg-foreground/5 shadow-lg backdrop-blur-md` | `menubar.tsx`; `card.tsx` | A throwaway bar, hidden in a production build. It holds buttons and has no menus of its own. It uses `Button`, `Popover*`, `Separator`. |

## Files with no row

`layout-prototype-runs-bar.tsx` (prototype bar), `layout-prototype-runs-list.tsx` (`Sidebar*`, `DropdownMenu*`, `Tooltip`, `Button`), `layout-prototype-runs-strip.tsx` (uses `Empty`), `layout-prototype-runs-variant-c.tsx` (`Table*`, `Tabs*`, `Collapsible*`, `Sidebar*`, `SidebarMenuBadge`, `Empty`), `prototype-switcher.tsx`.

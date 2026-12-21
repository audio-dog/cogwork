# Settings pages: Source control, Threads, Tools, Worktrees

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: `settings-prototype-page-source-control*.tsx`, `settings-prototype-page-threads*.tsx`, `settings-prototype-page-tools*.tsx`, `settings-prototype-page-worktrees*.tsx`, `settings-prototype-page-registry.tsx` (16 files, ticket #1739).

## Source control

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-source-control-hosts.tsx` | `HostAccounts` | `<span className="text-xs font-medium">` host name as the visible label of a `Switch`, and `<span>` "Account" as the visible label of a `Select`, in `flex justify-between` divs | `field.tsx`: `Field` (`orientation="horizontal"`), `FieldLabel`, `FieldContent`, `FieldDescription` | The controls have only an `aria-label`. The text is not a `<label>`. "Signed in as …" is the description. |
| `settings-prototype-page-source-control-hosts.tsx` | `TokenSettings` | Two `div.grid.gap-1.5` groups of `Label` and `Input`, with a help `<p>` above | `field.tsx`: `FieldGroup`, `Field`, `FieldLabel`, `FieldDescription` | Small: `Label` and `Input` are the parts. The token `Input` has a `Label` and also an `aria-label`. |
| `settings-prototype-page-source-control-row.tsx` | `DiscoveryRow` | `Button` with `aria-expanded`, an `onClick` toggle and a chevron (`rotate-180`) that controls a `Collapsible open={isExpanded}` | `collapsible.tsx`: `CollapsibleTrigger` (`render={<Button size="icon-xs" variant="ghost"/>}`) | The file imports `Collapsible` and `CollapsibleContent` but not `CollapsibleTrigger`. The button is outside the `Collapsible` root, so the root must wrap the full row. A search jump also opens the row. |
| `settings-prototype-page-source-control-row.tsx` | `DiscoveryRow` | List row by hand: icon with status dot, title, note, badge, summary line, actions. `px-3 py-3 hover:bg-muted/20 first:rounded-t-xl last:rounded-b-xl` | `item.tsx`: `Item`, `ItemMedia`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions` | It is also a search target (`ref`, `tabIndex={-1}`). `Item` adds `rounded-lg border` and `flex-wrap`. The folded content is below the row. |
| `settings-prototype-page-source-control-trackers.tsx` | `LinearTrackerRow` | `title={<label htmlFor={apiKeyInputId}>Personal API key</label>}` passed to the shared `SettingsRow` | `label.tsx`: `Label`; or `field.tsx`: `FieldLabel` | The shared row puts the title in an `<h3>`, so the `<label>` is in a heading and has no class. The Harnesses page does the same in four components. |

## Threads

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-threads-snooze.tsx` | `DurationFields` | Number stepper: ghost `Button` −, `Input type="number"`, ghost `Button` + in a `div.flex.w-32.gap-0.5` | `input-group.tsx`: `InputGroup`, `InputGroupInput`, `InputGroupAddon`, `InputGroupButton` | Doubt: `Button` and `Input` are the parts. Only the group is by hand. `InputGroup` puts one border around the three. `packages/ui` has no number-field part. |
| `settings-prototype-page-threads-snooze.tsx` | `SnoozeOptionList` | `<fieldset aria-label="Snooze option N" className="flex min-w-0 flex-wrap items-center gap-2">` around the fields of one option | `field.tsx`: `FieldSet`, with `FieldLegend` (`className="sr-only"`) | `FieldSet` gives this group. It is `flex flex-col gap-4`, so it needs `flex-row flex-wrap items-center gap-2 min-w-0`. |

## Tools

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-tools-agents.tsx` | `AgentMcpServerRow` | Table row by hand with CSS grid and subgrid: `div.grid … px-4 py-2 hover:bg-muted/25 border-t` and four cell `div`s | `table.tsx`: `TableRow`, `TableCell` | Below a container width of 42rem the cells stack. A `<tr>` cannot do that with no change of `display`. `TableCell` is `p-2 whitespace-nowrap`. |
| `settings-prototype-page-tools-agents.tsx` | `AgentMcpServersSection` | Table by hand: grid `div` (`agentGrid`) and a heading row `div aria-hidden` with `span`s "Server", "Address or command", "From" | `table.tsx`: `Table`, `TableHeader`, `TableRow`, `TableHead`, `TableBody` | The heading row is `aria-hidden` and hidden when narrow, so the columns have no semantics. `Table` adds an `overflow-x-auto` wrapper. `TableHead` is `h-10 font-medium`. The class constants are in `settings-prototype-page-tools-parts.tsx`. |
| `settings-prototype-page-tools-agents.tsx` | `AgentMcpServersSection` | Empty state made with the shared `SettingsRow`: title "No MCP servers found" and a description | `empty.tsx`: `Empty`, `EmptyHeader`, `EmptyTitle`, `EmptyDescription` | Two lines, aligned left, in the group. `Empty` centres and adds `p-6`. |
| `settings-prototype-page-tools-dialog.tsx` | `ClientRegistration` | `<span className="text-sm leading-none font-medium">Client registration</span>` as the visible label of a `ToggleGroup`, and a help `<p>` | `field.tsx`: `FieldSet`, `FieldLegend` (`variant="label"`), `FieldDescription`; or `label.tsx`: `Label` | The span copies the classes of `Label`. The `ToggleGroup` has its name from `aria-label`, not from this text. |
| `settings-prototype-page-tools-dialog.tsx` | `Field` | Local component with the name `Field`: `<label className="grid gap-1.5 text-sm">` around a `<span className="font-medium">`, the control and `ProblemText` | `field.tsx`: `Field`, `FieldLabel`, `FieldError`; `label.tsx`: `Label` | The name is the same as the part: a name collision at the swap. The label wraps the control, so there is no `htmlFor` and no `id`. The part needs them. It is used 8 times. |
| `settings-prototype-page-tools-dialog.tsx` | `McpServerForm` | `<span className="text-sm leading-none font-medium">` heading "Environment variables" or "Headers", rows and a help `<p>`, in a `div.grid.gap-2` | `field.tsx`: `FieldSet`, `FieldLegend` (`variant="label"`), `FieldDescription` | The same copy of the `Label` classes. The form is `grid gap-4`. `FieldGroup` is `gap-5`. |
| `settings-prototype-page-tools-dialog.tsx` | `ProblemText` | `<span role="alert" className="text-xs text-destructive">` field error | `field.tsx`: `FieldError` | `FieldError` gives `role="alert"` and is `text-sm`. |
| `settings-prototype-page-tools-dialog.tsx` | `VariableRow` | `<label htmlFor={secretId} className="flex shrink-0 items-center gap-2 text-sm">` around a `Checkbox` and "Secret" | `label.tsx`: `Label`; or `field.tsx`: `Field` (`orientation="horizontal"`), `FieldLabel` | `Label` adds `font-medium leading-none`. Here the weight is normal. |
| `settings-prototype-page-tools-servers.tsx` | `McpServerRow` | Table row by hand with CSS grid and subgrid: `div.grid … px-4 py-2 hover:bg-muted/25` and cell `div`s | `table.tsx`: `TableRow`, `TableCell` | Same as `AgentMcpServerRow`. The row holds a `Switch` and a `DropdownMenu`. The note cell shows in a different place when narrow. |
| `settings-prototype-page-tools-servers.tsx` | `McpServerRows` | Table by hand: grid `div` (`toolsGridActions`), an `aria-hidden` heading row, and `<h3 … col-span-full>` group headings | `table.tsx`: `Table`, `TableHeader`, `TableHead`, `TableBody`, `TableRow`, `TableCell` (`colSpan`) | The group headings are real `h3`s in the grid. Same risk at a narrow width as `AgentMcpServersSection`. |
| `settings-prototype-page-tools-servers.tsx` | `McpServerRows` | Empty state made with the shared `SettingsRow`: "No MCP servers" and a description | `empty.tsx`: `Empty`, `EmptyHeader`, `EmptyTitle`, `EmptyDescription` | Two lines, aligned left. |
| `settings-prototype-page-tools-servers.tsx` | `RemoveMcpServerDialog` | `Button variant="destructive"` as the confirm action in an `AlertDialogFooter` | `alert-dialog.tsx`: `AlertDialogAction` (`variant="destructive"`) | Doubt: a part is in use, but not the specific one. `AlertDialogAction` is `Button` with `data-slot="alert-dialog-action"`. The other dialogs of these pages use `AlertDialogAction`. |

## Worktrees

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-worktrees-cleanup.tsx` | `LastRunFold` | `<p className="px-3 py-2.5 text-xs text-muted-foreground sm:px-4">Nothing needed cleanup.</p>` in place of the result list | `empty.tsx`: `Empty`, `EmptyDescription` | One line in a `CollapsibleContent`. `Empty` adds `p-6` and centring. |

## Scroll regions

Each row is a scroll region made with an `overflow-*` class on a plain element. The part is `scroll-area.tsx`: `ScrollArea`.

| File | Component | What scrolls |
| --- | --- | --- |
| `settings-prototype-page-tools-dialog.tsx` | `McpServerForm` | The `<form>` between `DialogHeader` and `DialogFooter` (`max-h-[60vh] overflow-y-auto`) |

## Looked at, and a part does not fit

| File | Component | What | Part | Reason |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-source-control-row.tsx` | `InlineCode` | `<code className="rounded bg-muted px-1 py-px text-[0.625rem]">` in a sentence | `kbd.tsx`; `code-block.tsx`; `badge.tsx` | No part gives inline code. `Kbd` is for keys, `CodeBlock` is a block, `Badge` is a pill. |
| `settings-prototype-page-source-control-row.tsx` | `ExternalInlineLink` | `<a>` with an underline and an external-link icon in a paragraph | `button.tsx`: `Button` (`variant="link"`) | `Button` is an `inline-flex` control with a height. It does not go in a text line. |
| `settings-prototype-page-source-control-row.tsx` | `DiscoveryRow` | Status dot `span.size-2.rounded-full` on the icon | `badge.tsx` | A status dot. No part gives a dot. |
| `settings-prototype-page-source-control-hosts.tsx` | `GithubRow` | `TooltipTrigger render={<Switch/>}` | `tooltip.tsx` | Render prop with a part as the element. |
| `settings-prototype-page-tools-parts.tsx` | `HintedText` | `TooltipTrigger render={<span … />}` with `tabIndex={0}` when necessary | `tooltip.tsx` | Render prop. The tooltip part is in use. |
| `settings-prototype-page-tools-parts.tsx` | `EditControl` | `TooltipTrigger tabIndex={0} render={<fieldset aria-disabled="true" aria-label=… />}` around an `inert` span | `field.tsx`: `FieldSet` | Render prop. It is a focusable anchor for the tooltip of a disabled control, not a group of fields. `SettingsInertControl` does the same job with a `span`. |
| `settings-prototype-page-tools-servers.tsx`, `-tools-agents.tsx` | `McpServerNoteBadge`, `UnsupportedState`, `AddedState` | Dot and muted text in a `HintedText` | `badge.tsx` | The name says "Badge", but it has no background, border or padding. It is quiet status text with a tooltip. |
| `settings-prototype-page-tools-servers.tsx` | `McpServerRows` | `<p className="px-4 py-2 text-xs text-muted-foreground">` with the reason for read-only | `alert.tsx` | One muted line at the top of the group with no box, icon or action. |
| `settings-prototype-page-threads-snooze.tsx` | `SnoozeOptionList` | "Add option" `Button` with `aria-disabled` and no `onClick` at the limit | `button.tsx` | The part is in use. `aria-disabled` keeps the button focusable. |
| `settings-prototype-page-worktrees-cleanup.tsx` | `CleanupResult` | Grid of label and value pairs (Project, Folder, Thread) in the row description | `table.tsx` | Three pairs in a `<p>`. A `<table>` cannot go there. No part gives a description list. |
| `settings-prototype-page-worktrees-cleanup.tsx` | `LastRunFold` | Chevron that turns with `open && "rotate-90"` in a `CollapsibleTrigger` | `collapsible.tsx` | `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` are in use. Only the chevron reads React state. |

## Files with no row

`settings-prototype-page-registry.tsx` (map from page id to page component), `settings-prototype-page-source-control.tsx`, `settings-prototype-page-threads-rows.tsx` (`Input`, `Switch`, `Textarea`), `settings-prototype-page-threads.tsx`, `settings-prototype-page-tools-enabled.tsx`, `settings-prototype-page-tools-parts.tsx` (tooltip wrappers and the class constants of the table by hand), `settings-prototype-page-tools.tsx`, `settings-prototype-page-worktrees.tsx`.

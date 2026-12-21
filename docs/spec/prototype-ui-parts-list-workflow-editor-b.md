# Workflow editor: variant B

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: `workflow-editor-prototype-variant-b*.tsx` (14 files, ticket #1536) and `workflow-editor-prototype-variant-b-text.css`. Variant B is a text editor of a Workflow file with an inspector at the side.

Many rows of the inspector spread `{...lineMark}` on the element. These are hover and focus handlers that mark a line of the text. They must move to the part at the swap.

## Rows

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `workflow-editor-prototype-variant-b-inspector-agent.tsx` | `ProjectCheckbox` | `<label>` around a `Checkbox` and a Project name: `flex min-h-6 items-center gap-2 text-xs` | `field.tsx`: `Field` (`orientation="horizontal"`), `FieldLabel`; or `label.tsx`: `Label` | The label has `{...lineMark}`. The part text is `text-sm`. |
| `workflow-editor-prototype-variant-b-inspector-match.tsx` | `FailureMatch` | Notice line with text and a "Remove the match" button: `div` `flex items-center gap-2 rounded-md bg-muted/50 p-2 text-xs` | `item.tsx`: `Item` (`variant="muted"`, `size="xs"`), `ItemContent`, `ItemActions`; or `alert.tsx`: `Alert`, `AlertDescription`, `AlertAction` | Doubt: `Item` muted has the same fill. `Alert` adds a border and `bg-card`. |
| `workflow-editor-prototype-variant-b-inspector-match.tsx` | `MatchLine` | `li` row: field name `span` `w-24 font-mono text-xs`, control, problems | `field.tsx`: `Field` (`orientation="horizontal"`), `FieldLabel`, `FieldError` | Same shape as `SettingRow`, with a mono label. It has `{...lineMark}`. |
| `workflow-editor-prototype-variant-b-inspector-match.tsx` | `MatchTable` | Group of match fields with a title: `div` `rounded-md bg-muted/50 p-2`, `span` "Match", `ul` | `field.tsx`: `FieldSet`, `FieldLegend` (`variant="label"`), `FieldGroup` | Doubt: no border and a muted fill. It is not a copy of `Card`. |
| `workflow-editor-prototype-variant-b-inspector-match.tsx` | `MatchTable` | One-line empty text `p` "{workflow} declares no result" | `empty.tsx`: `Empty`, `EmptyDescription` | One line in the muted box. `Empty` adds `p-6` and centring. |
| `workflow-editor-prototype-variant-b-inspector-parts.tsx` | `NameList` | `<button>` "Remove name" in a `Badge`: `size-3.5 rounded-full hover:bg-foreground/10` | `button.tsx`: `Button` (`variant="ghost"`, `size="icon-xs"`); or `combobox.tsx`: `ComboboxChips`, `ComboboxChip` | `Button` `icon-xs` is larger than this 14px button. `ComboboxChip` has a remove button, but `NameList` takes free text, not a pick from a list. |
| `workflow-editor-prototype-variant-b-inspector-parts.tsx` | `ProblemList` | `ul` of problem messages below a setting: `li` `text-xs` in destructive, "stops" or muted colour | `field.tsx`: `FieldError` (takes `errors`), `FieldDescription` | Doubt: three kinds with three colours. `FieldError` is destructive only, `text-sm`, and sets `role="alert"`. |
| `workflow-editor-prototype-variant-b-inspector-parts.tsx` | `SettingRow` | Row of label, control and problems. The label is a `span` `w-28 shrink-0 text-xs text-muted-foreground`, not a `<label>` | `field.tsx`: `Field` (`orientation="horizontal"`), `FieldLabel`, `FieldContent`, `FieldError` | Each inspector section uses it. The label is not tied to its control (the controls use `aria-label`). `Field` has `gap-2` and `text-sm` labels. The row has `{...lineMark}`. |
| `workflow-editor-prototype-variant-b-inspector-requires.tsx` | `NamedInInstructions` | Native `title` attribute on a `Badge` (the description of the mention) | `tooltip.tsx`: `Tooltip`, `TooltipTrigger`, `TooltipContent` | The `Badge` is the part. |
| `workflow-editor-prototype-variant-b-inspector-requires.tsx` | `ReadyRequirement` | `li` list row: status dot, name, "Ready", remove button, `flex min-h-7 items-center gap-2 px-2 text-xs` | `item.tsx`: `ItemGroup`, `Item` (`size="xs"`), `ItemMedia`, `ItemTitle`, `ItemDescription`, `ItemActions` | `Item` is a `div` and `ItemGroup` has `role="list"`. Here it is a `li` in a `ul`. The part is `px-2.5 py-2 text-sm`. |
| `workflow-editor-prototype-variant-b-inspector-requires.tsx` | `RequiresSection` | One-line empty text `p` "No MCP server" | `empty.tsx`: `Empty`, `EmptyDescription` | One line in place of the list. The same variant uses `Empty` in `NoForm`. |
| `workflow-editor-prototype-variant-b-inspector-requires.tsx` | `UnlistedServers` | `li` row: sentence and a "Require" button | `item.tsx`: `Item` (`size="xs"`), `ItemContent`, `ItemActions` | Doubt: a light row with no hover state. |
| `workflow-editor-prototype-variant-b-inspector-requires.tsx` | `WaitingRequirement` | Warning box: icon, name, state, "Connect" button, one sentence. `li` `rounded-lg border border-warning/40 bg-warning/10 p-2 text-xs` | `alert.tsx`: `Alert` (`variant="warning"`), `AlertTitle`, `AlertDescription`, `AlertAction` | The classes are those of the `warning` variant of `Alert`. The part sets `role="alert"` and `text-sm` and is a `div`. The box has two actions. |
| `workflow-editor-prototype-variant-b-inspector-result.tsx` | `FieldColumns` | Table of result fields by hand: heading row `div` with `span`s (Name, Kind, Req.) of fixed widths, rows in `FieldRow` | `table.tsx`: `Table`, `TableHeader`, `TableHead`, `TableBody`, `TableRow`, `TableCell` | Doubt: each row holds form controls. An enum field adds a second line below its row. |
| `workflow-editor-prototype-variant-b-inspector-result.tsx` | `ResultSection` | One-line empty text `p` "No result" | `empty.tsx`: `Empty`, `EmptyDescription` | One line in place of the list. |
| `workflow-editor-prototype-variant-b-inspector-triggers.tsx` | `FilterRow` | `<label>` around a `Checkbox` and a filter label | `field.tsx`: `Field`, `FieldLabel`; or `label.tsx`: `Label` | Same shape as `ProjectCheckbox`. |
| `workflow-editor-prototype-variant-b-inspector-triggers.tsx` | `TriggerCard` | `li` card of one Trigger: title, line link, remove button, body. `rounded-lg border bg-card p-2` | `card.tsx`: `Card` (`size="sm"`), `CardHeader`, `CardTitle`, `CardAction`, `CardContent` | The header comment calls it "one card for each Trigger". The part is a `div` with `rounded-xl` and a ring in place of the border. |
| `workflow-editor-prototype-variant-b-inspector.tsx` | `ProblemRow` | `<button>` list row: kind icon, bold label and message, line number. `rounded-md px-2 py-1.5 text-xs hover:bg-muted/60` | `item.tsx`: `Item` (`size="xs"`, `render={<button/>}`), `ItemMedia`, `ItemContent`, `ItemActions` | `Item` gets a hover fill only for an `a`, so a button needs a hover class. The button is `disabled` when the problem has no line. |
| `workflow-editor-prototype-variant-b-menu.tsx` | `CompletionMenu` | Popup at the caret: `div.wfb-menu` `rounded-lg bg-popover shadow-md ring-1`, shown from the state `menu !== null` | `popover.tsx`: `Popover`, `PopoverContent`; or `combobox.tsx`: `ComboboxContent`, `ComboboxList` | The classes copy the popup of `PopoverContent`. The place comes from CSS anchor positioning in `.wfb-menu`. The parts use a portal and an anchor element. The focus must stay in the textarea. |
| `workflow-editor-prototype-variant-b-menu.tsx` | `MenuGroup` | Group label `div` `px-2 pt-1.5 pb-0.5 text-xs font-medium text-muted-foreground` and `ul aria-label` | `combobox.tsx`: `ComboboxGroup`, `ComboboxLabel`; or `dropdown-menu.tsx`: `DropdownMenuGroup`, `DropdownMenuLabel` | Swap it with `MenuRow` and `CompletionMenu`. |
| `workflow-editor-prototype-variant-b-menu.tsx` | `MenuRow` | `<button tabIndex={-1}>` row of the completion menu with `data-highlighted` | `combobox.tsx`: `ComboboxItem`; or `dropdown-menu.tsx`: `DropdownMenuItem` | Doubt: comment "The text field keeps the focus, and its keys move in the menu." A menu part takes the focus. A `Combobox` part needs its own input. |
| `workflow-editor-prototype-variant-b-top-bar.tsx` | `NoticeStrip` | Notice strip with icon, text and action: `div` `flex min-h-8 items-center gap-2 border-t px-3 py-1 text-xs`. `RefusedSaveNotice` and `AgentChangeNotice` use it | `alert.tsx`: `Alert` (`variant="destructive"` or default), `AlertTitle`, `AlertDescription`, `AlertAction` | A strip of the full width below the top bar, one line, no radius. `Alert` is a rounded box with a border, `text-sm` and `role="alert"`. `AgentChangeNotice` has two actions. |

## Scroll regions

Each row is a scroll region made with an `overflow-*` class or CSS rule on a plain element. The part is `scroll-area.tsx`: `ScrollArea`.

| File | Component | What scrolls |
| --- | --- | --- |
| `workflow-editor-prototype-variant-b-compare.tsx` | `CompareDialog` | The box of the two texts in the dialog |
| `workflow-editor-prototype-variant-b-inspector.tsx` | `DocumentInspector` | The full inspector `aside` |
| `workflow-editor-prototype-variant-b-text.tsx` | `DocumentText` | `div.wfb-scroll`: the one scroll container of the gutter, the rows and the text field. The rule is in the CSS file (`overflow: hidden auto`), so a search for `overflow-` classes does not find it. The provider scrolls it with `scrollIntoView` |

## Looked at, and a part does not fit

| File | Component | What | Part | Reason |
| --- | --- | --- | --- | --- |
| `workflow-editor-prototype-variant-b-text.tsx` | `DocumentTextField` | `<textarea className="wfb-text wfb-input">`: the code surface of the full document | `textarea.tsx`: `Textarea` | The CSS says: "a text field with no colour of its own, above rows that show the same text" and "The two layers must put each character at the same place." `Textarea` adds a border, padding, a minimum height and a focus ring. Each one moves the text off the rows. |
| `workflow-editor-prototype-variant-b-rows.tsx` | `DocumentRows`, `DocumentLine`, `LineGutter` | Rows of code with line numbers, marks and change bars behind the text field | `code-block.tsx`: `CodeBlock`, `CodeBlockLine` | The rows are an `aria-hidden` paint layer for the textarea. The CSS says that an element around a part of the text changes where a line wraps. `CodeBlockLine` puts the text in an inner `span`. |
| `workflow-editor-prototype-variant-b-text.css` | `.wfb-row::highlight(…)` | "Chip" look for a code span that names a Tool, Skill or MCP server | `badge.tsx` | A CSS highlight (paint only). No element can go around the text of a row. |
| `workflow-editor-prototype-variant-b-rows.tsx` | `GutterMark` | `span.wfb-mark` as `render` of `TooltipTrigger` | `tooltip.tsx` | Render prop. The span has no `tabIndex`, because the layer is `aria-hidden`. |
| `workflow-editor-prototype-variant-b-compare.tsx` | `CompareLine`, `DraftLine`, `NewestLine` | Comparison of two texts side by side with two columns of line numbers | `code-block.tsx`; `table.tsx` | `CodeBlockLine` is one column with one number. The comparison is a grid of four columns with a filler where one side has no line. |
| `workflow-editor-prototype-variant-b-inspector.tsx` | `ProblemsSection` | Count of problems `span` `text-xs tabular-nums opacity-60` | `badge.tsx` | A plain number with no fill, border or padding. |
| `workflow-editor-prototype-variant-b-top-bar.tsx` | `OnSwitch` | `span` around a `Switch` and the text "On" or "Off" | `field.tsx`: `FieldLabel`; `label.tsx` | The text is the state, not a fixed label. The `Switch` has `aria-label="On"`. A click on the text does not toggle. |
| `workflow-editor-prototype-variant-b.tsx` | `DocumentEditor` | Text column and inspector side by side | `resizable.tsx`: `ResizablePanelGroup`, `ResizablePanel`, `ResizableHandle` | No drag handle: the inspector has a fixed width (`w-[clamp(18rem,42%,22rem)]`). It is a row only if the build wants the columns to change size. |

## Files with no row

`workflow-editor-prototype-variant-b-compare.tsx` (`Dialog*`, `Button`), `-variant-b-provider.tsx`, `-variant-b-rows.tsx`, `-variant-b-text.tsx`, `-variant-b.tsx`, `-variant-b-text.css`.

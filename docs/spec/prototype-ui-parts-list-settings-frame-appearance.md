# Settings pages: frame, About, Appearance, Archive, Chat, Diffs, General

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: the frame files `settings-prototype-{bar,layout,problems,project-selector,provider,row,shell,sidebar}.tsx`, `settings-prototype.css`, and the page files `settings-prototype-page-{about,appearance*,archive,chat,diffs,general}.tsx` (20 `.tsx` files, ticket #1739).

Decision SP-D5 of the Settings prototype says: "Each component comes from `@cogwork/ui`, used as the shadcn docs say". The three rows of `settings-prototype-layout.tsx` are the base of each Settings page. Decide them first.

## Frame

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-layout.tsx` | `SettingsGroup` | `div` card that holds the rows: `rounded-xl border border-border/60 bg-card/40 shadow-xs/5`, lines through `*:not-first:border-t` | `card.tsx`: `Card`; or `item.tsx`: `ItemGroup`, `ItemSeparator`; or `field.tsx`: `FieldGroup`, `FieldSeparator` | Each Settings page uses it. The bar note says: "The frame copies the Settings of t3code". `Card` adds `py-4 gap-4`, a ring in place of the border, and `overflow-hidden` (this one is `overflow-visible`). |
| `settings-prototype-layout.tsx` | `SettingsRow` | `div data-slot="settings-row"`: `h3` title, `p` description, status `div`, control slot at the right. It stacks below 32rem by a container query | `field.tsx`: `Field` (`orientation="responsive"`), `FieldContent`, `FieldTitle` or `FieldLabel`, `FieldDescription`; or `item.tsx`: `Item`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions` | The shared row of all Settings pages. It uses no `Field*` and no `Item*`. The title is not a `label`: each control gets `aria-label`. The row is a focus target for search (`tabIndex={-1}`). Other slots: `source`, `reset`, `children`. `Field` breaks at `@md/field-group`, not at 32rem. `Item` adds a border and `px-3 py-2.5`. `settings-prototype-row.tsx` connects it to `Switch`, `Select`, `Input`, `Button`. |
| `settings-prototype-layout.tsx` | `SettingsSection` | `section` with an `h2` title, a description `p`, a slot for a header action, then the group | `field.tsx`: `FieldSet`, `FieldLegend`, `FieldDescription`; or `card.tsx`: `CardHeader`, `CardTitle`, `CardDescription`, `CardAction` | Doubt: the title is above the card, not in it. The section is a search target (`ref`, `tabIndex={-1}`, pulse class of `settings-prototype.css`). `FieldLegend` is `text-base font-medium`. This is an `h2` `font-semibold`. |

## About

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-about.tsx` | `AboutVersionTitle` | `<button>` with the look of a link (`hover:underline`, focus ring) as `render` of a `TooltipTrigger`. It copies the version | `button.tsx`: `Button` (`variant="link"`, `size="xs"`) as the `render` element | Doubt: the tooltip part is in use. Only the classes of the render element are by hand. The button is in a `<code>` in a text line. |

## Appearance

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-appearance-interface.tsx` | `PanelAnimationsPreview` | `<button>` that holds a small drawing and plays the animation again on a click: `h-10 w-full rounded-lg border bg-background p-1 focus-visible:ring-2` | `button.tsx`: `Button` (`variant="outline"`) | Doubt: the inside is a picture. Only the button shell has a part. `Button` adds `h-8`, padding and `active:translate-y-px`. |
| `settings-prototype-page-appearance-interface.tsx` | `SliderControl` | `<output htmlFor>` value box next to the `Slider`: `rounded-md bg-muted px-2 py-1 font-mono text-xs font-medium tabular-nums` | `badge.tsx`: `Badge` (`variant="secondary"`, `render={<output/>}`) | Doubt: `Badge` is `rounded-4xl h-5`. The caller sets `min-w-12` or `min-w-16`. The `Slider` is the part. |
| `settings-prototype-page-appearance-sidebar-rows.tsx` | `DraggableChip` | `<button draggable>` around the chip (drag, drop, arrow keys move it). Outer `span` `inline-flex h-7 rounded-md border bg-background` joins the chip and the menu button | `button.tsx`: `Button`; or `badge.tsx`: `Badge` (`render={<button/>}`) | For a normal chip the button is the `render` of a `TooltipTrigger`. For the spacer it is bare. `packages/ui` has no drag-and-drop part. |
| `settings-prototype-page-appearance-sidebar-rows.tsx` | `ItemFace` | `span` chip (drag icon, icon, label): `inline-flex h-7 items-center gap-1.5 rounded-md border bg-background ps-1 pe-2 text-xs` | `badge.tsx`: `Badge` (`variant="outline"`) | Doubt: `h-7` against `Badge` `h-5 rounded-4xl`. The chip drops its border when it has a menu. |
| `settings-prototype-page-appearance-sidebar-rows.tsx` | `RowHeightChoice` | `<label>` choice card around a `RadioGroupItem`: `flex cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm`, selected classes by state. A `span` with an id is the label of the group | `field.tsx`: `FieldLabel` around `Field` (`orientation="horizontal"`) with `FieldContent`, `FieldTitle`; `FieldSet` and `FieldLegend` (`variant="label"`) for the group | `RadioGroup` and `RadioGroupItem` are the parts. `FieldLabel` gives the selected look with `has-data-checked:`. A sketch picture is in the label. |
| `settings-prototype-page-appearance-themes.tsx` | `ColorsAndThemesSection` | Two section headers by hand (`h3` "Color scheme", `h3` "Themes" with two buttons): a copy of the `SettingsSection` header | `field.tsx`: `FieldSet`, `FieldLegend` (same answer as `SettingsSection`) | Doubt: it does not use `SettingsSection` because the content is not a `SettingsGroup` card. It uses `space-y-3`. |
| `settings-prototype-page-appearance-themes.tsx` | `ModeTiles` | `<fieldset aria-label="Appearance mode">` grid of three `<button aria-pressed>` tiles (System, Light, Dark), one choice | `radio-group.tsx`: `RadioGroup`, `RadioGroupItem` in `FieldLabel` choice cards; or `toggle-group.tsx`: `ToggleGroup`, `ToggleGroupItem` | Here the `fieldset` is the group that the part gives. One mode is always set, so radio fits better than `aria-pressed`. A tile is tall (a picture and a label). `ToggleGroupItem` is `h-8`. |
| `settings-prototype-page-appearance-themes.tsx` | `ThemeLibraryCard` | `div role="presentation"` card with a click handler, `render` of a `TooltipTrigger`: `cursor-pointer rounded-xl border bg-card/60 hover:bg-accent/10` | `card.tsx`: `Card` (`size="sm"`), `CardContent`, `CardFooter` | `Card` uses a ring, not a border, and adds padding and a gap. The click is on a `div` with no keyboard path. The name button in it does the same action. |
| `settings-prototype-page-appearance-themes.tsx` | `ThemeLibraryCard` | `<button aria-pressed>` colour circle, two for each card (use for light, use for dark), `render` of a `TooltipTrigger` | `toggle.tsx`: `Toggle` as the `render` element | Pressed state by hand. One theme owns each mode, so the set acts as a radio group. The circle is `size-[68px] rounded-full`. `Toggle` adds `h-8 px-2.5 rounded-lg`. |
| `settings-prototype-page-appearance-themes.tsx` | `ThemeLibraryCard` | `<button>` theme name as a text button: `truncate rounded-sm text-left text-sm font-medium` | `button.tsx`: `Button` (`variant="link"` or `"ghost"`) | `Button` adds a height and padding. It needs `h-auto p-0 justify-start`. |

## Archive

| File | Component | What it makes by hand | The part of `packages/ui` | Note |
| --- | --- | --- | --- | --- |
| `settings-prototype-page-archive.tsx` | `ArchiveSection` | `section`, `h2` (icon and title), `SettingsGroup`: a copy of the `SettingsSection` header | `field.tsx`: `FieldSet`, `FieldLegend`; or `card.tsx`: `CardHeader`, `CardTitle` | Doubt: a copy because `SettingsSection` takes a string title with no slot for an icon. |
| `settings-prototype-page-archive.tsx` | `ArchiveSettingsPage` | Empty state made as a `SettingsRow`: archive icon, "No archived threads", description | `empty.tsx`: `Empty`, `EmptyHeader`, `EmptyMedia` (`variant="icon"`), `EmptyTitle`, `EmptyDescription` | It keeps the row shape, aligned left in the card. `Empty` is centred with `p-6 gap-4`. |
| `settings-prototype-page-archive.tsx` | `DeleteThreadDialog` | `<label htmlFor>` around a `Checkbox`, text and a path in `code` | `field.tsx`: `Field` (`orientation="horizontal"`), `FieldLabel`, `FieldContent`, `FieldDescription`; or `label.tsx`: `Label` | It is in an `AlertDialogHeader`. `Label` adds `font-medium leading-none items-center`. |

## Chat, Diffs, General

No row. `settings-prototype-page-chat.tsx`, `settings-prototype-page-diffs.tsx` and `settings-prototype-page-general.tsx` contain only `SettingRow`s, shared sections and one `Select`.

## Scroll regions

Each row is a scroll region made with an `overflow-*` class. The part is `scroll-area.tsx`: `ScrollArea`.

| File | Component | What scrolls |
| --- | --- | --- |
| `settings-prototype-layout.tsx` | `SettingsPageContainer` | The body of each Settings page: `div` `flex-1 overflow-y-auto` with `data-settings-page-scroll`. The CSS adds `scrollbar-gutter: stable both-edges`. Search uses `scrollIntoView` in it |
| `settings-prototype-page-appearance-sidebar-rows-preview.tsx` | `SidebarRowsPreview` | The preview box (`max-h-96 overflow-y-auto overscroll-contain`) |
| `settings-prototype-page-appearance-sidebar-rows.tsx` | `SidebarThreadRowsRow` | The body of the dialog (class on the part `DialogContent`) |

## Looked at, and a part does not fit

| File | Component | What | Part | Reason |
| --- | --- | --- | --- | --- |
| `settings-prototype-layout.tsx` | `NoticeShown` | `<output>` notice text in the page header, removed after 4 s | `alert.tsx` | One line of text with no box. `packages/ui` has no toast part. |
| `settings-prototype-layout.tsx` | `SettingsInertControl` | Focusable `span` as `render` of `TooltipTrigger` | `tooltip.tsx` | Render prop. The tooltip part is in use. |
| `settings-prototype-shell.tsx` | `openPopups` | `[role='dialog']`, `[role='menu']`, `[role='listbox']` | none | A CSS selector string, not an element. `settings-prototype-sidebar.tsx` has the same string. |
| `settings-prototype-shell.tsx` | `SidebarResize` | `SidebarResizeHandle` from `./sidebar-resize` | `sidebar.tsx`: `SidebarRail` | Not a prototype file. It is a component of the app, out of scope. |
| `settings-prototype-sidebar.tsx` | `PageNavGroup` | `<fieldset className="min-w-0" aria-label>` around a `SidebarGroup` | `field.tsx`: `FieldSet`; `toggle-group.tsx`; `radio-group.tsx` | It holds navigation buttons (`aria-current="page"`), not fields and not a choice. The `fieldset` only gives the group its name. `FieldSet` adds `flex-col gap-4`. |
| `settings-prototype-row.tsx` | `NumberControl` | `Input type="number"`, unit text `span` and `Switch` in a flex row | `input-group.tsx`: `InputGroupAddon`, `InputGroupText` | The unit is plain text outside the border of the input. The two controls are parts. |
| `settings-prototype-problems.tsx` | `RowProblemStatus` | `ul` of warning lines `text-warning` below a row | `field.tsx`: `FieldError` | `FieldError` has the destructive colour and `role="alert"`. These are warnings, and the page banner (`Alert variant="warning"`) already tells them. |
| `settings-prototype-page-appearance-sidebar-rows-preview.tsx` | `SidebarRowsPreview` | Picture of the sidebar: `ul role="presentation"` of `<button aria-pressed>` rows | `sidebar.tsx`: `SidebarMenu`, `SidebarMenuItem`, `SidebarMenuButton` | A picture of the thread rows, not a control of the page. The build can draw the real thread row component here, so that the preview stays true. |
| `settings-prototype-page-appearance-sidebar-rows-preview.tsx` | `PreviewWidthHandle` | `<button>` drag handle (pointer capture, arrow keys, double-click reset) | `resizable.tsx`: `ResizableHandle`; `slider.tsx` | It changes the width of one centred box. `ResizablePanelGroup` divides space between panels. |
| `settings-prototype-page-appearance-sidebar-rows.tsx` | `Lane` | `<fieldset aria-label className="min-w-0">` and a `div role="presentation"` drop zone | `field.tsx`: `FieldSet`, `FieldLegend` | It holds chips that the person drags, not fields. The visible label is a `span` at the side. |
| `settings-prototype-page-appearance-sidebar-rows.tsx` | `SpacerFace` | Dashed box with the word "space" | `badge.tsx` | A placeholder for flexible space with the full width. |
| `settings-prototype-page-appearance-sidebar-rows.tsx`, `-appearance-themes.tsx`, `-appearance-interface.tsx` | `HeightSketch`, `ThemeWireframePane`, `ThemePreviewCircle` | Small drawings made of `span`s in colours | `skeleton.tsx`; `progress.tsx`; `card.tsx` | Pictures, not controls. |
| `settings-prototype-page-appearance-typography.tsx` | `PromptFontPreview`, `CodeFontPreview`, `TerminalFontPreview` | Boxes that show a sentence, four diff lines and terminal text in the chosen font | `card.tsx`; `badge.tsx`; `code-block.tsx` | Pictures for the font preview. `CodeBlock` with `CodeBlockLine variant="added"` can draw the diff lines, which removes the raw colours `bg-red-500/15` and `bg-green-500/15`. |
| `settings-prototype-page-diffs.tsx` | `DiffColorsControl` | Two colour dots in `SelectTrigger` and `SelectItem` | `badge.tsx` | Colour samples. No part gives a dot. |
| `settings-prototype.css` | (CSS) | `settings-search-target-pulse` keyframes (ring pulse on the search target) | none | No part gives it. |

## Files with no row

`settings-prototype-bar.tsx`, `settings-prototype-problems.tsx` (`Alert*`, `Button`, `Tooltip`), `settings-prototype-project-selector.tsx` (`DropdownMenu*`), `settings-prototype-provider.tsx`, `settings-prototype-row.tsx`, `settings-prototype-shell.tsx` (`SidebarProvider`, `SidebarInset`), `settings-prototype-page-appearance-file-icon.tsx`, `settings-prototype-page-appearance-sidebar-rows-preview.tsx`, `settings-prototype-page-appearance-typography.tsx` (styled `Combobox*` parts), `settings-prototype-page-appearance.tsx`, `settings-prototype-page-chat.tsx`, `settings-prototype-page-diffs.tsx`, `settings-prototype-page-general.tsx`.

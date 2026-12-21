# Prototype components that do not use a part of `packages/ui`

This is the list for step 5 of [Merge the UI prototype branches into main as routes](https://github.com/audio-dog/cogwork/issues/1771). It is input for the build tickets: a build ticket for a screen starts from the component of the prototype and uses the parts of `packages/ui` (DC-16). The list describes the prototype code on 2026-12-18. No component was changed.

## Terms

- A **part** is a component file in `packages/ui/src/components/` and its exports. Example: `badge.tsx`: `Badge`.
- **By hand** means: made with a raw HTML element or with class names, where a part gives the same thing.
- A **row** is one function component of a prototype file that makes one thing by hand. A component that makes two things of different kinds has two rows.
- A **scroll region** is an element that scrolls through an `overflow-*` class, where `scroll-area.tsx` gives `ScrollArea`. Each file has a short table of scroll regions after its rows. A scroll region that is a piece of a row is not in that table.
- **Render prop** is the `render` property of a part. It is the documented way to change the element of the part, so it is not a row. It is a row only when the element in `render` copies the look of a different part.
- **Doubt** at the start of a note means: the part fits only partly. The build ticket must decide.
- "Looked at, and a part does not fit" is a second table in each file. It gives the reason, so that the next reader does not look again.

## Counts

| Prototype                                               | Ticket | `.tsx` files read | Files with one row or more | Rows | Scroll regions | Rows with "Doubt" |
| ------------------------------------------------------- | ------ | ----------------- | -------------------------- | ---- | -------------- | ----------------- |
| Chat home layout                                        | #1535  | 64                | 44                         | 95   | 17             | 28                |
| Workflows and Runs layout, and `prototype-switcher.tsx` | #1755  | 9                 | 4                          | 6    | 2              | 0                 |
| Workflow editor                                         | #1536  | 62                | 36                         | 75   | 7              | 20                |
| Settings pages                                          | #1739  | 58                | 31                         | 88   | 10             | 22                |
| Total                                                   |        | 193               | 115                        | 264  | 36             | 70                |

Rows of the Settings pages by sub-table: frame 3, About 1, Appearance 10, Archive 3, Chat 0, Diffs 0, General 0, Harnesses 21, Keybindings 6, Model 0, Projects 24, Source control 5, Threads 2, Tools 12, Worktrees 1.

The scope has 297 files: 193 `.tsx`, 99 `.ts` and 5 `.css`. The 193 `.tsx` files and the 5 `.css` files were read in full. The `.ts` files have no JSX and were only searched. The "does not fit" tables have 129 lines in total.

Rows by the first part that the row names: `field.tsx` 40, `empty.tsx` 24, `item.tsx` 20, `button.tsx` 20, `code-block.tsx` 18, `alert.tsx` 16, `trace.tsx` 16, `combobox.tsx` 11, `badge.tsx` 11, `toggle.tsx` 9, `card.tsx` 8, `table.tsx` 8, `marker.tsx` 8, `popover.tsx` 7, `toggle-group.tsx` 5, `message.tsx` 4, `tooltip.tsx` 4, `label.tsx` 4, and 18 other parts with 3 rows or fewer.

## The files

| File                                                                                                                               | Contents                                                             | Rows |
| ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---- |
| [prototype-ui-parts-list-chat-home-chrome-composer.md](./prototype-ui-parts-list-chat-home-chrome-composer.md)                     | Chat home layout: header, details card, minimap, composer            | 31   |
| [prototype-ui-parts-list-chat-home-markdown-messages-notices.md](./prototype-ui-parts-list-chat-home-markdown-messages-notices.md) | Chat home layout: Markdown renderer, messages, notices, shared parts | 31   |
| [prototype-ui-parts-list-chat-home-requests-sidebar-work-log.md](./prototype-ui-parts-list-chat-home-requests-sidebar-work-log.md) | Chat home layout: requests, sidebar, timeline, tool cards, work log  | 33   |
| [prototype-ui-parts-list-workflows-runs.md](./prototype-ui-parts-list-workflows-runs.md)                                           | Workflows and Runs layout, `prototype-switcher.tsx`                  | 6    |
| [prototype-ui-parts-list-workflow-editor-a.md](./prototype-ui-parts-list-workflow-editor-a.md)                                     | Workflow editor: list, chat, import, variants A and D                | 30   |
| [prototype-ui-parts-list-workflow-editor-b.md](./prototype-ui-parts-list-workflow-editor-b.md)                                     | Workflow editor: variant B                                           | 22   |
| [prototype-ui-parts-list-workflow-editor-c.md](./prototype-ui-parts-list-workflow-editor-c.md)                                     | Workflow editor: variant C                                           | 23   |
| [prototype-ui-parts-list-settings-frame-appearance.md](./prototype-ui-parts-list-settings-frame-appearance.md)                     | Settings: frame, About, Appearance, Archive, Chat, Diffs, General    | 17   |
| [prototype-ui-parts-list-settings-harnesses-keybindings.md](./prototype-ui-parts-list-settings-harnesses-keybindings.md)           | Settings: Harnesses, Keybindings, Model                              | 27   |
| [prototype-ui-parts-list-settings-projects.md](./prototype-ui-parts-list-settings-projects.md)                                     | Settings: Projects                                                   | 24   |
| [prototype-ui-parts-list-settings-source-tools.md](./prototype-ui-parts-list-settings-source-tools.md)                             | Settings: Source control, Threads, Tools, Worktrees                  | 20   |

One prototype is larger than the 20,000-byte limit for a Markdown file, so the chat home layout, the Workflow editor and the Settings pages each have more than one file.

## Decisions that serve many rows

1. **The Settings row.** `SettingsRow`, `SettingsGroup` and `SettingsSection` of `settings-prototype-layout.tsx` are made of `div`, `h3` and `p`. They use no `Field*` and no `Item*`. Each Settings page is made of them. Only one prototype file imports `field.tsx`, and 40 rows name it.
2. **The work log.** No prototype file imports `trace.tsx`. `WorkLogLine`, `WorkIcon`, `DisclosureChevron` and the shimmer of `layout-prototype-work-log-visual-system.tsx` are copies of t3code. The chat home layout and variants A and C of the Workflow editor use them (16 rows).
3. **The menu at the caret.** Four menus are by hand for the same reason: the focus must stay in the text field. They are `ComposerCommandMenu` (chat home), `MentionMenu` (variant A), `CompletionMenu` (variant B) and `MentionMenuPanel` (variant C).
4. **The composer surface.** `ThreadComposer` (chat home), `ComposerSurface` (variant A) and `Composer` (variant C) use `InputGroupTextarea` outside an `InputGroup`. The comment in `layout-prototype-composer.tsx` says: "A real build needs this surface in `@cogwork/ui`."
5. **The one-line empty text.** 24 rows name `empty.tsx`. Most are one line of muted text, and `Empty` adds `p-6` and centring.
6. **The toggle with `aria-pressed`.** 9 rows are a `Button` or a `<button>` with `aria-pressed` by hand where `toggle.tsx` gives `Toggle`. The smallest `Toggle` is `h-7`.
7. **Code boxes.** 18 rows are a code box, a diff box or a command box by hand where `code-block.tsx` gives `CodeBlock`. The part has line numbers and line variants, but its "added" variant is not green.
8. **No part exists.** The "does not fit" tables name things that `packages/ui` does not have: a breadcrumb, an avatar, a toast, inline code, a status dot, a stepper, a button group, a number field, the `toolbar` role. The build must add a part with the shadcn CLI or decide that the thing stays in the app.

No prototype file imports these parts: `trace.tsx`, `progress.tsx`, `sheet.tsx`, `resizable.tsx`, `menubar.tsx`.

## The searches

All commands ran in `apps/desktop/src/renderer/src/components/`. `$G` is `-g 'layout-prototype*' -g 'workflow-editor-prototype*' -g 'settings-prototype*' -g 'prototype-switcher.tsx'`.

| Pass | Command                                                                                                         | Hits                                                                                                                    |
| ---- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1    | `rg -n "<(button\|input\|select\|textarea\|label\|table\|hr\|kbd\|dialog\|progress\|details\|fieldset)\b" $G .` | 100 hits in 60 files. With `thead`, `tbody`, `tr`, `td`, `th`, `summary`, `meter`, `legend` added: 109 hits in 60 files |
| 2    | `rg -n "role=" $G .`                                                                                            | 16 hits in 14 files: `alert` 6, `presentation` 4, `toolbar` 2, `note` 1, and 3 CSS selector strings                     |
| 3    | `rg -n "aria-(pressed\|expanded\|selected\|checked)" $G .`                                                      | 45 hits in 31 files                                                                                                     |
| 3    | `rg -n "overflow-(y-\|x-)?(auto\|scroll)" $G .`                                                                 | 58 hits in 42 files                                                                                                     |

Each hit of pass 1 and pass 2 is in a row or in a "does not fit" table. A hit in a `.ts` file or in a comment is text, not an element. Pass 3 was a full read of each `.tsx` file. The two pass 3 searches and a search for the native `title` attribute (8 places: 5 rows and 1 "does not fit" line) were a check of that read.

## The two counts of the ticket

```sh
cd apps/desktop/src/renderer/src/components
ls | grep -E "^(layout-prototype|workflow-editor-prototype|settings-prototype|prototype-switcher)" > /tmp/prototype-files
xargs grep -l "@cogwork/ui" < /tmp/prototype-files | wc -l
xargs grep -lE "<(button|input|select|textarea)\b" < /tmp/prototype-files | wc -l
```

- 173 of 297 prototype files import `@cogwork/ui`. Of the 193 `.tsx` files, 170 import it. The other 23 are context providers, pages that only place shared rows, and one test.
- 44 files contain a raw `<button>`, `<input>`, `<select>` or `<textarea>`. One of them is `layout-prototype-markdown-showcase.ts`, where the tag is in a sample string. Some of the other 43 have the tag only as a `render` element.

The ticket gave 240 of 307 and 15 for the branch `prototype/1739-settings-pages`. The same two searches on that branch give 166 of 287 and 42. Thus the numbers of the ticket came from a different command or a different set of files. Do not compare them with the numbers above.

## How the list was made, and what was not checked

- Eight readers each read one set of files in full and gave rows with the code as evidence. One editor made the last decision on each row and wrote the tables. The editor checked each pass 1 and pass 2 hit against the rows, and checked about 15 claims against the source of the parts and of the prototypes.
- The pass 3 rows come from one full read. No second reader did the same files again.
- The 99 `.ts` files were not read. A class-string constant in a `.ts` file was read only when a `.tsx` file imported it.
- The search of the Settings sidebar had three rows. It uses the Command part (`command.tsx`) since the merge of the prototypes, so its rows are not in the list.
- The app did not run. The risks in the notes come from the classes of the part, not from a test in the window.
- The list does not tell if a part is used "as the shadcn docs say". A part with a new style through `className` is not a row. Some such cases are in the "does not fit" tables.
- Components that are not prototype files were not examined, for example `./sidebar-resize`.
- The shadcn registry was not examined for the parts that `packages/ui` does not have.
- Route files and the one test file have no row.

# Settings pages: Projects: part 2 of 2

Part of [Settings pages: Projects](./prototype-ui-parts-list-settings-projects.md).

## Rows

| File                                                   | Component                | What it makes by hand                                                                                                                                   | The part of `packages/ui`                                                                       | Note                                                                                                                                                        |
| ------------------------------------------------------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings-prototype-page-projects-worktree-layout.tsx` | `ApprovalRow`            | `<pre className={commandTextClass}>` command box: `max-h-48 overflow-auto rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs`                    | `code-block.tsx`: `CodeBlock` (`size="sm"`), `CodeBlockContent`                                 | `CodeBlock` is `rounded-lg` with its own background and `px-3 py-3`. `CodeBlockContent` scrolls. The text wraps here (`whitespace-pre-wrap wrap-anywhere`). |
| `settings-prototype-page-projects-worktree-layout.tsx` | `WorktreeLayoutCommands` | Load-error state: shared `SettingsRow` "Could not load the worktree layout commands" and a `Button` "Retry"                                             | `alert.tsx`: `Alert` (`variant="destructive"`), `AlertTitle`, `AlertDescription`, `AlertAction` | Doubt: a row of the group with no box, no icon and no error colour.                                                                                         |
| `settings-prototype-page-projects.tsx`                 | `AllProjects`            | `<p className="px-3 text-sm text-muted-foreground sm:px-4">Choose a project to manage its name, icon, repositories and actions.</p>`                    | `empty.tsx`: `Empty`, `EmptyDescription`                                                        | Doubt: one line in place of the project detail when no project is selected.                                                                                 |
| `settings-prototype-page-projects.tsx`                 | `RemovedProject`         | `div` "This project is no longer available." and a `Button`: `flex flex-1 flex-col items-center justify-center gap-3 p-8 text-sm text-muted-foreground` | `empty.tsx`: `Empty`, `EmptyHeader`, `EmptyTitle`, `EmptyContent`                               | Almost a copy of `Empty` (`flex-1 flex-col items-center justify-center gap-4 p-6`). The button is only for the prototype.                                   |

## Scroll regions

Each row is a scroll region made with an `overflow-*` class. The part is `scroll-area.tsx`: `ScrollArea`.

| File                                                 | Component                 | What scrolls                                                    |
| ---------------------------------------------------- | ------------------------- | --------------------------------------------------------------- |
| `settings-prototype-page-projects-action-editor.tsx` | `ActionEditorDialog`      | The full body of the dialog (class on the part `DialogContent`) |
| `settings-prototype-page-projects-icon.tsx`          | `ProjectIconFileDialog`   | The image file list (`h-64 overflow-y-auto`)                    |
| `settings-prototype-page-projects-icon.tsx`          | `ProjectIconPickerDialog` | The icon grid (`h-40 overflow-y-auto`)                          |

## Looked at, and a part does not fit

| File                                                 | Component                            | What                                                                            | Part                                             | Reason                                                                                               |
| ---------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `settings-prototype-page-projects-action-editor.tsx` | `ActionEditorForm`                   | Read-only `Input` that records a shortcut on `onKeyDown`                        | `kbd.tsx`                                        | It is an input control, not a display. The `Input` part is in use.                                   |
| `settings-prototype-page-projects-icon.tsx`          | `iconPreviews`, `ProjectIconPreview` | Monogram square `span` (`rounded-md text-[0.625rem] font-semibold` on a colour) | `message.tsx`: `MessageAvatar`                   | `packages/ui` has no avatar part. `MessageAvatar` is a round slot for a message row.                 |
| `settings-prototype-page-projects-repositories.tsx`  | `AddFolderDialog`                    | Folder entries as `Button variant="ghost" className="w-full justify-start"`     | `item.tsx`                                       | A part is in use with layout classes.                                                                |
| `settings-prototype-page-projects.tsx`               | `ProjectDangerSection`               | `Button variant="outline"` with destructive colours through `className`         | `button.tsx`: `Button` (`variant="destructive"`) | A part with a new style through `className`. It is not a row, but the build must remove the classes. |

## Files with no row

None. Each of the 6 files has one row or more.

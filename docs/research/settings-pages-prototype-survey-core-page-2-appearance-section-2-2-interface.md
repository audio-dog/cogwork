# settings-pages-prototype-survey-core-page-2-appearance: part 2 of 2

Part of [settings-pages-prototype-survey-core-page-2-appearance](./settings-pages-prototype-survey-core-page-2-appearance.md).

## Page 2: Appearance

### Section 2.2: Interface

- Section title: "Interface" (`AP:178`). No section description. No header action.
- "Panel animations", "Environment identification" and "Composer context" are in the "Advanced" fold (`AP:405-532`).
- **Thread details items** (`apps/web/src/components/chat/threadDetailsItems.ts:6-38`). On by default: "Environment and worktree", "Open in editor", "Project scripts", "Branch and pull request", "Git actions", "Repositories", "Changes", "Servers", "Automations", "Lineage", "Side chats". Off by default: "Agent tasks", "Usage limits", "Context window", "Machine load". "Machine load" serves RM-24, which is Later. "Environment and worktree" names an environment, which is out of scope.
- **Sidebar thread rows dialog** (`SidebarRowLayoutRow.tsx:142-183`, `350-440`):
  - Title: "Sidebar thread rows". Description: "Choose what each thread row shows, and where."
  - Footer buttons: "Reset" (disabled when the layout is the default) and "Done".
  - A "Preview" block shows sample thread rows. Buttons above it: "One environment" and "Multiple environments". A handle with the label "Preview width" changes the width.
  - Line above the lanes: "Layout · drag items to move them". Button: "Spacer" (plus icon).
  - Four lanes with the labels "Top", "Middle", "Bottom", "Hidden". Each lane holds chips that the person drags. Empty Hidden lane text: "Drop an item here to hide it."
  - Chips (`packages/client-runtime/src/threadRowLayout.ts:7-30`): "Thread title", "Project icon", "Project name", "Environment", "Branch and worktree", "Running terminals", "Pull request", "Linked issues", "Provider", "Running subagents", "Time and status", "Spacer".
  - A chip has a menu with the title template "Show `{item}` as". Choices: "Icon only", "Icon and name", "One line", "Wrap to two lines" (`SidebarRowLayoutRow.tsx:548-557`).
  - The title chip cannot go to the Hidden lane (`SidebarRowLayoutRow.tsx:413`).
  - Note below the lanes: "A thread's status, such as Working or Done, shows in place of its time. With the time hidden, the status stays at the end of the top line."
  - "Row height": two radio cards, "Fit each thread" and "Same height" (`SidebarRowLayoutRow.tsx:877-912`).
  - The chip "Environment" and the button "Multiple environments" serve remote access, which is out of scope.
- **"Panel animations" preview:** a small drawing of the app with a sidebar, a composer and a right panel. A click opens or closes the drawn panels at the set speed. Its `aria-label` is "Replay panel animation preview" (`PanelAnimationsPreview.tsx:15`).
- **"Environment identification" description** (`AP:130-136`):
  - Dev or Nightly channel: "Choose how Dev and Nightly environments are identified."
  - Other channel: "Show Dev or Nightly artwork in the sidebar header."
  - Dev or Nightly channel, and the theme hides the artwork: "Only built-in themes show artwork, so this theme shows the version pill."
  - Other channel, and the theme hides the artwork: "Only built-in themes show artwork."

### Section 2.3: Typography

| Row title (exact t3code words) | Description (exact words)                                                            | Control (kind; options with their labels; default)                                                                                                          | t3code setting key                                                  | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| ------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------- | ---------- | --------------------------- | --------------------------- | ------------------ |
| Interface font                 | "Everything outside code blocks and the terminal."                                   | Font family control, then a size select. Sizes 12 to 20, each item "`{n}` px". Default family: empty (the built-in font). Default size: 16 (`con:185-191`). | `fontFamilySans`, `fontSizeInterface`                               | no                            | ST-09      | In                          | Add                         | `TY:71-103`        |
| Monospace font                 | "Code blocks, diffs, file previews, and the terminal."                               | Font family control, monospace fonts only, then a size select. Sizes 10 to 18. Default family: empty. Default size: 13 (`con:201-207`).                     | `fontFamilyCode`, `fontSizeCode`                                    | no                            | ST-09      | In                          | Add                         | `TY:329-350`       |
| Prompt font                    | "Only the box you write prompts in. Mono works well here."                           | Font family control, then a size select. Sizes 12 to 20. Default family: empty (the interface font). Default size: 14 (`con:193-199`).                      | `fontFamilyComposer`, `fontSizePrompt`                              | no                            | ST-09      | In                          | Add                         | `TY:105-137`       |
| Code font                      | "Code blocks, diffs, and file previews."                                             | Font family control, monospace fonts only, then a size select. Sizes 10 to 18. Default size: 13.                                                            | `fontFamilyCode`, `fontSizeCode`                                    | no                            | ST-09      | In                          | Add                         | `TY:139-183`       |
| Terminal font                  | "Terminal output, independent from code blocks and diffs."                           | Font family control, monospace fonts only, then a size select. Sizes 8 to 20. Default family: empty. Default size: 12 (`con:209-215`).                      | `fontFamilyTerminal`, `fontSizeTerminal`                            | no                            | ST-09      | In                          | Add                         | `TY:185-227`       |
| Word wrap                      | "Wrap long lines in code blocks, diffs, and file previews by default."               | Switch. Default: on (`con:650`).                                                                                                                            | `wordWrap`                                                          | no                            | TL-12      | In                          | Add                         | `TY:260-286`       |
| Separate fonts                 | "Set the prompt, code, and terminal fonts separately instead of one monospace font." | Switch. Default: off (`TY:358-362`).                                                                                                                        | Not in `con`. Local storage, key `TYPOGRAPHY_ADVANCED_STORAGE_KEY`. | no                            | ST-09      | In                          | Add                         | `TY:299-321`       |
| Font smoothing                 | "Use thinner grayscale text smoothing instead of the macOS default."                 | Switch. Default: on (`con:533`).                                                                                                                            | `fontSmoothing`                                                     | no                            | ST-26      | In                          | Add                         | `TY:229-258`       |

- Section title: "Typography" (`TY:374`). No section description. No header action.
- **Two modes** (`TY:371-383`). "Separate fonts" off: the rows are "Interface font", "Monospace font", "Word wrap". "Separate fonts" on: the rows are "Interface font", "Prompt font", "Code font", "Terminal font", "Word wrap". "Monospace font" is the "Code font" row with a different title and description.
- "Separate fonts" and "Font smoothing" are in the "Advanced" fold (`TY:377-382`).
- "Font smoothing" shows only on macOS (`TY:234`).
- **Font family control** (`TY:477-539`). When the browser lets the app list the installed fonts, the control is a picker with a search field: placeholder "Search fonts…", empty text "No fonts found." (`FontFamilyPicker.tsx:206-212`). If not, the control is a text field. Its placeholder is the name of the default font. The text field shows as invalid when the typed font is not installed, or is not monospace in a row that needs monospace.
- Toast when a picked font is not monospace (`FontFamilyPicker.tsx:149-150`): title template ""`{font}`" isn't monospace", description "Code and terminal need a fixed-width font, so the current font was kept."
- **Previews below a font row** (`TY:134`, `TY:180`, `TY:215`, `TY:328-349`). The rows show a prompt preview, a code preview, and a terminal preview. In the mode with "Separate fonts" off, the "Interface font" row shows the prompt preview, and the "Monospace font" row shows the code preview and the terminal preview. I did not read the content of `SettingsFontPreviews.tsx`.
- The reset button of a font row sets the family and the size to the defaults (`TY:86-91`).

## Page 2: Appearance

Route: `apps/web/src/routes/_chat.settings.appearance.tsx`. Panel: `AppearanceSettingsPanel` (`AP:96`).

### Section 2.1: Colors & themes

The section title "Colors & themes" is for screen readers only (`hideTitle`, `AP:160`). The section has
no settings rows. It has two blocks with a heading each. The table has one line for each block.

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
|---|---|---|---|---|---|---|---|---|
| Color scheme | none | Three tiles in a row. Each tile shows a small drawing of the app and a label: "System", "Light", "Dark". The System tile shows the light colors on the left half and the dark colors on the right half. Default: not read. | Not in `con`. The hook `useTheme` holds it (`appearanceMode`). | no | ST-06 | In | Add | `TS:879-882`, `TS:716-754` |
| Themes | none | A grid of theme cards. One card for the standard theme "T3 Code" (`ThemePreviewCircles.tsx:59-68`). Five cards for the built-in themes (`TS:58-64`). One card for each theme that the environment publishes. One card for each custom theme or theme collection. Default: the standard theme (not read in `useTheme`). | Not in `con`. The hook `useTheme` holds it (`theme`, `themeHalves`). | no | ST-06, ST-07, ST-08 | In | Add | `TS:883-907`, `TS:770-875` |

- Header actions of "Themes": button "Create theme" (paintbrush icon) and button "Add theme" (plus icon)
  (`TS:886-904`).
- "Create theme" opens the theme editor with the active theme as the start (`TS:889-896`). I did not
  read `ThemeEditorPanel.tsx`.
- "Add theme" opens the dialog "Add a theme" (`ThemeImportDialog.tsx:209`). Words read in that file:
  "Theme JSON", "or import a file", "Choose files", "Reading…", "Theme file",
  "Drop T3 Code or VS Code .json files", "Already installed", "Update existing", "Keep both", "Back",
  "Cancel", "Add theme". I did not read the layout of the dialog.
- The dialog also has a search of community themes (`ThemeSearchSection.tsx:315-318`): "Search community
  themes", "Find open-source themes from Open VSX." That search calls an outside service.
- A theme card can give one theme to light mode and a different theme to dark mode. Tooltip words on the
  card: "Use for both light and dark", "Use for light mode only", "Use for dark mode only",
  "Use the first variants for light and dark" (`TS:450-455`).
- Actions on a theme card: "Duplicate theme", "Edit theme", "Export theme file", "Remove theme" or
  "Remove themes" (`TS:372`, `TS:394`, `TS:416`, `TS:440`). I did not read which card has which action.
- Remove dialog (`TS:963-1044`). Title template: "Remove “`{label}`”?" or "Remove themes from
  “`{collection}`”?". Description: "You can bring it back anytime by importing its JSON file." or
  "Select the variants you want to remove. You can restore them by importing the extension again."
  Buttons: "Cancel"; "Remove theme", "Remove selected", or "Remove selected (`{count}`)".
- Toasts: "Couldn’t save theme selection" / "Try again." (`TS:586-587`). "Couldn’t remove theme" /
  "Try again." (`TS:596-597`). "`{label}` added" / "It’s now active." (`TS:954-955`). "`{label}` added" /
  "It’s now your light theme." or "It’s now your dark theme." (`TS:941-945`).
- No empty state is in source: the standard card is always there.

### Section 2.2: Interface

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
|---|---|---|---|---|---|---|---|---|
| Contrast | "Adjust the contrast of colors and borders across the interface." | Slider with a value box. Value text template: "`{value}`%". Range 50 to 200, step 5 (`con:167-168`, `AP:218`). Default: 100 (`con:173`). | `appearanceContrast` | no | ST-26 | In | Add | `AP:179` |
| Glass opacity | "Higher values make menus, dialogs, and the composer more solid." | Slider with a value box. Value text template: "`{value}`%". Range 40 to 100, step 5 (`con:156-157`, `AP:264`). Default: 80 (`con:165`). | `glassOpacity` | no | ST-26 | In | Add | `AP:227` |
| Chat width | "Set how wide messages and the composer can grow on large screens." | Select. "Comfortable (default)", "Wide", "Full". The closed select shows "Comfortable". Default: Comfortable (`con:441`). | `chatWidth` | no | TL-12 | In | Add | `AP:273` |
| HTML preview width | "Let HTML previews in a chat grow wider than its messages, which stay centered." | Select. "Match chat (default)", "Wide", "Full". Default: Match chat (`con:442-444`). | `htmlPreviewWidth` | no | ST-26 (BR-22, a setting of BR-10) | In | Add | `AP:305` |
| Thread details | "Choose what the thread details card shows. On the card, right-click for this list or drag an item to move it." | Menu button. Button text template: "`{enabled}` of `{total}` on". The menu content is `ThreadDetailsItemsMenuItems` (not read). The 15 items and their defaults are in the list below the table. | `threadDetailsItems`, `threadDetailsOrder` | no | ST-11, TH-24 | In | Add | `ThreadDetailsItemsRow.tsx:26` |
| Sidebar thread rows | "Choose what sidebar thread cards show, and where." | Button "Customize". It opens a dialog. See the list below the table. | `sidebarRowLayout` | no | TH-40 | In | Add | `SidebarRowLayoutRow.tsx:130` |
| Effort display | "Show reasoning effort in the composer as its name, such as High, or as bars." | Select. "Word (default)", "Bars". The closed select shows "Word". Default: Word (`con:446`). | `effortDisplay` | no | MO-15 | In | Add | `AP:347` |
| Render math | "Typeset LaTeX math, such as $x^2$ or \\[x^2\\], in messages and Markdown previews. The composer keeps TeX source editable." | Switch. Default: off (`con:653`). | `mathRenderingEnabled` | no | ST-11, BR-12 | In | Add | `AP:380` |
| Panel animations | "Set how fast panels open and close." | A preview button and a slider with a value box. Value text template: "`{value}` ms". Range 0 to 400, step 25 (`con:174-175`, `AP:441`). Default: 0 (`con:183`). | `panelAnimationDurationMs` | no | ST-11 | In | Add | `AP:412` |
| Environment identification | One of four texts. See the list below the table. | Select. The options change with the release channel of the app (`AP:53-77`). Dev channel: "Dev artwork", "Nightly artwork", "Version pill", "None". Nightly channel: "Nightly artwork", "Dev artwork", "Version pill", "None". Other channel: "None", "Nightly artwork", "Dev artwork". Default: the value `artwork` (`con:227`), which is the first option of each list. | `environmentIdentificationMode` | no | ST-26 | In | Defer. Reason: it identifies the Dev and Nightly release tracks, and the tracks are ST-14b, Later. | `AP:463` |
| Composer context | "Keep branch and worktree controls below the composer after a thread starts." | Switch. Default: off (`con:540-542`). | `persistComposerContextStrip` | no | ST-11 | In | Add | `AP:505` |

- Section title: "Interface" (`AP:178`). No section description. No header action.
- "Panel animations", "Environment identification" and "Composer context" are in the "Advanced" fold
  (`AP:405-532`).
- **Thread details items** (`apps/web/src/components/chat/threadDetailsItems.ts:6-38`). On by default:
  "Environment and worktree", "Open in editor", "Project scripts", "Branch and pull request",
  "Git actions", "Repositories", "Changes", "Servers", "Automations", "Lineage", "Side chats". Off by
  default: "Agent tasks", "Usage limits", "Context window", "Machine load". "Machine load" serves RM-24,
  which is Later. "Environment and worktree" names an environment, which is out of scope.
- **Sidebar thread rows dialog** (`SidebarRowLayoutRow.tsx:142-183`, `350-440`):
  - Title: "Sidebar thread rows". Description: "Choose what each thread row shows, and where."
  - Footer buttons: "Reset" (disabled when the layout is the default) and "Done".
  - A "Preview" block shows sample thread rows. Buttons above it: "One environment" and
    "Multiple environments". A handle with the label "Preview width" changes the width.
  - Line above the lanes: "Layout · drag items to move them". Button: "Spacer" (plus icon).
  - Four lanes with the labels "Top", "Middle", "Bottom", "Hidden". Each lane holds chips that the
    person drags. Empty Hidden lane text: "Drop an item here to hide it."
  - Chips (`packages/client-runtime/src/threadRowLayout.ts:7-30`): "Thread title", "Project icon",
    "Project name", "Environment", "Branch and worktree", "Running terminals", "Pull request",
    "Linked issues", "Provider", "Running subagents", "Time and status", "Spacer".
  - A chip has a menu with the title template "Show `{item}` as". Choices: "Icon only",
    "Icon and name", "One line", "Wrap to two lines" (`SidebarRowLayoutRow.tsx:548-557`).
  - The title chip cannot go to the Hidden lane (`SidebarRowLayoutRow.tsx:413`).
  - Note below the lanes: "A thread's status, such as Working or Done, shows in place of its time. With
    the time hidden, the status stays at the end of the top line."
  - "Row height": two radio cards, "Fit each thread" and "Same height" (`SidebarRowLayoutRow.tsx:877-912`).
  - The chip "Environment" and the button "Multiple environments" serve remote access, which is out of
    scope.
- **"Panel animations" preview:** a small drawing of the app with a sidebar, a composer and a right
  panel. A click opens or closes the drawn panels at the set speed. Its `aria-label` is
  "Replay panel animation preview" (`PanelAnimationsPreview.tsx:15`).
- **"Environment identification" description** (`AP:130-136`):
  - Dev or Nightly channel: "Choose how Dev and Nightly environments are identified."
  - Other channel: "Show Dev or Nightly artwork in the sidebar header."
  - Dev or Nightly channel, and the theme hides the artwork: "Only built-in themes show artwork, so
    this theme shows the version pill."
  - Other channel, and the theme hides the artwork: "Only built-in themes show artwork."

### Section 2.3: Typography

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
|---|---|---|---|---|---|---|---|---|
| Interface font | "Everything outside code blocks and the terminal." | Font family control, then a size select. Sizes 12 to 20, each item "`{n}` px". Default family: empty (the built-in font). Default size: 16 (`con:185-191`). | `fontFamilySans`, `fontSizeInterface` | no | ST-09 | In | Add | `TY:71-103` |
| Monospace font | "Code blocks, diffs, file previews, and the terminal." | Font family control, monospace fonts only, then a size select. Sizes 10 to 18. Default family: empty. Default size: 13 (`con:201-207`). | `fontFamilyCode`, `fontSizeCode` | no | ST-09 | In | Add | `TY:329-350` |
| Prompt font | "Only the box you write prompts in. Mono works well here." | Font family control, then a size select. Sizes 12 to 20. Default family: empty (the interface font). Default size: 14 (`con:193-199`). | `fontFamilyComposer`, `fontSizePrompt` | no | ST-09 | In | Add | `TY:105-137` |
| Code font | "Code blocks, diffs, and file previews." | Font family control, monospace fonts only, then a size select. Sizes 10 to 18. Default size: 13. | `fontFamilyCode`, `fontSizeCode` | no | ST-09 | In | Add | `TY:139-183` |
| Terminal font | "Terminal output, independent from code blocks and diffs." | Font family control, monospace fonts only, then a size select. Sizes 8 to 20. Default family: empty. Default size: 12 (`con:209-215`). | `fontFamilyTerminal`, `fontSizeTerminal` | no | ST-09 | In | Add | `TY:185-227` |
| Word wrap | "Wrap long lines in code blocks, diffs, and file previews by default." | Switch. Default: on (`con:650`). | `wordWrap` | no | TL-12 | In | Add | `TY:260-286` |
| Separate fonts | "Set the prompt, code, and terminal fonts separately instead of one monospace font." | Switch. Default: off (`TY:358-362`). | Not in `con`. Local storage, key `TYPOGRAPHY_ADVANCED_STORAGE_KEY`. | no | ST-09 | In | Add | `TY:299-321` |
| Font smoothing | "Use thinner grayscale text smoothing instead of the macOS default." | Switch. Default: on (`con:533`). | `fontSmoothing` | no | ST-26 | In | Add | `TY:229-258` |

- Section title: "Typography" (`TY:374`). No section description. No header action.
- **Two modes** (`TY:371-383`). "Separate fonts" off: the rows are "Interface font", "Monospace font",
  "Word wrap". "Separate fonts" on: the rows are "Interface font", "Prompt font", "Code font",
  "Terminal font", "Word wrap". "Monospace font" is the "Code font" row with a different title and
  description.
- "Separate fonts" and "Font smoothing" are in the "Advanced" fold (`TY:377-382`).
- "Font smoothing" shows only on macOS (`TY:234`).
- **Font family control** (`TY:477-539`). When the browser lets the app list the installed fonts, the
  control is a picker with a search field: placeholder "Search fonts…", empty text "No fonts found."
  (`FontFamilyPicker.tsx:206-212`). If not, the control is a text field. Its placeholder is the name of
  the default font. The text field shows as invalid when the typed font is not installed, or is not
  monospace in a row that needs monospace.
- Toast when a picked font is not monospace (`FontFamilyPicker.tsx:149-150`): title template
  ""`{font}`" isn't monospace", description "Code and terminal need a fixed-width font, so the current
  font was kept."
- **Previews below a font row** (`TY:134`, `TY:180`, `TY:215`, `TY:328-349`). The rows show a prompt
  preview, a code preview, and a terminal preview. In the mode with "Separate fonts" off, the
  "Interface font" row shows the prompt preview, and the "Monospace font" row shows the code preview and
  the terminal preview. I did not read the content of `SettingsFontPreviews.tsx`.
- The reset button of a font row sets the family and the size to the defaults (`TY:86-91`).


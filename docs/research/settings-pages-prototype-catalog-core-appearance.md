# Catalog of the Settings pages prototype: Appearance

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- Path short forms in the Source column: `AP` = `settings/AppearanceSettingsPanel.tsx`. `TY` =
  `settings/TypographySettings.tsx`. `TS` = `settings/ThemeSettings.tsx`. `SR` =
  `settings/SidebarRowLayoutRow.tsx`.
- No row on this page can have a Project override. The page has no Project selector.
- "(default X)" in the Item column gives the value of a new machine.
- The tables "Different from t3code, on purpose", "Left out" and "Open, for the maintainer" for this page
  are in `settings-pages-prototype-catalog-core.md` (SP-159 to SP-177, SP-Q100 to SP-Q107).

## Appearance

### Colors & themes

The section title is for screen readers only. The section has two blocks with a heading each.

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-111 | "Color scheme": three tiles, "System", "Light", "Dark" (default System). Each tile shows a small drawing of the app. The System tile is half light and half dark. The drawing uses the colors of the selected themes. | C | ST-06 | `TS:716`, `settings/ThemeWireframe.tsx` | W |
| SP-112 | "Themes": a grid of six theme cards: "Cogwork", "T3 Chat", "Grove", "Ocean", "Ember", "Iris". Each card shows a light circle and a dark circle. A click on the card uses the theme for the two modes. Tooltip: "Use for both light and dark". | C | ST-06, ST-07 | `TS:105`, `TS:770` | W |
| SP-113 | A click on one circle of a theme card uses the theme for that mode only. The selected circle shows a ring and a sun or moon mark. Tooltips: "Use for light mode only", "Use for dark mode only". | C | ST-06 | `settings/ThemePreviewCircles.tsx:152` | W |
| SP-114 | Card action "Duplicate theme" (copy icon). It opens the dialog "Create theme". | C | ST-08 | `TS:355` | S |
| SP-115 | Header button "Create theme" (brush icon). It opens a dialog with the title "Create theme" and one line of placeholder text. | C | ST-08 | `TS:886`, `settings/ThemeEditorPanel.tsx:1239` | S |
| SP-116 | Header button "Add theme" (plus icon). It opens a dialog with the title "Add a theme" and one line of placeholder text. | C | ST-07 | `TS:901`, `settings/ThemeImportDialog.tsx:209` | S |

### Interface

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-117 | "Contrast": a slider with a value box "{n}%". Range 50 to 200, step 5 (default 100). Description: "Adjust the contrast of colors and borders across the interface." | C | ST-26 | `AP:179` | W |
| SP-118 | "Glass opacity": a slider with a value box "{n}%". Range 40 to 100, step 5 (default 80). Description: "Higher values make menus, dialogs, and the composer more solid." | C | ST-26 | `AP:227` | W |
| SP-119 | "Chat width": a select with "Comfortable (default)", "Wide", "Full". Description: "Set how wide messages and the composer can grow on large screens." | C | TL-12 | `AP:273` | W |
| SP-120 | "HTML preview width": a select with "Match chat (default)", "Wide", "Full". Description: "Let HTML previews in a chat grow wider than its messages, which stay centered." | C | ST-26 | `AP:305` | W |
| SP-121 | "Thread details": a menu button "{n} of 14 on". The menu has the heading "Show in thread details" and 14 check items: "Worktree", "Open in editor", "Project scripts", "Branch and pull request", "Git actions", "Repositories", "Changes", "Servers", "Automations", "Lineage", "Side chats", "Agent tasks", "Usage limits", "Context window". The last three are off by default. Description: "Choose what the thread details card shows. On the card, right-click for this list or drag an item to move it." | C | ST-11, TH-24 | `settings/ThreadDetailsItemsRow.tsx:26`, `chat/ThreadDetailsItemsMenu.tsx` | W |
| SP-122 | Menu item "Reset to default" in the "Thread details" menu, and a reset button on the row. They show when a check item is not at its default. | C | ST-11 | `chat/ThreadDetailsItemsMenu.tsx:43` | W |
| SP-123 | "Sidebar thread rows": a button "Customize" and a reset button. Description: "Choose what sidebar thread cards show, and where." The button opens the dialog "Sidebar thread rows" with the description "Choose what each thread row shows, and where." | C | TH-40 | `SR:120` | W |
| SP-124 | Dialog block "Preview": four sample thread rows. The rows follow the layout below. A click selects a row. | C | TH-40 | `SR:693` | W |
| SP-125 | Dialog button "Randomize". It changes the order of the sample rows. | C | TH-40 | `SR:742` | W |
| SP-126 | Dialog handle "Preview width". A drag or the arrow keys change the width of the preview. A double click sets the start width. | C | TH-40 | `SR:647` | W |
| SP-127 | Dialog lanes "Top", "Middle", "Bottom", "Hidden" below the line "Layout · drag items to move them". Each lane holds chips: "Thread title", "Project icon", "Project name", "Branch and worktree", "Running terminals", "Pull request", "Linked issues", "Harness", "Running subagents", "Time and status". A drag or the arrow keys move a chip. The title chip cannot go to "Hidden". Empty Hidden lane: "Drop an item here to hide it." | C | TH-40 | `SR:404`, `SR:442` | W |
| SP-128 | Dialog button "Spacer" (plus icon). It adds a chip "space" to the Bottom lane. A spacer that goes to "Hidden" is removed. | C | TH-40 | `SR:389` | W |
| SP-129 | Chip menu "Show {item} as". "Thread title": "One line", "Wrap to two lines". "Branch and worktree": "Icon and name", "Icon only". | C | TH-40 | `SR:561` | W |
| SP-130 | Dialog note: "A thread's status, such as Working or Done, shows in place of its time. With the time hidden, the status stays at the end of the top line." | C | TH-40 | `SR:419` | S |
| SP-131 | Dialog block "Row height": two radio cards with a small drawing, "Fit each thread" and "Same height". "Same height" keeps the empty lines of a row. | C | TH-40 | `SR:877` | W |
| SP-132 | Dialog footer: "Reset" (disabled when the layout is the default) and "Done". | C | TH-40 | `SR:165` | W |
| SP-133 | "Effort display": a select with "Word (default)", "Bars". Description: "Show reasoning effort in the composer as its name, such as High, or as bars." | C | MO-15 | `AP:347` | W |
| SP-134 | "Render math": a switch (default off). Description: "Typeset LaTeX math, such as $x^2$ or \\[x^2\\], in messages and Markdown previews. The composer keeps TeX source editable." | C | ST-11, BR-12 | `AP:380` | W |
| SP-135 | "Advanced" fold of the section. It is closed at the start. A search jump to a row in it opens it. | C | ST-11 | `settings/AdvancedSettings.tsx:13` | W |
| SP-136 | Advanced › "Panel animations": a slider with a value box "{n} ms". Range 0 to 400, step 25 (default 0). Description: "Set how fast panels open and close." | C | ST-11 | `AP:412` | W |
| SP-137 | Advanced › "Panel animations" preview: a small drawing of the app. A click opens or closes the drawn panels at the set speed. | C | ST-11 | `settings/PanelAnimationsPreview.tsx` | W |
| SP-138 | Advanced › "Composer context": a switch (default off). Description: "Keep branch and worktree controls below the composer after a thread starts." | C | ST-11 | `AP:505` | W |

### Typography

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-139 | "Interface font": a text field for the font family (placeholder "System default") and a size select, 12 to 20 px (default 16 px). Description: "Everything outside code blocks and the terminal." One reset button resets the family and the size. | C | ST-09 | `TY:71` | W |
| SP-140 | "Monospace font": a family text field (placeholder "SF Mono") and a size select, 10 to 18 px (default 13 px). Description: "Code blocks, diffs, file previews, and the terminal." The row shows when "Separate fonts" is off. | C | ST-09 | `TY:329` | W |
| SP-141 | "Prompt font": a family text field and a size select, 12 to 20 px (default 14 px). Description: "Only the box you write prompts in. Mono works well here." The row shows when "Separate fonts" is on. | C | ST-09 | `TY:105` | W |
| SP-142 | "Code font": a family text field and a size select, 10 to 18 px (default 13 px). Description: "Code blocks, diffs, and file previews." The row shows when "Separate fonts" is on. | C | ST-09 | `TY:139` | W |
| SP-143 | "Terminal font": a family text field and a size select, 8 to 20 px (default 12 px). Description: "Terminal output, independent from code blocks and diffs." The row shows when "Separate fonts" is on. | C | ST-09 | `TY:185` | W |
| SP-144 | Font previews below the font rows: a prompt sample, a diff sample, a terminal sample. Each sample uses the family and the size of its row. | C | ST-09 | `settings/SettingsFontPreviews.tsx` | W |
| SP-145 | "Word wrap": a switch (default on). Description: "Wrap long lines in code blocks, diffs, and file previews by default." | C | TL-12 | `TY:260` | W |
| SP-146 | Advanced › "Separate fonts": a switch (default off). Description: "Set the prompt, code, and terminal fonts separately instead of one monospace font." It changes the set of font rows. | C | ST-09 | `TY:299` | W |
| SP-147 | Advanced › "Font smoothing": a switch (default on), on macOS only. Description: "Use thinner grayscale text smoothing instead of the macOS default." | C | ST-26 | `TY:229` | W |

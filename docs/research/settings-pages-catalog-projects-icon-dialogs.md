# Settings pages catalog: Projects, the dialogs of "Project icon"

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` has the row "Project icon" (SP-PR-10 to SP-PR-16) and explains the columns. No item of this file is a setting: each one changes the icon in the Project record. Prototype file for each row: `settings-prototype-page-projects-icon.tsx`. `S/` = `.repos/t3code/apps/web/src/components/settings/`.

## Projects

### Dialog "Choose project icon" (button "Choose icon")

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-28 | The dialog | none | A dialog of the app, `lg` wide at most. Its fields start from the current icon of the Project. Nothing is saved before "Save icon". | not a setting | PJ-07 | `S/ProjectIconPickerDialog.tsx:120-294` | W |
| SP-PR-29 | Title | "Choose project icon" | — | not a setting | PJ-07 | same | W |
| SP-PR-30 | Description | "Choose an icon, emoji, or monogram." | — | not a setting | PJ-07 | same | W |
| SP-PR-31 | Tabs of the icon kind | Aria label: "Icon type". Items: "Icons", "Emoji", "Monogram". | A small outline toggle group. One item is always selected. Each tab keeps its own choice while the dialog is open. | not a setting | PJ-07 | same | W |
| SP-PR-32 | The tab that shows when the dialog opens | none | The tab of the kind of the current icon. For "Automatic" or a file: "Icons". | not a setting | PJ-07 | same | W |
| SP-PR-33 | Colour part | Label: "Color". Aria label of the group: "Icon color". | It shows on the tabs "Icons" and "Monogram". It hides on "Emoji". One colour is shared by the two tabs. First value: the colour of the current icon, or "blue". | not a setting | PJ-07 | same | W |
| SP-PR-34 | Colour button (18 of them) | Aria label, the colour name: "gray", "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose" | A round button of size 6 with a round swatch of size 4 (the 500 step of each Tailwind colour). The buttons wrap, with a gap of 1.5. The selected one has a border and `aria-pressed`. A focus ring shows for the keyboard. | not a setting | PJ-07 | same | W |
| SP-PR-35 | Tab "Icons": search field | Placeholder: "Search all icons". Aria label: "Search icons". Role: search box. | It filters the grid while the person types: an icon stays when its name contains the text (trimmed, no case). | not a setting | PJ-07 | same | W |
| SP-PR-36 | Tab "Icons": the grid | none | A box of height 40 that scrolls. 8 columns, 10 when the window is wide, gap 1. The prototype has 17 icons: folder, code, terminal, rocket, book-open, database, cloud, globe, box, bug, flask, hammer, shield, star, heart, leaf, compass. First value: the current icon, or "folder". | not a setting | PJ-07 | same | W; S for the icon set: the build offers the full icon set of Cogwork. |
| SP-PR-37 | Tab "Icons": one icon button | Aria label: the icon name | A square button. The icon has the selected colour. The selected one has a border and a background, and `aria-pressed`. Hover gives a background. | not a setting | PJ-07 | same | W |
| SP-PR-38 | Tab "Icons": empty text | "No icons found." | Centred, small, muted, when no icon name contains the search text. | not a setting | PJ-07 | same | W |
| SP-PR-39 | Tab "Monogram": preview | none | A square of size 12 at the left: the letters in white on the selected colour. While the letters are not valid, it shows the first two letters of the Project name. | not a setting | PJ-07 | same | W |
| SP-PR-40 | Tab "Monogram": field "Letters" | Label: "Letters" | A text input. First value: the letters of the current monogram, or the first two letters or digits of the Project name, in capitals. The browser does not complete it. The saved text is normalized (NFKC), trimmed and in capitals. | not a setting | PJ-07 | same | W |
| SP-PR-41 | Tab "Monogram": hint | "One or two letters or numbers." | Very small, muted, below the input. It is the description of the input for a screen reader. | not a setting | PJ-07 | same | W |
| SP-PR-42 | Tab "Monogram": validation | none | Valid: one or two characters, each a letter or a digit of any script. If not valid: the input is marked invalid (`aria-invalid`) and "Save icon" is disabled. No error text shows. | not a setting | PJ-07 | same | W |
| SP-PR-43 | Tab "Emoji": the grid | Aria label of each button: the emoji | 16 emoji in a grid of 8 columns (10 when wide): 🚀 📦 🧪 🔧 📚 🌐 🎨 ⚡ 🐛 🔒 🧭 💡 🗂️ 🧱 🌱 ⭐. The selected one has a border and a background, and `aria-pressed`. First value: the current emoji, or 🚀. | not a setting | PJ-07 | same | W |
| SP-PR-44 | Tab "Emoji": field for a different emoji | Label: "Or paste any emoji". Placeholder: "Paste an emoji". Aria label: "Custom emoji". | The first emoji in the text becomes the selection. A text with no emoji changes nothing. An emoji that is not in the grid has no mark in the grid. | not a setting | PJ-07 | same | W |
| SP-PR-45 | Button "Cancel" | "Cancel" | Outline. It closes the dialog and saves nothing. | not a setting | PJ-07 | same | W |
| SP-PR-46 | Button "Save icon" | "Save icon" | The primary button. It saves the choice of the tab that shows (icon with colour, emoji, or monogram with colour) and closes the dialog. Disabled only on "Monogram" with letters that are not valid. The row then shows the new preview, description and reset button. | the icon in the Project record | PJ-07 | same | W |
| SP-PR-47 | Other ways to close | none | The close button of the dialog, Escape, and a click outside. Each one saves nothing. | not a setting | PJ-07 | same | W |

### File dialog (button "Choose file")

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-48 | The dialog | none | A dialog of the app in the form of a command palette: `lg` wide at most, no padding, no close button. From top to bottom: the search field, the list, the footer. | not a setting | PJ-07 | `S/ProjectFaviconPickerDialog.tsx:102-140` | W |
| SP-PR-49 | Title, for a screen reader only | "Choose project icon" (title and aria label) | Not visible. | not a setting | PJ-07 | same | W |
| SP-PR-50 | Search field | Placeholder: "Search image files…" | It has the focus when the dialog opens. Height 11, no box, a line below it. It filters the list: a file stays when its path contains the text (trimmed, no case). | not a setting | PJ-07 | same | W |
| SP-PR-51 | Enter in the search field | none | It selects the first file of the list and closes the dialog. With an empty list it does nothing. The arrow keys do not move in the list. | not a setting | PJ-07 | same | W; S for the arrow keys: see SP-PR-204. |
| SP-PR-52 | The list | none | A box of height 64 that scrolls, with padding 2. | not a setting | PJ-07 | same | W |
| SP-PR-53 | One row for each image file | Line 1: the file name. Line 2: the path in the Project folder. | An image icon, the name in medium weight, the path very small and muted. Each line truncates. Hover and keyboard focus give a background. A click saves the file as the icon and closes the dialog. The description of "Project icon" then shows the path. | the icon file in the Project record | PJ-07 | same | W |
| SP-PR-54 | The list with no match | none | The list is empty. No text shows. | not a setting | PJ-07 | same | S: the build shows an empty text. |
| SP-PR-55 | Footer hint | "Select icon ↵" | Very small, muted, at the left of the footer. | not a setting | PJ-07 | same | W |
| SP-PR-56 | Footer button "Open in Finder" | "Open in Finder" | A very small ghost button at the right. In the prototype it saves the fixed path `~/Pictures/project-icon.png` and closes. t3code names the file manager of the system ("Open in {file manager}"). | the icon file in the Project record | PJ-07 | same | S: the build opens the file dialog of the system and saves the file that the person picks. |
| SP-PR-57 | Footer button "Close" | "Close" | A very small ghost button. It closes the dialog and saves nothing. | not a setting | PJ-07 | same | W |
| SP-PR-58 | Other ways to close | none | Escape, and a click outside. Each one saves nothing. | not a setting | PJ-07 | same | W |
| SP-PR-59 | The files of the list (a fixture) | "icon.png", "favicon.svg", "apple-touch-icon.png", "logo.png", "logo-dark.png" with their paths | The same five files for each Project. | not a setting: fixture | PJ-07 | Cogwork | S: the build lists the image files of the Project folder. |

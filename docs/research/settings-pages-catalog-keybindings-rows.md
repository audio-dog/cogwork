# Settings pages catalog: Keybindings, the rows

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The words and the short names are in `settings-pages-catalog-keybindings.md`.

## Keybindings

### A row

A row has two sides. Left: the title, and one line below it. Right, in this order: the conflict warning, the row menu button, the "Save" button, the key. On a narrow row the right side goes below the left side.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-31 | Row title, heading level 3 | The label of the command, such as "Sidebar: Toggle" | Small medium text. The labels are in the file `-commands`. A command with no label in the list gets one from its id: each part in title case, joined with ": ". | NS-list | ST-03, SET-11 | `KS:1064-1072`, `KL:595` (`R:271-281`; `D:128-131`) | W |
| SP-KB-32 | Tooltip of the title, above the title | The command id, such as `sidebar.toggle` | Shows on hover of the title or of the badge. | NS-list | ST-03 | `KS:1064-1072` (`R:273-279`) | W |
| SP-KB-33 | Badge "Custom", outline, after the title | "Custom" | Shows on each row that comes from a rule of the person, when the command id does not start with `script.`. This includes an "Unassigned" row. A default row has no badge. | NS-rule | ST-03, SET-12 | `KS:1054-1062`, `KL:159-181` (`R:276`; `RS:71-72`) | W |
| SP-KB-34 | Badge "Project", outline, after the title | "Project" | Shows on each row whose command id starts with `script.`. It is not a scope: the rule is for the machine, as each other rule. | NS-rule | PJ-08 | `KL:164-167` (`R:276`; `RS:71-72`) | W |
| SP-KB-35 | Line below the title, usual form | "When", then the condition button | See the file `-when`. | NS-rule | ST-03 | `KS:1074-1100` (`R:283-290`) | W |
| SP-KB-36 | Row menu button: an ellipsis icon, ghost, small | aria-label "Actions for {label}" | Not visible at rest. It shows when the pointer is on the row, when keyboard focus is in the row, while its menu is open, and always on a touch device. It keeps its place when hidden, and it stays in the tab order: Tab to it makes it show. | NS-view | ST-03 | `KS:1019-1032`, `:1102-1114` (`R:231-249`, `:323`) | W |
| SP-KB-37 | Search target of a row (the jump of SP-FR-58 to SP-FR-61) | — | The first row of each command has the anchor `keybinding-{command id}`. A jump from the sidebar search scrolls that row to the centre, gives it focus and shows a short pulse. | NS-view | ST-03 | `KS:1495-1504` (`P:87-95`; `settings-prototype-layout.tsx:17-44`) | W |

### The key at rest

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-38 | Key button: a ghost button that holds the key caps, at the right end of the row | aria-label "Edit shortcut for {label}: {key label}", for example "Edit shortcut for Sidebar: Toggle: ⌘ B" | Shows when the row has no draft and is not recording. A click starts a recording (SP-KB-43). One key cap (`Kbd` of `@cogwork/ui`) for each part of the chord, from `formatForDisplay(chord, { parts: true })` of the library, with the platform and the keyboard layout of the person. | NS-rule | ST-03, SP-D3 | `KS:905-927` (`R:36-46`, `:201-216`) | W |
| SP-KB-39 | Key caps on macOS | Modifiers in the order "⌃" "⌥" "⇧" "⌘", then the key. `Mod+Shift+K` shows "⇧" "⌘" "K". `Mod+Alt+Shift+A` shows "⌥" "⇧" "⌘" "A". | `Mod` and `Meta` show "⌘". `Control` shows "⌃". The one-text form has a space between parts: "⇧ ⌘ K". | NS-view | ST-03, SP-D3 | `apps/web/src/keybindings.ts:343-380` (library; `T:101-107`) | W |
| SP-KB-40 | Key caps on Windows and Linux | Words in the order "Ctrl" "Alt" "Shift", then the key. `Mod+Shift+K` shows "Ctrl" "Shift" "K". | `Mod` and `Control` show "Ctrl". `Meta` shows "Win" on Windows and "Super" on Linux. The one-text form has "+" between parts: "Ctrl+Shift+K". | NS-view | ST-03, SP-D3 | same (library; `T:103`) | W |
| SP-KB-41 | Names of keys in a key cap, on each system | Enter "↵". Arrows "↑" "↓" "←" "→". Tab "⇥". Backspace "⌫". Space "␣". Escape "Esc". A letter in upper case. "F6" as "F6". | These come from the library. t3code shows words ("Up", "Space"). | NS-view | ST-03, SP-D3 | library (`T:104-105`) | W |
| SP-KB-42 | Key button of a row whose key text is not a chord that the library knows | "Unassigned" (muted) | The prototype shows this word, and the "When" line stays. Such a rule can come only from the file or from a paste. The build must show it as a file problem (SP-KB-221). | NS-rule | SP-D3 | Cogwork (`R:192`, `:211-215`; `RS:46-51`) | S |

### Recording a key

The page records with `useHotkeyRecorder` of the library, with the options `ignoreInputs: false`, `recordTab: true`, `cancelOnBlur: false`, and one chord (no sequence). During a recording the library takes each key press of the window before the app does, stops its usual effect, and stops each registered hotkey.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-43 | State "Recording": a text field in place of the key button | Placeholder "Press shortcut". aria-label "Keybinding for {label}" | The field is empty, 11 rem wide, 1.75 rem high, mono font, extra small text. It has focus. It starts with a click on the key button, with focus on the field (Tab or click), or with a key press in the field in the state "Draft". Only one field records at a time: a new recording ends each other one. | NS-view | ST-03, SP-D3 | `KS:905-943` (`R:99-138`; `T:143-153`) | W |
| SP-KB-44 | Recording: a press of only a modifier (Shift, Control, Alt/Option, Command/Meta) | — | Records nothing. The recording continues. | NS-view | ST-03 | `KL:630-639` (library; `T:123`, `:155-156`) | W |
| SP-KB-45 | Recording: a key with or without modifiers | The field then shows the key text, such as `Mod+Shift+K` or `Shift+K` | The first such press becomes the key draft. The recording ends. Focus stays in the field. The state is "Draft" (SP-KB-52), or "rest" when the chord is equal to the saved key. A held key (repeat) and a press during text composition record nothing. | NS-rule | ST-03, SP-D3 | `KS:807-833` (`R:155-156`, `:167`; `T:115-127`, `:158-160`) | W |
| SP-KB-46 | Recording: the form of the key text | `Mod+Shift+K`; on macOS Control+K is `Control+K`; on Windows Control+K is `Mod+K` | The library writes it. Shift with a symbol records the symbol: Command+Shift+[ is `Mod+{`. Command+Shift+1 is `Mod+Shift+1`. A key that the layout cannot name is recorded by its position, such as `Alt+[Slash]`. | NS-rule | SP-D3 | library (`T:115-141`) | W |
| SP-KB-47 | Recording: Escape with no modifier | — | Cancels. In a row: the key draft goes back to the saved key, the key button comes back and gets focus. When the row also has a draft of the `when`, that draft stays: the field stays with the saved key text, and it loses focus. Settings does not close. Escape with a modifier is recorded as a key (`Mod+Escape`). | NS-view | ST-03 | `KS:810-827` (`R:158-165`; `T:129-131`, `:162-169`) | W |
| SP-KB-48 | Recording: Backspace or Delete with no modifier | — | Ends the recording and records nothing. The draft does not change: it is not cleared (the page gives the library no "clear" handler). With no draft the key button comes back. A person cannot bind bare Backspace or bare Delete. With a modifier the key is recorded (`Mod+Backspace`). | NS-view | ST-03, SP-D3 | library `hotkey-recorder.js` (`R:95-97`; `T:132`) | W |
| SP-KB-49 | Recording: Enter | — | Is recorded as the key `Enter`. It does not save. | NS-view | ST-03 | `KL:648` (library; `T:121`) | W |
| SP-KB-50 | Recording: Tab | — | Is recorded as the key `Tab` (`Shift+Tab` with Shift). Focus does not move. A keyboard user leaves a recording with Escape. | NS-view | ST-03 | `KS:808` (`R:96`; `T:122`) | W |
| SP-KB-51 | Recording: the field loses focus | — | The recording stops. Nothing is recorded and nothing is cancelled: a draft stays. With no draft the key button comes back. | NS-view | ST-03 | `KS:939`, `:892` (`R:124`) | W |

### The draft and "Save"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-52 | State "Draft": the field shows the key text of the draft | For example `Mod+Shift+K`. Placeholder with an empty draft and no recording: "Unassigned" | A row has a draft when its key draft is not the saved key text, or its `when` draft is not the saved `when` text. With a draft the row shows the field, not the key caps, also when only the `when` changed (the field then holds the saved key text). | NS-view | ST-03 | `KS:896-944` (`R:146`, `:193`) | W |
| SP-KB-53 | Draft: a key press in the field (not Tab, not bare Escape) | — | The usual effect of the key is stopped: a person cannot type or delete text. The press starts a new recording, and the field goes empty. That press is not the recorded key: a chord with a modifier needs one press (the modifier starts the recording), and a key with no modifier needs a second press. Enter does not save. | NS-view | ST-03, SP-D3 | Cogwork (`R:126-135`; `T:165-166`) | W |
| SP-KB-54 | Draft: Tab in the field | — | Moves focus to the next control. The draft and "Save" stay. | NS-view | ST-03 | `KS:808` (`R:127`) | W |
| SP-KB-55 | Draft: Escape with no modifier in the field | — | The same as SP-KB-47. The event stops there. | NS-view | ST-03 | `KS:810-827` (`R:129-133`; `T:162-163`) | W |
| SP-KB-56 | Draft: text put in the field without a key press (a paste from a menu, a drop) | — | The text becomes the key draft. On a save, text that the library knows is written in its form (`mod+shift+k` gives `Mod+Shift+K`); other text is written unchanged, with no error. | NS-rule | SP-D3 | `KS:940` (`R:125`; `RS:46-53`) | W |
| SP-KB-57 | Button "Save", small, primary, left of the key field | "Save" | Shows only when the row has a draft. Disabled when the key draft is empty or the `when` text has an error. A conflict does not disable it. A click writes the rules that the file `-file-rules` gives. The row is then made again in its new place, with no draft. | NS-rule | ST-03, SET-12 | `KS:896-904` (`R:196-200`; `RS:184-193`) | W |
| SP-KB-58 | A draft has no "Cancel" button | — | Escape in the field resets only the key. No control resets a `when` draft: the person changes it back, or leaves the page. | NS-view | ST-03 | `KS:896-944` (`R:158-165`) | W |

### The row menu

The menu opens at the end edge of its button and is at least 9 rem wide. Each item applies immediately, with no "Save" and no confirmation. A draft of the row is lost.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-59 | Menu item | "Reset to default" | Shows on a "Custom" row of a command that has a default rule. It removes each rule of the person for that command. | NS-rule | ST-03, SET-12 | `KS:1013`, `:1034-1038` (`R:232`, `:252-254`; `RS:198-199`) | W |
| SP-KB-60 | Menu item, destructive (red) | "Unassign" | Shows only on a default row. It writes one remove rule. The row becomes an "Unassigned" row. | NS-rule | ST-03, SET-12 | `KS:1014`, `:1039-1043` (`R:233`, `:255-259`; `RS:195-196`) | W |
| SP-KB-61 | Menu item, destructive (red) | "Remove" | Shows on a row that is not a default row and is not "Unassigned". It removes the one rule of the row. | NS-rule | ST-03 | `KS:1016`, `:1044-1048` (`R:234`, `:260-264`; `RS:201-202`) | W |
| SP-KB-62 | Which items each kind of row has | — | Default row: "Unassign". "Custom" row of a command with a default: "Reset to default", "Remove". "Custom" row of a command with no default: "Remove". "Unassigned" row: "Reset to default". "Project" row: "Remove". No menu is empty. | NS-view | ST-03 | derived, `KS:1013-1016` (`R:232-234`) | W |

### The "Unassigned" row

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-63 | "Unassigned" row: the row of a remove rule | Title: the label. Badge "Custom". Key button: "Unassigned" (muted). aria-label "Edit shortcut for {label}: Unassigned" | Shows for a remove rule, but not when the next rule in the file is a binding for the same command (that pair is one changed default, and it shows as one "Custom" row). It keeps the place of the default in the order. It never has a conflict. | NS-rule | ST-03, SET-12 | `KS:920-923` (`RS:86-95`, `:114-123`; `R:211-215`) | W |
| SP-KB-64 | Line below the title of an "Unassigned" row with no draft | "No keyboard shortcut assigned. Click Unassigned to set one." | It is in the place of the "When" line. With a draft the "When" line shows. | NS-view | ST-03 | `KS:1127-1128` (`R:308-310`) | W |
| SP-KB-65 | Recording on an "Unassigned" row | — | A click on "Unassigned" starts a recording. A recorded key brings back the `when` of the removed default as the `when` draft. Escape puts the `when` draft back, so the row has no draft again. | NS-rule | ST-03 | `KS:788-796` (`R:152-161`) | W |

### The conflict warning

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-66 | Warning icon (a triangle, warning colour), first on the right side of the row | aria-label: the first sentence of the tooltip | It can get keyboard focus. It uses the draft of the row, so it shows before a save. It uses the saved state of the other rows. | NS-view | ST-03 | `KL:228-257`, `KS:777-786` (`R:57-66`, `:147-151`; `WE:55-87`) | W |
| SP-KB-67 | How a conflict is computed | — | The row has a conflict with each other row for which all of these are true. (1) The two key texts are the same chord on this system (`areHotkeysEqual` of the library: `Mod+K` is `Meta+K` on macOS and `Control+K` on other systems). (2) No one of the two `when` texts is `false`. (3) One `when` is empty or `true`, or the two `when` texts are equal. Two different conditions that are not empty give no conflict, also when both can be true. A key draft that is not a known chord gives no conflict. A row of the same command counts. | NS-view | ST-03, SP-D3 | `KL:228-257` (`RS:204-226`) | W |
| SP-KB-68 | Tooltip of the warning, above the icon, at most 18 rem wide | One command: "Conflicts with {label}." Two or three: "Conflicts with {label}, {label}." More than three: "Conflicts with {label}, {label}, {label}, and more." Then, each time: " The most recent matching binding wins when both conditions can apply." | The labels are in alphabetical order, and each label shows one time. | NS-view | ST-03 | `KS:277-292` (`R:48-66`) | W |
| SP-KB-69 | A conflict does not stop a save | — | "Save" stays enabled. The page has no action that resolves a conflict: the person changes or unassigns one of the two rows. | NS-view | ST-03 | `KS:899` (`R:197`) | W |
| SP-KB-70 | Conflicts of the defaults on macOS | "Conflicts with Terminal: Next." and three more | On macOS four default rows show the warning at rest: "Thread: Next" (`Mod+}`, Always) with "Terminal: Next" (`Meta+}`), and "Thread: Previous" (`Mod+{`, Always) with "Terminal: Previous" (`Meta+{`). On other systems no default row has a warning. This was computed with the library for the platform `mac`; no person saw it in the window. See "Still open". | NS-list | ST-03 | Cogwork (`D:191-194`) | W |

The Project action rows (SP-KB-71 to SP-KB-74) are in `settings-pages-catalog-keybindings-new-row.md`.

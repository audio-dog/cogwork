# Settings pages catalog: Keybindings, differences and decisions

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The words and the short names are in `settings-pages-catalog-keybindings.md`.

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-KB-300 | The header has "Applying settings for" and the Project picker, with no part for environments. t3code has the same sentence with an environment part. The choice changes nothing on the page. | SP-D2. Cogwork has no environments. |
| SP-KB-301 | Settings takes the full window. The page starts with its title as a heading; it has no header bar. | SP-D8. |
| SP-KB-302 | The file holds only the rules of the person. t3code writes each default into the file at startup. | SET-12, ADR 0062. |
| SP-KB-303 | A change to a default row writes a remove rule and a new rule. t3code replaces the rule in place, because its file holds the defaults. | SET-12. |
| SP-KB-304 | "Reset to default" removes each rule of the person for the command. t3code writes the default key in place of the row. | SET-12: the default is in the code, not in the file. |
| SP-KB-305 | "Remove" on the replacement of a default brings back an "Unassigned" row. In t3code the default is gone until a person changes the file by hand. | The remove rule stays in the file. The row gives a way back ("Reset to default"). |
| SP-KB-306 | A saved rule that is equal to a default is not written, and it deletes the remove rule of that default. | SET-12: the file must not hold a default. |
| SP-KB-307 | The key text is the form of the library (`Mod+Shift+K`, `Mod+Enter`, `Alt+ArrowUp`, `Mod+{`). t3code has `mod+shift+k`, `mod+enter`, `alt+arrowup`, `mod+shift+[`. A `keybindings.json` of t3code does not work unchanged. | SP-D3. The recorder writes this text, and Cogwork then needs no table of key names. |
| SP-KB-308 | The recorder is the recorder of the library. Bare Backspace and bare Delete end a recording and record nothing. t3code records them as the keys `backspace` and `delete`. | SP-D3. The library keeps the two keys for "clear". |
| SP-KB-309 | In the state "Draft" a key press starts a new recording, and a key with no modifier needs a second press. In t3code the field records each press while it has focus. | SP-D3: the result of the library recorder with the field of the page. |
| SP-KB-310 | The key caps come from the library: "↵", "↑", "⇥", "⌫", "␣" on each system; "Win" and "Super" for `Meta`. t3code shows "Up", "Space" and "Meta". | SP-D3. |
| SP-KB-311 | Four defaults have a different text for the same key: `Mod+{` and `Mod+}` for "Thread: Previous" and "Thread: Next" (t3code `mod+shift+[`, `mod+shift+]`); `Meta+{` and `Meta+}` for the macOS rules of "Terminal: Previous" and "Terminal: Next" (t3code `cmd+shift+[`, `cmd+shift+]`). | SP-D3: a default must have the form that the recorder gives (SP-KB-234). |
| SP-KB-312 | The file name is `keybindings.jsonc`, in the button label, the tooltip and the status line. t3code has "Open keybindings.json". | The maintainer decided `.jsonc` on 2026-12-17 (#1738). ADR 0062 still says `keybindings.json`. |
| SP-KB-313 | The unknown-condition tooltip says "Cogwork". t3code says "T3 Code". | The product name. |
| SP-KB-314 | The condition select does not have `isWeb` and `previewOpen`. | `isWeb`: one desktop app, no web client. `previewOpen`: the built-in browser is later (BR-01). `previewFocus` stays, because the default of "Chat: Find" uses it. |
| SP-KB-315 | A `when` text with three parts shows as `a && b && c`. t3code shows `(a && b) && c`. | The same meaning, and the file is easier to read. |
| SP-KB-316 | The Project action commands are always in the "Command" menu. t3code lists a `script.*` command only while it has a binding. | After "Remove", the page would have no way to bind the action again. |
| SP-KB-317 | No header warning about a browser, and no note about an environment or a connection. No list that takes no input. | The web client, remote use and many users are out. |
| SP-KB-318 | Each control is a component of `@cogwork/ui`, used as the shadcn docs say: `InputGroup` (search, expression field), `Select` with `SelectGroup`, `DropdownMenu` with `DropdownMenuGroup`, `Combobox`, `Popover`, `Toggle`, `Kbd` with `KbdGroup`, `Badge`, `Tooltip`, `Empty`, `Skeleton`, `Button`, `Input`. | SP-D5. |
| SP-KB-319 | The page has 80 fixed App commands. t3code has 92. | 9 are Defer and 3 are Reject: see "Left out". |
| SP-KB-320 | The fold "Prototype: the file" and the status line "Opened keybindings.jsonc" exist only in the prototype. | They show a person what an action writes. They are not part of the product. |

The badges "Custom" and "Project" stay. SP-D1 removed the mark for the source of a setting value; these badges are the row design of t3code for a keybinding, and the prototype kept them after the two reviews.

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| `composer.dictation` "Composer: Start or Finish Dictation" | Defer | CO-17 |
| `composer.stash` "Composer: Stash" | Defer | CO-16 |
| `preview.toggle`, `preview.refresh`, `preview.focusUrl`, `preview.zoomIn`, `preview.zoomOut`, `preview.resetZoom`, `preview.find` | Defer | BR-01 (the built-in browser) |
| Context key `previewOpen` | Defer | BR-01 |
| `composer.host` "Composer: Host" | Reject | RM-04, out |
| `composer.cycleHost` "Composer: Cycle Host" | Reject | RM-04, out |
| `pullRequest.copyNumber` "Pull Request: Copy Number" | Reject | SH-10 (an inference); pull request review in the app is out |
| Header warning "The browser may claim some shortcuts first. The desktop app receives them all." | Reject | The web client is out |
| Notes "Connect an environment to change keybindings." and "This connection can view keybindings but cannot change them.", and the list that takes no input | Reject | Remote use and many users are out |
| The environment part of "Applying settings for" | Reject | SP-D2: no environments |
| Context key `isWeb` | Reject | The web client is out |
| The startup step that writes each new default into the file, and its log warning for a default that a rule of the person already uses | Reject | SET-12: the file holds no default |
| A "reset all" action | Not in t3code. Not added | The ticket does not ask for it |
| An action that resolves a conflict | Not in t3code. Not added | The ticket does not ask for it |

The list of the twelve command ids with their t3code defaults is in `settings-pages-catalog-keybindings-commands.md`.

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q4 | Does a machine-only page hide the Project selector? | For Keybindings: no. The page shows "Applying settings for" and the Project picker, and the choice changes nothing. SP-D2. |
| SP-Q500 | What is the form of the rule that removes a default? | The key and the command of the default, with `when: "false"`. |
| SP-Q501 | How many rules does a new key on a default row write? | Two: the remove rule for the old key, then the rule for the new key. The other defaults of the command stay. |
| SP-Q502 | When does a remove rule show as an "Unassigned" row? | Always, but not when the next rule in the file is a binding for the same command. That pair is one changed default. |
| SP-Q503 | Does "Reset to default" remove each rule of the command, or only the rule of the row? | Each rule of the command. A second key that the person added to the command goes too. |
| SP-Q504 | What are the title of the group "Project scripts", the label "Run Script: {name}" and the badge "Project"? | The three t3code texts stay. |
| SP-Q505 | What is the title of the group "Preview & diff", which holds only "Diff: Toggle"? | "Preview & diff" stays. |
| SP-Q506 | What are the labels "Model Picker: Next Provider" and "Model Picker: Previous Provider"? | The t3code labels stay. |
| SP-Q507 | What are the labels "Focus Next Workspace Area", "Focus Previous Workspace Area" and "Composer: Workspace"? | The t3code labels stay. |
| SP-Q508 | What is the label of `thread.copyReference`? | "Pull Request: Copy Link or Thread" stays. |
| SP-Q509 | Does a desktop app need the second default of "Focus Next Workspace Area" (`Mod+F6`) and of "Focus Previous Workspace Area" (`Mod+Shift+F6`)? | The two defaults stay. |
| SP-Q510 | Does the "Command" menu list a Project action that has no binding? | Yes, at all times. Which Projects give the list is in "Still open". |
| SP-Q512 | Is the file name `keybindings.jsonc` or `keybindings.json`? | `keybindings.jsonc`. Settled: the maintainer decided it on 2026-12-17 (#1738). |
| SP-D15 | Which words does the header use? | Set A: "Applying settings for" and "All projects". The page has no reset tooltip and no read-only tooltip of the frame. |
| SP-D16 | How does the page show a problem of `keybindings.jsonc`? | As the frame does: a banner at the top of the page and warning text at the row. The prototype has no fixture for this file: see SP-KB-332. |
| SP-D4 | Where is "Open keybindings.jsonc"? | In the toolbar of this page, as in t3code. SP-D4 moved only the button of `settings.jsonc` out of the header. |

Questions of the assessment that the prototype answers:

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| Assessment 1 | Does the file hold the library text or the t3code text? | The library text (`Mod+Shift+K`). SP-D3. |
| Assessment 5 | Must a person be able to bind bare Backspace? | No. Bare Backspace and bare Delete cannot be recorded (SP-KB-48). |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

The prototype shows no answer to these questions.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-Q511 | Which editor opens `keybindings.jsonc`? t3code uses the preferred editor of the person. What does the button do when the file does not exist? | The button shows a status line only. |
| SP-KB-Q1 | Which Project actions does the page list? A keybinding is for the machine, and the Project picker changes nothing (SP-D2). The Project actions are a setting, a list, with a value for the machine and a value for one Project, and the list of a Project replaces the list of the machine (ADR 0069). Two Projects can each have an action "test": is `script.test.run` one command for the two? | Two fixed commands for each Project choice. |
| SP-KB-Q2 | On macOS four default rows show a conflict warning at rest (SP-KB-70). Does the build change the defaults or the conflict rule, or does the warning stay? t3code has the same two defaults for each of the two keys. | The warning shows. |
| SP-KB-Q3 | Does Cogwork want a sequence of two chords, and how does the file write one? (Assessment 2) | One chord only. |
| SP-KB-Q4 | At dispatch, does Cogwork keep `ignoreInputs: 'auto'` of the library, or set `false` and let `when` (`editableFocus`, `terminalFocus`) decide alone? (Assessment 3) | No dispatch. |
| SP-KB-Q5 | Which key does a desktop menu item show when a command has two rules with different conditions? (Assessment 4) | No menu work. |
| SP-KB-Q6 | Do the context keys go into a store that sets `enabled` for each chord, or does Cogwork use the scopes of the library for the large areas and `when` for the rest? (Assessment 6) | No dispatch. |
| SP-KB-Q7 | pnpm reports "Agent skills awaiting approval" for the two packages of the library. Does the maintainer approve them in `pnpm-workspace.yaml`? (Assessment 7) | Not changed. |
| SP-KB-Q8 | Does a row with a draft get a "Cancel" control, and does the app warn before a draft is lost? (SP-KB-212, SP-KB-213) | No control and no warning. |
| SP-KB-Q9 | What are the limits of a key text, a `when` text and the number of rules? (SP-KB-210) | No limit. |

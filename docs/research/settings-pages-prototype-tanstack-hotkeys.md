# TanStack Hotkeys for the Keybindings of Cogwork: an assessment

Ticket #1739. The maintainer decided: Cogwork uses TanStack Hotkeys for keybindings and hotkeys. This file tells what the library gives, how it fits ADR 0062, and what Cogwork must still own.

Each claim has one label:

- **[ran]** — a call that the proof test ran. See "The proof".
- **[source]** — read in the installed package: `dist/*.js` and `dist/*.d.ts` with their JSDoc.
- **[docs]** — read in the guides that ship in the package as agent skills (`skills/**`). These files name the pages of the docs site as their sources. The web site itself was not read.
- **[inference]** — a conclusion of the author. No call proved it.

## Versions

- Installed in `apps/desktop`: `@tanstack/hotkeys` 1.0.0 and `@tanstack/react-hotkeys` 1.0.0, both published on 2026-12-16. [ran]
- The newest version is 1.0.1, published on 2026-12-17 at 20:03 UTC. The release-age gate of pnpm refused it on 2026-12-18: an install of 1.0.1 wrote a `minimumReleaseAgeExclude` block into `pnpm-workspace.yaml`. That block was reverted. [ran]
- 1.0.1 changes only the store of the app hotkey list. The Keybindings page does not use that store. [docs: release notes on GitHub]
- `@tanstack/react-hotkeys` has one dependency, `@tanstack/hotkeys`. The core has no dependency: it inlines `@tanstack/store`. [source]
- `pnpm dlx @tanstack/intent@latest list` shows three skills: `@tanstack/hotkeys#hotkeys-core`, `@tanstack/hotkeys#app-hotkeys` and `@tanstack/react-hotkeys#react-hotkeys`. [ran]

## What the library gives

Text of a key:

- `validateHotkey(text)` — gives `errors` and `warnings` for text from a file. Each has a `reason` code. [ran]
- `normalizeHotkey(text, platform)` — gives the canonical text of a chord, such as `Mod+Shift+K`. [ran]
- `parseHotkey(text, platform)` — gives the key and the four modifier flags, with `Mod` resolved. [source]
- `areHotkeysEqual(a, b, platform)` — compares two chords or two sequences on one platform. [ran]
- `detectPlatform()` — gives `mac`, `windows` or `linux`. [source]

Display:

- `formatForDisplay(hotkey, { platform, parts })` — gives the label, or one text for each key cap. macOS gets symbols (`⇧ ⌘ K`). Other systems get words (`Ctrl+Shift+K`). [ran]
- `useFormatForDisplay()` — the same function with the platform and the keyboard layout of the person. [source]
- `formatForAria(hotkey)` and `useFormatForAria()` — the value for `aria-keyshortcuts`. [source]

Recording:

- `HotkeyRecorder` and `useHotkeyRecorder(options)` — records one chord, or a sequence with `maxSteps`. The callbacks are `onRecord`, `onCancel`, `onClear`, `onReject` and `validate`. [ran]
- The recorder stops the dispatch of all registered hotkeys during a recording. [source]

Matching and dispatch:

- `matchesKeyboardEvent(event, chord, platform)` — tests one key event in an existing handler. [ran]
- `getHotkeyManager().register(hotkey, callback, options)` — one listener for all hotkeys. The options include `enabled`, `scope`, `target`, `ignoreInputs`, `preventDefault` and `meta`. [ran]
- `useHotkey` and `useHotkeys` — the React form of `register`. No effect in the caller. [docs]
- `createSequenceMatcher(steps, { timeout })` — matches a sequence, such as `['Mod+K', 'Mod+S']`. The default time between two steps is 1000 ms. [ran]
- `HotkeysProvider` with `scope` and `exclusive` — turns a group of hotkeys on and off, for example for a dialog. [docs]
- A global `Escape` gives way to an open dialog, popover or menu. [docs]
- The matcher uses `event.key` first. It uses `event.code` when the layout cannot name the key: letters of a script that is not Latin, dead keys, and what macOS Option types. [source]

The list of app hotkeys:

- `defineAppHotkeys({ id: { hotkey, meta, scope } })` — one list of ids with defaults, without callbacks. [source]
- `CustomHotkeys` — the changes of the person: one `Hotkey` or `null` for each id. [source]
- `useAppHotkeyList()`, `useCustomHotkeys()` — rows for a settings page, `setCustomHotkey`, `resetCustomHotkey`, `findConflicts`. `setCustomHotkey` changes nothing when a conflict exists. [source]
- `findAppHotkeyConflicts(list)` — finds each pair that collides, for all platforms, without a DOM. [source]
- `findHotkeyConflicts(chord)` — finds a collision with the hotkeys that are registered at that moment. [source]

Other: `useHotkeyHint` (a label that shows while a modifier is held), `useHeldKeys`, `useKeyLockState`, `useSuspendCharacterKeys` (the switch for one-character shortcuts that WCAG 2.1.4 requires). [docs]

## The fit with ADR 0062

| ADR 0062                                                  | The library                                                   | Result                                        |
| --------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------- |
| One list of App command ids in `packages/contracts`       | `defineAppHotkeys` is a list of ids with one default each     | Keep the list of Cogwork. See below.          |
| `keybindings.jsonc` holds only the rules of the person    | `CustomHotkeys` also holds only the changes                   | The idea is the same. The shape is different. |
| A rule is `{ key, command, when }`                        | A hotkey has `enabled` and `scope`. It has no condition text. | Cogwork owns `when`.                          |
| Many rules for one command, and many commands for one key | One hotkey for each id                                        | Does not fit.                                 |
| A later rule has priority                                 | No order. Two equal hotkeys in one scope are a conflict.      | Cogwork owns the order.                       |
| A rule can remove a default                               | `null` for an id removes all its keys                         | Cogwork owns the removal of one rule.         |

The list of app hotkeys does not fit. [source, inference] The reasons:

- `CustomHotkeys` is a record with one entry for each id. The defaults of the prototype have two rules for `chat.new` and three for `composer.sendBackground` and its neighbours. A custom hotkey replaces all defaults of its id. [docs]
- The list refuses a key that another id in the same scope has. ADR 0062 permits that: `Mod+D` is `diff.toggle` when `!terminalFocus` and `terminal.split` when `terminalFocus`.
- A scope is one name that is on or off. A `when` condition is an expression with `!`, `&&`, `||` and parentheses.

Thus Cogwork uses the lower layer of the library: text, display, recording and matching. It does not use `defineAppHotkeys`, `CustomHotkeys` or `useCustomHotkeys`. [inference]

## What Cogwork must still own

1. **The list of App commands.** Ids, labels and groups, in `packages/contracts`. [inference]
2. **The file and the merge.** Read `keybindings.jsonc`, put the defaults first and the rules of the person after them, and apply the removals. The prototype does this in `settings-prototype-page-keybindings-rows.ts`. [inference]
3. **The `when` grammar and its evaluation.** The parser, the table of context keys, and the rule "a context key that is not known is false". The library has nothing for this. [source]
4. **The choice of the rule for a key press.** Register each different chord one time. The callback takes the last rule whose `when` is true. The proof test runs this shape. [ran]
5. **The `enabled` flag of each chord.** The library prevents the default action of the browser before it calls the callback. A disabled hotkey leaves the key alone. [docs] Thus Cogwork must set `enabled` to "one rule of this chord has a true condition" each time a context key changes. Without this step, `Mod+W` with no true rule is lost. [inference]
6. **The conflict check.** A conflict in Cogwork depends on `when`. Cogwork keeps its check and calls `areHotkeysEqual` for the chord part. The prototype does this. [ran]
7. **The accelerators of the Electron menu.** The menu is in the main process, and the library runs in a window. The library has no function that writes an Electron accelerator. Its table of modifier names includes `CommandOrControl`, so it reads that word. [source] Cogwork needs a small function from a parsed chord to an accelerator, and a rule for which key a menu item shows when a command has many rules. [inference]

Sequences are not in this list. The library has them: a sequence is an array of chords in `register`, in `formatForDisplay` and in the recorder (`maxSteps`). [ran] Cogwork decides only how the file writes one. See "Open questions".

## The key text: t3code against the library

| Part                       | t3code                                       | The library                                                                     | Proof    |
| -------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------- | -------- |
| Modifiers                  | `mod`, `ctrl`, `cmd`, `meta`, `alt`, `shift` | Reads those words in any case. Writes `Mod`, `Control`, `Meta`, `Alt`, `Shift`. | [ran]    |
| The order                  | `mod`, `meta`, `ctrl`, `alt`, `shift`        | `Mod`, `Alt`, `Shift`, or `Control`, `Alt`, `Shift`, `Meta`                     | [source] |
| A letter                   | `k`                                          | Reads `k`. Writes `K`.                                                          | [ran]    |
| A named key                | `enter`, `arrowup`, `f6`, `space`, `esc`     | `Enter`, `ArrowUp`, `F6`, `Space`, `Escape`. The names are case-sensitive.      | [ran]    |
| Shift with a symbol        | `mod+shift+[`                                | The recorder writes `Mod+{`.                                                    | [ran]    |
| A position on the keyboard | none                                         | `Mod+[KeyS]`                                                                    | [source] |
| A sequence                 | none                                         | An array: `["Mod+K", "Mod+S"]`                                                  | [ran]    |

Three facts make a problem for a file in the t3code form:

- `mod+enter` is "valid" with the warning `unknown-key`. `normalizeHotkey` gives `Mod+enter`. That chord never matches the Enter key. [ran] A rule in the t3code spelling of a named key thus fails with no error, unless Cogwork shows the warning.
- `Mod+Shift+[` and `Mod+{` both match Command+Shift+[ on a US keyboard, but `areHotkeysEqual` says that they are different. [ran] A conflict check on the text misses this pair. The TypeScript types refuse `Mod+Shift+[`. [docs]
- The canonical text depends on the platform. `ctrl+k` is `Mod+K` on Windows and `Control+K` on macOS. [ran] This is correct for a file that is "for the machine only" (ADR 0062). A file that moves between two systems needs the platform with each rule. [source]

**What the file should hold: the text that the library writes.** `{ "key": "Mod+Shift+K", "command": "sidebar.toggle", "when": "!terminalFocus" }`. [inference] The reasons:

- The recorder writes this text, and its documentation says: save the recorded hotkey unchanged. [source]
- Cogwork then has no table of key names and no code that converts in two directions. The prototype lost about 160 lines that did this.
- A person can still type `mod+shift+k`: Cogwork reads the file through `validateHotkey` and `normalizeHotkey`. A rule with an error or a warning becomes a problem of the Settings file (ADR 0062, "A value or a file that is not valid").

The cost: a `keybindings.json` of t3code does not work unchanged, because of the named keys. The defaults of the prototype were converted by hand (`mod+shift+enter` to `Mod+Shift+Enter`, `mod+shift+[` to `Mod+{`, `cmd+shift+[` to `Meta+{`).

## What the Keybindings page uses now

- `validateHotkey` and `normalizeHotkey` for each key text. The file `settings-prototype-page-keybindings-keys.ts` is deleted.
- `useHotkeyRecorder` for the key field of a row and of "Add keybinding", with `ignoreInputs: false` (the field is an input), `recordTab: true` and `cancelOnBlur: false`.
- `useFormatForDisplay` for the key caps and the labels, and `formatForDisplay` for the search.
- `areHotkeysEqual` in the conflict check. The `when` part of the check stays in Cogwork.
- `matchesKeyboardEvent(event, "Escape")` in place of the hand-made test for a bare Escape.

Behaviour that changed:

- The key text is in the library form in the rows, in a draft and in the fold "Prototype: the file".
- Bare Backspace and bare Delete cannot be recorded. The recorder uses them to clear. [ran] t3code records them as `backspace` and `delete`.
- After a draft exists, a key press in the field starts a new recording. A chord with a modifier still needs one press, because the press of the modifier starts the recording. A key with no modifier needs a second press. [inference: not run in the app]
- Enter and the arrow keys show as `↵` and `↑`. On macOS the key caps have spaces between them. [ran]

## The proof

File: `apps/desktop/src/renderer/src/components/settings-prototype-page-keybindings-hotkeys.test.tsx`.

Command, from `apps/desktop`: `node_modules/.bin/vitest run src/renderer/src/components/settings-prototype-page-keybindings-hotkeys.test.tsx`.

Result on 2026-12-18: 11 tests passed, in happy-dom. The tests:

1. The t3code spelling of modifiers and letters normalizes, for macOS and for Windows.
2. A lowercase named key gives the warning `unknown-key`, and the chord does not match the key.
3. Text that is not a chord gives the error codes `empty`, `empty-part`, `unknown-modifier` and `modifier-only`. Two chords in one string are not valid.
4. `formatForDisplay` gives the key caps for each platform, and the label of a sequence.
5. `areHotkeysEqual` compares `Mod` with `Control` and `Meta` for each platform.
6. `HotkeyRecorder` writes the canonical text. A press of only a modifier records nothing. Command+Shift+1 records `Mod+Shift+1`.
7. Bare Escape cancels. Escape with a modifier is recorded. Bare Backspace calls `onClear`.
8. Shift with a symbol records the symbol, and the two spellings are not equal.
9. The key field of the page in React: focus starts a recording, a chord ends it, and Escape cancels in the recording state and in the draft state.
10. `createSequenceMatcher` matches two chords.
11. One `register` call for a chord, and Cogwork takes the last rule with a true condition. The event has `defaultPrevented`.

Also run: the running app loaded the changed modules through the DevTools port, with no page change. `buildKeybindingRows` gave 85 rows, and `cmd+d` gave a conflict with "Diff: Toggle" and "Terminal: Split". `pnpm run typecheck` in `apps/desktop` passed.

Not run: a person did not record a key in the real window. The window of the maintainer was on another page, and the test agent did not move it.

## Risks

- **The age of 1.0.** Version 0.43.0 is from 2026-12-05 and 1.0.0 is from 2026-12-16: 11 releases in 13 days. [ran] An API can still change. Pin the exact version, as `package.json` does now.
- **Shift with a symbol.** See above. A default that Cogwork writes as `Mod+Shift+[` never equals what a person records. Write each default in the form that the recorder gives. [ran]
- **Input fields.** The default `ignoreInputs: 'auto'` keeps typing keys in a text field, and lets `Mod` chords, Escape and function keys through. [docs] This rule overlaps the context keys `editableFocus` and `terminalFocus`. Two rules for one fact can disagree. [inference]
- **A swallowed key.** See item 5 of "What Cogwork must still own".
- **One recording at a time.** The start of a recording cancels each other recorder. [source] The page is correct now, because a blur stops the recorder of the field.
- **Tests in happy-dom.** happy-dom on macOS reports Windows. [docs] There, Alt+Shift+K was recorded as `Mod+Alt+Shift+K`, because the library reads the event as AltGr. [ran] Pin `platform` in each test.
- **The types.** A chord is a union with thousands of members. [source] Text from a file is a `string`. `normalizeHotkey` is the one call that takes a `string` and gives a typed chord.
- **The physical key.** On macOS with Option, and for some layouts, the recorder writes a position, such as `Alt+[Slash]`. [source] The file then holds text that a person does not expect.

## Open questions

1. Does the file hold the library text (`Mod+Shift+K`), as this assessment recommends, or the t3code text with a table of key names in Cogwork?
2. How does the file write a sequence? A chord has no space, so `"Mod+K Mod+S"` can be split on spaces. The other option is an array in `key`. ADR 0062 has `key` as one string. Does Cogwork want sequences at all? t3code has none.
3. Does Cogwork keep `ignoreInputs: 'auto'`, or does it set `false` and let `when` decide alone?
4. Which rule does a menu item show when a command has two rules with different conditions?
5. Is bare Backspace a key that a person must be able to bind? With the recorder of the library it is not.
6. Do the context keys go into a store that sets `enabled` for each chord, or does Cogwork use the scopes of the library for the large areas (terminal, composer) and `when` for the rest?
7. pnpm reports "Agent skills awaiting approval" for the two packages. The `permissions` block in `pnpm-workspace.yaml` was not changed. Does the maintainer approve them there?

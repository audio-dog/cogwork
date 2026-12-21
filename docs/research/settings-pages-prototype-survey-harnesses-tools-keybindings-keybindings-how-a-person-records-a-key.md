### How a person records a key

[S] `KS:762-849`, `:868-946`, `KL:628-684`.

States of the key control:

| State                       | What shows                                                                                                                 | How it starts                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Rest                        | The key caps as a button, or the word "Unassigned"                                                                         | No draft, not recording                        |
| Recording                   | An empty mono text field, 11 rem wide, with the placeholder "Press shortcut". The aria-label is "Keybinding for {command}" | A click on the key caps, or focus on the field |
| Draft                       | The same field with the stored form of the new key, such as `mod+shift+k`. A "Save" button shows left of the field         | A key press during Recording                   |
| Saving                      | The button shows "Saving" and is disabled. The row menu is disabled                                                        | A click on "Save"                              |
| Field with no key, no focus | The field with the placeholder "Unassigned"                                                                                | A draft that is empty text                     |

Rules:

- A click on the key caps starts Recording. The field gets focus. [S] `KS:909`, `:931`.
- Each key press in the field is stopped from its usual effect. [S] `KS:809`.
- A press of only a modifier (Meta, Control, Shift, Alt, Option) records nothing. Recording continues. [S] `KL:630-639`, `KS:831`.
- The keys that the field accepts: one character, `space`, `esc` (with a modifier), the four arrow keys, `f1` to `f99`, `enter`, `tab`, `backspace`, `delete`, `home`, `end`, `pageup`, `pagedown`. Each other key records nothing. [S] `KL:628-656`.
- The first accepted key with its modifiers becomes the draft, and Recording ends. One chord only: no sequence of two chords. [S] `KS:828-832`.
- The stored form: on macOS, Command is `mod` and Control is `ctrl`. On other systems, Control is `mod` and the Meta key is `meta`. Then `alt`, `shift`, then the key. [S] `KL:672-683`.
- **Escape** with no modifier cancels: the key draft goes back to the key of the row, Recording ends, and focus goes back to the key caps. The page does not close. [S] `KS:810-827`. Escape with a modifier is recorded as a key. [S] `KS:755-760`.
- **Backspace** has no special function. It is recorded as the key `backspace`. No key clears the field. [S] `KL:648-650`.
- **Enter** does not save. It is recorded as the key `enter`. [S] `KL:648`.
- **Tab** during Recording is recorded as the key `tab`. Tab in the Draft state moves focus. [S] `KS:808`.
- When the field loses focus with no new key, the row goes back to Rest. [S] `KS:939`, `:892`.
- A paste of text into the field changes the draft (the field has a change handler). [S] `KS:940`.
- The "Save" button is disabled during a save, when the key draft is empty, and when the `when` draft does not parse. [S] `KS:899`.
- A draft has no "Cancel" button. Escape in the field resets only the key. [S] `KS:896-944`.
- When a person records a key on an unassigned row, the `when` draft goes back to the default condition. [S] `KS:788-796`.
- A save replaces the binding of the row: it sends the command, the new key, the new `when`, and the old binding as `replace`. [S] `KS:798-805`.
- The key that a person records uses the character of the keyboard layout. A letter of a script that is not Latin gives the key of its physical position. [S] `KL:608-626`.
- Limits: a key has 1 to 64 characters, a `when` has 1 to 256 characters, and the file has 256 rules or fewer. [S] `con/kb:4-8`, `:139-158`.

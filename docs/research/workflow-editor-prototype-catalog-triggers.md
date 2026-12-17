# The Triggers: the section "When"

Part of the [catalog of the Workflow editor prototype](./workflow-editor-prototype-catalog.md). Read "How to read a row" there first.

The section is above the composer, in the editor view. It has no form: each Trigger is a sentence, and a person changes a part of the sentence.

## 4. A Trigger row

| ID    | Item                                                                                                                                                                                                                      | Sys | Serves       | Source                                        | State |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------ | --------------------------------------------- | ----- |
| WE-30 | The label "When", then one row for each Trigger: the icon of its group, and its sentence. Examples: "An issue has the label ready-for-agent", "Each weekday at 09:00", "A Run of Review ended".                           | A   | WM-30, WM-32 | `variant-a-triggers.tsx`, `document-check.ts` | W     |
| WE-31 | A part of the sentence that is a value has a dotted line below it. A click opens a small menu or popover for that one value: the label, the interval, the time, the weekdays, the bot, the Workflow of a chain.           | A   | WM-32        | `variant-a-trigger-parts.tsx`                 | W     |
| WE-32 | The filters follow the sentence in quiet text: "not blocked, has no open pull request", or "no filter". A click opens them as switches. Only an entry that accepts filters shows them.                                    | A   | WM-32        | `variant-a-trigger-extras.tsx`                | W     |
| WE-33 | A GitHub Trigger has "who can start a Run" at the end of its row. The default is an icon only; a different value shows its words. The popover: "A person with write access", "Each person", and a field for named people. | A   | WM-30, SP-08 | `variant-a-trigger-extras.tsx`                | W     |
| WE-34 | A row has a remove control on hover: "Remove this Trigger".                                                                                                                                                               | A   | WM-30        | `variant-a-triggers.tsx`                      | W     |
| WE-35 | "+ Trigger" opens the Trigger catalog as a menu, in the groups Schedule, Issue, Pull request, Granola and Cogwork. Each entry has the quiet word "Condition" or "Occurrence".                                             | A   | WM-32, NW-32 | `variant-a-triggers.tsx`, `catalog.ts`        | W     |
| WE-36 | For a Workflow that sends a message, "+ Trigger" has only the schedule entries.                                                                                                                                           | C   | WM-04, WM-20 | `variant-a-triggers.tsx`                      | W     |

## 5. The chain Trigger and its match

A chain Trigger is "a Run of a Workflow ended" (WM-33). Its match reads fields of the result of the Workflow that it names (WM-34).

| ID    | Item                                                                                                                                                                                                      | Sys | Serves       | Source                                             | State |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------ | -------------------------------------------------- | ----- |
| WE-37 | The sentence: "A Run of {Workflow} ended", or "… failed". The name is a value: its menu has each Workflow that starts a Run. "ended" is a value: with a result that has a value, or with a failed result. | A   | WM-33        | `variant-a-trigger-parts.tsx`                      | W     |
| WE-38 | The match follows the sentence as chips: "with [verdict is changes-requested]". Each chip has a remove control.                                                                                           | A   | WM-34        | `variant-a-trigger-match.tsx`                      | W     |
| WE-39 | "+ match" opens the list of the fields that a match can read: the top-level fields of the result that hold a text, a number, a yes-or-no value, or one of a list.                                         | A   | WM-34        | `variant-a-trigger-match.tsx`, `document-check.ts` | W     |
| WE-40 | The value of a match. A field with a list of values, and a yes-or-no field, open a menu of their values. A text field and a number field are an input in the chip.                                        | A   | WM-34        | `variant-a-trigger-match.tsx`                      | W     |
| WE-41 | When the Workflow that the Trigger names declares no result, the menu of "+ match" says that in one line.                                                                                                 | A   | WM-34        | `variant-a-trigger-match.tsx`                      | W     |
| WE-42 | A match that a Diagnostic refuses is a red chip with a mark, and the banner of WE-19 points at it. Example: "verdict is rejected", when the result has only "approved" and "changes-requested".           | A   | WM-22, WM-34 | `variant-a-trigger-match.tsx`                      | W     |

## 6. The Trigger catalog of the prototype

The keys are those of the example documents of the Workflow model (`catalog.ts`). The build takes the catalog from the engine.

- **Schedule:** an interval, a time of day with weekdays, one time.
- **Issue** (GitHub and Linear): has a label (condition), a new issue, a new comment from a person.
- **Pull request:** checks failed, conflicts with the base, behind a merged pull request (conditions); a new pull request, a new commit, a new review comment from a person, a new finding from a bot.
- **Granola:** a note is generated, a note is edited.
- **Cogwork:** a Run of a Workflow ended.
- **Filters:** not blocked, the blockers have open pull requests, has no open pull request. The Assignee allowlist of WM-32 is not in the prototype.

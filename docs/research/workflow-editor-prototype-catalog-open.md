# Open questions, gaps, and what did not run

Part of the [catalog of the Workflow editor prototype](./workflow-editor-prototype-catalog.md). Read "How to read a row" there first.

## Open, with no explicit answer of the maintainer

The prototype behaves as the last column says. A build ticket can take that as the default, or ask again.

| ID     | Question                                                                                                | What the prototype does                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| WE-Q1  | A person has a change that is not saved, and asks the chat agent for a change.                          | The agent declines: "This Workflow has a change that is not saved. Save it or discard it, then ask again."                     |
| WE-Q2  | Does the editor view show which chip or which part of the instructions the agent changed?               | No. It shows the notice of WE-18. "See the change" opens the text view, which marks the lines.                                 |
| WE-Q3  | Does a change of the agent wait for "Keep"?                                                             | No. The change is a saved revision. "Keep" removes the notice, and "Undo" makes a new revision with the earlier text.          |
| WE-Q4  | "Undo" of the first text that the agent wrote into a new Workflow.                                      | It deletes the Workflow.                                                                                                       |
| WE-Q5  | The model picker, the Permission chip and the Projects menu of the main view have no "Use the default". | A choice always writes a value. A person removes the key in the text view. "Where it works" and "More" keep "Use the default". |
| WE-Q6  | The text form of a mention. The Workflow model does not decide it.                                      | A code span with the name: `` `linear` ``, `` `tdd` ``, `` `result` ``.                                                        |
| WE-Q7  | The key of the effort in `model-options`.                                                               | `model-options: { effort: high }`.                                                                                             |
| WE-Q8  | Does the message form have the `@` menu and chips?                                                      | No: a message has no `requires`.                                                                                               |
| WE-Q9  | Can a person turn on a Workflow that a Diagnostic stops, or one with no save?                           | A Workflow that is stopped can go on. A Workflow with no save cannot: the switch says "Save the Workflow first."               |
| WE-Q10 | A person deletes the name of an MCP server from the instructions.                                       | The server stays in `requires`, and "Uses" shows it with a remove control.                                                     |
| WE-Q11 | "Who can start a Run" of a GitHub Trigger: words in the sentence, or an icon?                           | An icon at the end of the row, and words when the value is not the default.                                                    |
| WE-Q12 | The chat agent creates a Workflow with a name that exists.                                              | It replaces that Workflow.                                                                                                     |
| WE-Q13 | An import with a name that exists: must "Replace" make a new revision?                                  | "Replace" is shown and disabled. "Import as a copy" works.                                                                     |
| WE-Q14 | An import names a Project that this machine does not have.                                              | A warning with a picker. It does not stop the import.                                                                          |
| WE-Q15 | Can one turn of the conversation make two calls, for example a replace and "turn on"?                   | One call for each turn. The agent says to ask again for the second.                                                            |
| WE-Q16 | The lines of the instructions. The example documents have a new line at 100 columns.                    | The field shows each new line of the document, so some lines stop early.                                                       |
| WE-Q17 | The words for all Projects.                                                                             | "Each Project" on the chip and in the menu of a Workflow. The thread list says "All projects".                                 |
| WE-Q18 | A hover on a chip in the instructions.                                                                  | The tooltip of the browser. t3code has a popover; "Uses" has a hover card (WE-59).                                             |

## Gaps for the build

| ID    | Gap                                                                                                                                                                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| WE-G1 | **The instructions field.** t3code makes its chips with Tiptap (`ComposerPromptEditorTiptap.tsx`: the nodes `composer-skill` and `composer-mention`). The prototype has a small editable element of its own (`variant-a-prompt.ts`), because an install was not possible while the app of the maintainer ran. The build uses Tiptap. |
| WE-G2 | **The text editor.** The prototype is a text field above rows that show the colour (`variant-b-text.tsx`), with no library. The build selects the editor component.                                                                                                                                                                  |
| WE-G3 | **One control, two places.** The model picker and the Projects menu take their values from a context (`layout-prototype-composer-model-context.ts`, `layout-prototype-project-scope-context.ts`). The chat gives the values of the thread, and the editor gives the values of the document. The build keeps this shape.              |
| WE-G4 | **The chat agent is a script.** In the editor it matches words (`variant-c-agent*.ts`); in the chat thread the turns are fixed (`chat-script.ts`). The real agent calls the `workflows` Tool (WM-70).                                                                                                                                |
| WE-G5 | **The main layout (WE-D8) and the Runs in the main view (WE-D5) have no prototype.** The page still has a "Back" button and its own top row.                                                                                                                                                                                         |
| WE-G6 | **Theme tokens.** `text-warning-foreground`, `text-success-foreground` and `text-info-foreground` have no CSS variable on this branch, so warning text uses a mix of colours. The layout prototype has the same gap.                                                                                                                 |
| WE-G7 | **Shown only:** "Run now", "Export", "Connect", "Open as a thread", "Add project" in the Projects menu, the settings button of a Project row, and "Replace" on the import page.                                                                                                                                                      |
| WE-G8 | **A new Trigger "one time"** starts with no date, so the save refuses the text until a person sets one.                                                                                                                                                                                                                              |

## What did not run

- **The dark theme and a narrow window.** The pictures are in the light theme at 1876 by 908. At 1100 by 760 the editor column is about 460 px wide.
- **Undo with Cmd+Z** after a choice in the `@` menu, and input with an IME in the instructions field.
- **The completion of values in the text view** (after `when:`, `harness:`, `permission-mode:`, `workflow:`). The code is there (`variant-b-completion.ts`); no person and no check used it.
- **The import by a file drop and by a paste.** The check used a sample button.
- **A Scenario after variant D.** The Scenario `workflow-editor-prototype.scenario.mjs` passed in the built app for variants A, B and C. Variant D, the chips, the shared controls and the chat thread ran in the app of the maintainer through the debug port, with no error in the window.
- **No rule of the Workflow model ran in the engine.** The Diagnostics, the save with a revision and the `workflows` Tool are functions of the prototype in the renderer.

## Variants A, B and C

They stay on the branch, behind the prototype bar, as the record of what the maintainer compared. Variant D composes their parts: the header, "When" and the composer of A; the text column of B; the conversation of C.

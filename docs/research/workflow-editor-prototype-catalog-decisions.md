# Decisions, and what they replace

Part of the [catalog of the Workflow editor prototype](./workflow-editor-prototype-catalog.md). Read "How to read a row" there first.

## Decisions of the maintainer

| ID    | Sys | Decision                                                                                                                                                                                                              | Reason                                                                                                                                             |
| ----- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| WE-D1 | A   | **The editor is variant D, "Combined".** The main view is the composer of variant A. A switch at the top changes it to the text of the document. The conversation with the chat agent is at the right.                | The maintainer chose it after variants A, B and C: "The actual view should be A, the composer."                                                    |
| WE-D2 | A   | **The text of the document is a view, not a control at the bottom.** The switch "Editor / Text" is at the top, and the text view is the text editor of variant B, which a person can type in.                         | The maintainer liked "Show the text" of variant A and wanted it more prominent: "up at the top to show that as a view as well".                    |
| WE-D3 | S   | **The conversation with the chat agent is always at the right of the editor.** A person changes a Workflow by hand in the editor, or asks the agent in the conversation.                                              | The maintainer: "you can still use the editor of A to edit and tweak as needed, but you can also just chat right here with an agent to set it up." |
| WE-D4 | S   | **A Cogwork Tool, a Skill or an MCP server in the instructions shows as a chip in the text,** as in the composer of t3code.                                                                                           | The maintainer: "when we use a skill, or a tool … the UI should reflect that."                                                                     |
| WE-D5 | A   | **The Workflows page has only the Workflows.** The tabs "Needs you", "All runs" and "Definitions" go. The Runs are in the main view, and a person finds them with filters.                                            | The maintainer: "actual running workflows are going to live in the main view."                                                                     |
| WE-D6 | S   | **One control for one job.** The Workflow composer uses the Projects menu of the main view, and the model and effort picker of the chat composer. It does not have its own controls for them.                         | The maintainer: "Reuse UI elements."                                                                                                               |
| WE-D7 | A   | **Plan mode is in "More", with the name "Wait for approval of a plan".** It is not a chip in the footer.                                                                                                              | The maintainer did not know what the chip "Plan" does. Few Workflows need plan mode (WM-06).                                                       |
| WE-D8 | S   | **The Workflows are a part of the main layout.** They are not a separate page. The structure is that of the main view: items in the left sidebar, a main view, and a right sidebar. The prototype does not show this. | The maintainer: "this feels like being sent to a different page, but in reality it actually has the same structure of the main view."              |

## Earlier decisions that change

| Decision                                                                                                                                                                                                                                                        | Change                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| LP-D1 of the [layout prototype](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715608399): "Chat shell, Workflows page". The Feed is the "All runs" tab, the Attention tab is the "Needs you" tab, and the Workflows are the "Definitions" tab. | WE-D5 and WE-D8 replace it. The Runs are in the main view. The Workflows are in the main layout.            |
| LP-154 to LP-161 of the catalog of the layout prototype: the Workflows page, its tabs, its two lists of Runs, and the pane for the thread of a Run.                                                                                                             | They go. LP-160 ("Definitions") becomes this catalog. Where a Run and its thread show is not decided again. |
| LP-Q2 (CM-A3): the thread of a Run goes into the sidebar when a person sends a message in it or pins it.                                                                                                                                                        | It is open again: WE-D5 puts each Run in the main view.                                                     |

No decision of the Workflow model changes. WM-06 (plan mode) stays; WE-D7 changes only where its control is.

## Rejected

- **Variant A alone:** a composer with no text view at the top and no conversation.
- **The inspector of variant B:** a form column beside the text. The chips of the composer are the form.
- **The reading view of variant C:** the Workflow as a page of sentences, with marks on each change of the agent. The conversation stays; the page does not.
- **"Show the text" at the bottom** of the composer column.
- **A control of its own** for the model, the Permission mode and the Projects in the Workflow composer.
- **A "Plan" chip** in the footer of the composer.
- **A list of Workflows that is 42 % of the window.** With three columns the list is as wide as the names need.
- **Tabs for the Runs** on the Workflows page.

## What the answer is, for each question of the ticket

- **What does the editor look like?** WE-D1 to WE-D3, and the rows WE-1 to WE-98.
- **How does a person add a Tool to the instructions?** The person types `@` and chooses from a menu of the Cogwork Tools, the Skills and the MCP servers, or types the name as a code span. The name shows as a chip (WE-D4, WE-51 to WE-60). A Workflow has no list of Tools (WM-25): only an MCP server goes into `requires`.
- **How does the chat agent create and edit a Workflow?** With the `workflows` Tool, as one document (WM-70). In a chat thread, a create and a replace each show as a card (WE-100 to WE-105). In the editor, the conversation at the right does the same, and a notice lets the person see, keep or undo the change (WE-18, WE-90 to WE-98).
- **How does a form control write the front matter?** It writes one value at its path and keeps the body, the comments and the order of the keys. The functions are in `document.ts`, on the Document API of `yaml`. A script and the text view showed it.
- **The two forms** (WM-04): the form of the Workflow selects the composer (WE-72 to WE-74). No control changes the form.
- **The required MCP servers** (AM-09): the row "Uses" (WE-59, WE-60), and the warning colour of the chip (WE-54).
- **A Diagnostic** (WM-22): a banner for one that stops the Workflow, a mark at the control for advice, and the reason below the save control for a text that the save refuses (WE-14, WE-19, WE-26).
- **The match of a chain Trigger** (WM-34): chips after the sentence of the Trigger, from the result fields of the Workflow that it names (WE-38 to WE-42).
- **The review page of an import** (WM-05): WE-110 to WE-119.

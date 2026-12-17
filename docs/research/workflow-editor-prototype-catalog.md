# Catalog of the Workflow editor prototype

Date: 2026-12-17. For [Prototype: how a person and the chat agent write a Workflow](https://github.com/audio-dog/cogwork/issues/1536),
part of the map [#1510](https://github.com/audio-dog/cogwork/issues/1510).

**Question:** What must the build make, so that the Workflow editor is the same as the prototype
that the maintainer accepted?

**Answer:** the maintainer chose variant D, "Combined", from four. The main view is a composer: the
instructions are a message to an agent, and each setting is a chip. A switch at the top changes the
view to the text of the document. A conversation with the chat agent is at the right, so a person
edits by hand or asks the agent. The Workflows are a part of the main layout of the app, and they
are not a separate page.

The prototype is the primary source: branch `prototype/1536-workflow-editor`, files
`apps/desktop/src/renderer/src/components/workflow-editor-prototype*`, route
`/layout-prototype?surface=workflows`. This branch is not for merge. It starts from the branch of
the [layout prototype](./chat-home-layout-prototype-catalog.md), and it changes some files of that
prototype.

## How to read a row

- **ID:** `WE-n`. A build ticket cites it together with the decision IDs: `Serves: WM-21, WE-13`.
- **Sys:** A is the AFK system, S is shared, C is chat only (the mark that the map asks for).
- **Serves:** the decision that the item shows: `WM` is the
  [Workflow model](https://github.com/audio-dog/cogwork/issues/1528#issuecomment-7746790474), `AM` is
  [what an agent may do](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332),
  `LP` is the layout prototype, and `WE-D` is a decision of this prototype. A dash means a rule of
  presentation.
- **Source:** the prototype file, without the prefix `workflow-editor-prototype-`. A name that
  starts with `t3code:` is the t3code file that the build copies.
- **State:** W works in the prototype. S is shown only: the control is there and has no effect.

## Parts

- [Decisions, and what they replace](./workflow-editor-prototype-catalog-decisions.md)
- [Open questions, gaps, and what did not run](./workflow-editor-prototype-catalog-open.md)
- [The page, the list and the header](./workflow-editor-prototype-catalog-page.md)
- [The Triggers: the section "When"](./workflow-editor-prototype-catalog-triggers.md)
- [The composer: the instructions, the settings, and the two forms](./workflow-editor-prototype-catalog-composer.md)
- [The text view and the conversation](./workflow-editor-prototype-catalog-text-and-agent.md)
- [The chat thread that writes Workflows, and the import](./workflow-editor-prototype-catalog-chat-and-import.md)

## Pictures

The pictures are of the prototype in the desktop app on 2026-12-17, at 1876 by 908.

| Picture                                                                   | What it shows                                                        |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [editor](./workflow-editor-prototype/editor.png)                          | The editor view: the list, the composer with chips, the conversation |
| [mention menu](./workflow-editor-prototype/mention-menu.png)              | The menu of `@` in the instructions                                  |
| [model picker](./workflow-editor-prototype/model-picker.png)              | The model and effort picker of the chat composer, on a Workflow      |
| [Projects menu](./workflow-editor-prototype/projects-menu.png)            | The Projects menu of the thread list, on a Workflow                  |
| [More](./workflow-editor-prototype/more.png)                              | "More", with plan mode and a Diagnostic that stops the Workflow      |
| [agent change](./workflow-editor-prototype/agent-change.png)              | After a request to the chat agent: the notice and the conversation   |
| [text view](./workflow-editor-prototype/text-view.png)                    | The text view, with the mark on the line that the agent changed      |
| [conflict](./workflow-editor-prototype/conflict.png)                      | A save when a newer revision exists                                  |
| [message form](./workflow-editor-prototype/message-form.png)              | A Workflow that sends a message to a chat thread                     |
| [new Workflow](./workflow-editor-prototype/new-workflow.png)              | A new Workflow, before its first save                                |
| [import review](./workflow-editor-prototype/import-review.png)            | The review page of an import                                         |
| [chat thread, turn 1](./workflow-editor-prototype/chat-thread-turn-1.png) | The card of a `workflows` create in a chat thread                    |
| [chat thread, turn 3](./workflow-editor-prototype/chat-thread-turn-3.png) | The card of a `workflows` replace, and the lines for "turn on"       |
| [chat thread, turn 4](./workflow-editor-prototype/chat-thread-turn-4.png) | The thread after the last turn                                       |

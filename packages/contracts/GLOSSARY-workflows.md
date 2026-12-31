# Contracts glossary: Workflows

Part of the [contracts glossary](./GLOSSARY.md).

**Workflow**:
A person's reusable automation: one or more **Triggers**, the **Operations** they start, and the **Transitions** that route each Operation's answers, over a **Workspace selection**. The engine owns the routing; agent judgement is what separates one Operation from the next. Workflows compose through what they create — an issue, a pull request, or a comment one Workflow makes can trip another's Trigger.
Each Workflow has its own on / off, which a person sets and which is not part of its document. The daily budget and concurrency limits stay daemon-wide. The coding pipeline is a **Workflow template** like any other; no engine-authored Workflow remains.
_Avoid_: Playbook, automation (Cursor's word for the same idea), pipeline (except in the name of the coding pipeline), run
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) changes the target. A Workflow is its Triggers, one set of instructions, and the settings of one agent. It has no Operations and no Transitions. A chain of Workflows is the Trigger "a Run of a Workflow ended". A Workflow starts a Run, or it sends a message to a chat thread that exists (ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md)). This entry describes the code on `main` and changes with the build.

**Workflow document**:
The one schema-validated definition of a Workflow: its name, Workspace selection, Triggers, and Operations. Every author writes the same document — the editor, a Workflow template, a future agent — through the same command RPCs; the editor is one client, never the contract. It holds references — catalog keys, Workspace ids, Operation ids — never display copies, and it holds neither the Workflow's id nor its on / off, so a document can travel between people. Node ids are author-chosen and never change; a rename changes only the name.
_Avoid_: Workflow definition, Workflow config, draft (nobody keeps a private copy — see **Working copy**), spec
_Note (2026-12-15)_: ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md) changes the target. The document is one text: Markdown with YAML front matter. The front matter has the settings, and the body has the instructions. The Control store holds the text, and the text is the file of import and export. This entry describes the code on `main` and changes with the build.

**Working copy**:
A Workflow's one shared, editable document. Every author changes it only through **Workflow edits**, which the daemon applies in arrival order, so no write rests on a stale base. It may be incomplete, never malformed.
_Avoid_: Draft, local copy, unsaved changes
_Note (2026-12-15)_: ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md) removes this term, with **Workflow edit** and **Published revision**. A save sends the whole document with the revision that it started from, and it applies to the next Run. Cogwork keeps each revision that a Run used.

**Workflow edit**:
One typed change to a working copy, naming its target by stable id. A whole document enters only through _create_ — a new Workflow, a copy of a template, an agent's first version; every later change, from a person or an agent, is a list of edits applied as one.
_Avoid_: Save, patch, update (the whole-document save it replaced)
_Note (2026-12-15)_: ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md) removes this term. See **Working copy**.

**Published revision**:
The revision of a working copy that a person **published**, and the only one the engine runs. Publishing names the revision the person sees and refuses when a newer edit has arrived, so an edit from anyone changes nothing that runs until a person publishes it. Each admission reads the current published revision and each Run records the one it ran; no older revision is kept.
_Avoid_: Version, release, saved Workflow, _source revision_ (the source value a Trigger fires on)
_Note (2026-12-15)_: ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md) removes this term. See **Working copy**.

**Diagnostic**:
One finding of the Workflow validator, returned as data: a stable code, a location by stable ids, a message, and a class. **Malformed** refuses the whole edit; **incomplete** blocks publish; **advisory** never blocks. Machine state — a Connection or a need that is not ready, a missing Harness — is only ever advisory, and switching a Workflow on has no diagnostic gate. One validator serves every client, and the daemon's answer is final.
_Avoid_: Error, warning, lint, validation failure (an incomplete working copy is not a failure)
_Note (2026-12-15)_: ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md) gives a Diagnostic two classes. One stops the Workflow: its Runs wait, and the Workflow shows the cause. The second is advice. A text that does not decode is refused at the save. This entry describes the code on `main` and changes with the build.

**Workspace selection**:
Which Workspaces a Workflow observes and acts in: every Workspace, or a listed set, which may be empty. A field of the document, not a **Scope** — a Scope is where a setting lives, and this is what the Workflow is about. For a tracker or pull request Trigger it is where the Trigger observes; for a Granola or Slack item, which names no Workspace, it is the candidates the agent chooses from, plus _none recognized_.
_Avoid_: Scope, workspace filter, target
_Note (2026-12-15)_: ADR [0060](../../docs/adr/0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) gives the target term, **Project selection**: each Project, or a listed set. The nearest Project owns a Work item that names a **Repository**. A Run works in a Project, not in one Repository, and it gets a worktree for the Repository that its Work item names. [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides if a Workflow can name Repositories. This entry describes the code on `main` and changes with the build.

**Workflow template**:
A Workflow document that Cogwork ships. Using one is _create_ with its document, and the result is the person's own Workflow: an app update never changes that copy, which changes only through what it names — an Operating-instructions package, a catalog entry's code. The Workflow records no template, so a copy is deleted like any other, and nothing installs or switches on by itself.
_Avoid_: Default Workflow (as a kind), preset, blueprint, built-in Workflow

**Trigger and action catalog**:
The engine-owned list of every Trigger entry and action entry a Workflow document may name, read through a query and never held as a constant in a client. Each entry is keyed by its connected app first (`github.create-issue`, `linear.issue-has-label`) and declares what it requires and its **parameters**; a Trigger entry also declares the item kind it yields, which fixes the Work context, and an action entry its target, the item kinds it acts on, and its **agent inputs**. An action that acts only on the current item of its own app names the app with the kind (`github.issue`). A client that has only the RPC can author every Workflow the editor can.
_Avoid_: Bare _catalog_ (spent — see **Plugin catalog**), Plugin catalog, Model catalog, connector list, `connectorOnly` (retired — an entry _requires_, and the catalog hides nothing)
_Note (2026-12-15)_: The target name is **Trigger catalog**: the action entries went with ADR 0057. ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) adds the entry "a Run of a Workflow ended" and removes `schedule.sweep`. This entry describes the code on `main` and changes with the build.
_Note (2026-12-28)_: The target list is one table in this package, `triggerCatalog` in `src/trigger-catalog.ts`, because the engine, the CLI and the window use it. The Workflow editor still takes it from the engine through the query. Each Trigger source on `main` keeps its own entries until the build changes that source.

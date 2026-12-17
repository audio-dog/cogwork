# The log: the `snapshots()` plugin, and the own cut

A part of [Findings: `session.revert` and the `snapshots()` plugin of `@tanstack/ai-harness`](FINDINGS.md).

## 9. Case 16: the `snapshots()` plugin

- **What it snapshots.** The files of one folder (`root`), as a tree in a shadow Git repository in
  `dataDir` (`git add -A && git write-tree`), one repository for each thread. It never stores
  `.env*` files, and it does not use the `.git` of the project. [S]
  `first-party/coding/snapshots.ts:23-40`, `237-299`, `318-329`.
- **What triggers a step.** Two hooks of the `chat()` middleware. `onIteration` takes the start
  tree. `onToolPhaseComplete` takes the end tree and writes the record
  `{ type: 'tanstack/snapshots:step', from, to, files, toolCallIds }`. [S]
  `first-party/coding/snapshots.ts:931-955`, `956-998`.
- **`chat()` calls `onToolPhaseComplete` only after it ran tools itself.** [S]
  `@tanstack/ai/src/activities/chat/index.ts:3169`, `3429`. An external Harness adapter always ends
  with `finishReason: 'stop'` and gives resolved tool events, "so the TanStack engine never tries to
  execute them". [S] `@tanstack/ai-claude-code/src/stream/translate.ts:130-134`.
- **(a) The scripted external-style adapter.** The "CLI" wrote `note.txt` and emitted resolved
  `TOOL_CALL_*` events. Rows of type `tanstack/snapshots:step`: **0**. The plugin made its shadow
  repository and took the start tree (a `git add -A` of the folder in each turn, with no use). Its
  state was `{ steps: [], undo: { end: <tree>, steps: [] } }`. `session.revert` to the user message
  was accepted, its record had no `files`, and `note.txt` stayed. `/undo` answered "Undid the last
  turn. Files restored: 0." and removed the turn from the transcript. [R] `16-scripted.log`.
- **(b) The real Claude adapter.** The agent ran the `Write` tool and made `note.txt`. Rows of type
  `tanstack/snapshots:step`: **0**. `session.revert` restored no file. [R] `16-claude.log`.
- **(c) The control.** A model-provider style adapter asked for the tool `write_note`, and `chat()`
  ran it. One row:
  `tanstack/snapshots:step {"from":"1766…","to":"5f3c…","files":["note.txt"],"toolCallIds":["call-…"]}`.
  `session.revert` removed `note.txt`, and its record had
  `files: {"now":"5f3c…","files":["note.txt"]}`. `session.unrevert` brought the file back. [R]
  `16-control.log`.
- **What the plugin needs.** `root` (or `workspaceTools()` with `workspace.bind`), `dataDir`, the
  `git` CLI on its backend, and a tool phase of `chat()`. Its default backend is the file system and
  the shell of the host (`hostBackend`). It imports nothing from `@tanstack/ai-sandbox`. [S]
  `first-party/coding/snapshots.ts:23-40`, `546`, `606-614`, `648-649`;
  `first-party/coding/backend.ts:1-8`. ADR 0071 is not in this worktree: it was not read.
- **Does `session.revert` use the snapshots?** Yes, when steps exist (c). For an external Harness
  no step exists, so it restores nothing (a, b). [R]
- **Conclusion: confirmed.** Cogwork cannot use `snapshots()` for the files of an external Harness.
  The Git checkpoint of Cogwork (GC-40) is necessary. The label of the sentence in GC-40
  ("records nothing for an external Harness") changes from [I] to [R]. The reason is the missing
  tool phase, not the sandbox.

## 10. The own cut: a second way to rewind the log

`session.revert` has four limits that come from its design: a redo until the next turn, a target
that always stays, a record and an event in two writes with the record first, and no payload of
Cogwork. So the probe also ran a cut that Cogwork makes itself. [R] `15-own-cut.log`.

- A session plugin of Cogwork keeps its `ctx`. For a rewind it calls
  `ctx.emit(Rewound, { toMessageId, removedMessageIds })`, then
  `ctx.session.replaceTranscript(keptMessages)`. `replaceTranscript` is the public plugin call that
  `/undo` and `/compact` use. [S] `commands.ts:109-125`, `session/requests.ts:1179-1185`,
  `first-party/coding/snapshots.ts:1031`.
- The store gets two rows: the public event
  `CUSTOM harness.plugin.event { plugin: "cogwork/rewind", name: "cogwork/rewind:rewound", value }`,
  then `harness.transcript { keep: 2, add: [] }`. They are two `append` calls, the event first.
- No row is deleted. The transcript has only turn 1 immediately. No revert stands:
  `session.unrevert()` brings nothing back, and a revert to a removed id is refused.
- The fold with one rule for the Cogwork event is equal to the transcript: after the cut, after turn
  4, after a restart, and from cursor 0.
- A cut to no message works: the transcript is empty, and the next turn gives the adapter only the
  new message.
- With the kill in the tick in which the cut resolved, the store has the two rows, and each fold is
  equal to the transcript.
- **Its limits.** `replaceTranscript` has no idle check and does not hold new turns: Cogwork must do
  the two. [S] `session/requests.ts:1179-1185`. A crash between the two writes leaves the event with
  no cut; the event names the target, so Cogwork can make the cut again at the next open. This
  repair did not run. [I]

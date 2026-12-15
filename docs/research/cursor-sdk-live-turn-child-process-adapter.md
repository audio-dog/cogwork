# The patches and the adapter for the child process

Part of [the SDK in a child process that the sandbox starts](./cursor-sdk-live-turn-child-process.md),
which is a part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The case numbers
are those of [what ran](./cursor-sdk-live-turn-child-process-proof.md).

## Which patches the adapter needs

| Patch                                                                     | Does the Cursor adapter need it?                     | Evidence                                                                                                  |
| ------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `@tanstack/ai` (the `LiveTurn` contract)                                  | Yes, for a live turn. No, for a turn with no person. | [R] 13 cases with it. 5 cases with no patch.                                                              |
| `@tanstack/ai-harness` (the session gives steers and waits to an adapter) | Yes, for a live turn through a session.              | [R]                                                                                                       |
| `@tanstack/ai-sandbox` (the `onStdin` option of `spawnNdjson`)            | **No.**                                              | [R] 13 cases on the published package, which has no `onStdin`. The adapter calls `sandbox.process.spawn`. |
| `@tanstack/ai-claude-code`                                                | No.                                                  | It is not a part of this adapter.                                                                         |
| A patch to `@cursor/sdk`                                                  | **No.**                                              | [R] Cases 1 to 11 ran on the published 1.5.5 and 1.6.0, and cases 12 and 13 on 1.5.5.                     |

- **No new patch, and no change to a patch.** The child process adds no need. The contract did not
  change.
- **The claim of the note is confirmed: the `onStdin` option of the `@tanstack/ai-sandbox` patch has
  no user after the three moves.**
  - The Cursor adapter ran on a package that does not have the option [R].
  - The Codex adapter ran on the same published package [R, the Codex note].
  - No source file of Cogwork names `onStdin` or `spawnNdjson` [S, a search of the repository with no
    `node_modules`, no patch file and no document]. The one user of the option is the patched
    `@tanstack/ai-claude-code` adapter, which the Claude Code decision removes [S, that patch names
    it in 2 lines].
- **The patch state of the map does not change:** 194 source lines in two patches, `@tanstack/ai` and
  `@tanstack/ai-harness`.
- For
  [Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696):
  the Cursor adapter adds nothing to the pull request, and Cogwork has no use for the `onStdin` change
  after the three moves. The condition "the child process through `sandbox.process.spawn`" is proven.

## What the adapter of Cogwork needs

This list is for the build. Each item ran in the probe, unless it has a label.

1. **A program that loads the SDK**, started with `sandbox.process.spawn`. The command has the path of
   the program and no secret.
2. **The lines of [what ran](./cursor-sdk-live-turn-child-process-proof.md).** The adapter reads the
   stdout itself. It does not use `spawnNdjson`.
3. **`open` carries the secrets:** the API key, and the token of an MCP server. No log gets them.
4. **A process that lives longer than a turn, or a new process for each turn.** The two ran. One
   process keeps the SDK agent, the wait of a custom tool, and 127 to 188 MB. A new process pays about
   1.5 s for each turn and gives `mcpServers` again.
   [The owner ticket](https://github.com/audio-dog/cogwork/issues/1698) decides.
5. **The stop order:** `cancel`, `close`, the end of stdin, SIGTERM, then SIGKILL.
6. **A turn that ends when the child ends.**
7. **Custom tools in the child** for the question, and for each Cogwork Tool that must work with the
   sandbox of the SDK on.
8. **The Node.js program that starts the child in the built app** [I]. The probe used the Node.js of
   the driver. t3code sets `ELECTRON_RUN_AS_NODE` for its worker, and removes that variable in the
   worker [S]. Not run for Cogwork.

The probe adapter is 640 lines and the program is 247 lines, with their comments. They have no error
map, no model list, no readiness check and no Effect code. The estimate of
[the cost](./cursor-sdk-live-turn-cost.md), 600 to 900 source lines for the adapter, now has the
program as a second part of about 250 lines [I]. Cogwork does not need the 2,187 lines of the three
worker files of t3code: they hold many sessions in one worker, text generation, and commands in the
background (**The ask bounds the design**).

## Not verified

- **The approval wait through a hook, across the boundary.** It is not in the first build. The hook
  process would connect to the adapter, not to the child.
- **A steer that the service does not deliver** (`revert_to_followup`, or `queued`), across the
  boundary. The stand-in SDK ran the delivered steer only.
- **A cancel of a child that does not answer.** The adapter stops the child 5 s after a cancel with no
  end of the run. No run reached that time.
- **Auto-review**, and a Cursor setting that permits an MCP server in a run with a sandbox.
- **A Cogwork Tool that the child calls on the MCP endpoint of the daemon** from a custom tool, with
  no `tool/call` request to the adapter.
- **A scope of the operating system for the child**, as t3code has it.
- **The Node.js program of the built app** that starts the child.
- **Many threads in one child.** Each case had one SDK agent in one child.
- **Windows and Linux.**

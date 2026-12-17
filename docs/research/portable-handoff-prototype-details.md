# Prototype: the portable handoff on each Harness. Details of four cases

A part of [the result note of the prototype](portable-handoff-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## Details

### Case 6: `thread/inject_items` (PH-43)

- The method is in the stable schema that Codex CLI 0.178.0 generates [S], and it ran with
  `capabilities: null` [R].
- The items are items of the Responses API: `{ type: "message", role: "user", content: [{ type:
  "input_text", text }] }` and `role: "assistant"` with `output_text`. The answer is `{}`.
- The items are not in the turns that `thread/read` gives. The model sees them [R].
- **A call that fails leaves nothing.** A list whose second entry is a string failed with code
  `-32600` and "items[1] is not a valid response item", and the agent did not know the fact of the
  first entry [R].
- **A call with an unknown item type does not fail.** `{ type: "not_an_item" }` after a valid item
  gave `{}`, and the valid item was in the conversation [R]. So the adapter must make the items
  itself, and it cannot use the call to check them.
- An empty list and an unknown thread fail with code `-32600` [R].
- Not run: a process that ends during the call. PH-43 already says that an unknown result needs a
  new native conversation.

### Case 10: the error of each Harness, and "lost" against "unknown"

| Harness     | What the script removed                                                                           | The error of the resume [R]                                                                                                                                                                                 | How the adapter tells "lost"                                                        |
| ----------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Claude Code | The file `~/.claude/projects/<folder>/<session>.jsonl` of the session of the script.              | One `result` message: `subtype: "error_during_execution"`, `is_error: true`, `num_turns: 0`, `errors: ["No conversation found with session ID: <id>"]`. No `system` message comes before it. No model call. | Only the text of `errors[0]`.                                                       |
| Codex       | The rollout file `~/.codex/sessions/<date>/rollout-…-<thread>.jsonl` of the thread of the script. | `thread/resume` fails: code `-32600`, "no rollout found for thread id <id>". An id that never existed gives the same error.                                                                                 | Only the text of the message. The code is the general code of each refused request. |
| Cursor      | The store folder of the agent.                                                                    | `Agent.resume` throws `AgentNotFoundError`, with `code: "agent_not_found"`.                                                                                                                                 | The class, or the code.                                                             |

- **"Unknown" is each other outcome:** the process ended before the answer (Codex: the call that
  waits is rejected) [R], a deadline, or an error with a different text [I]. This direction is
  safe: when a Harness changes the text of its error, a lost conversation looks unknown, and the
  turn fails with an error row. It does not split the conversation.
- **Codex `thread/read` does not tell.** After the file was removed, `thread/read` with no turns
  still gave the thread from the index of Codex, with the path of the removed file [R].
- An id that is not a UUID gives a different error on Claude Code and on Codex [R].
- The script did not use a test home for Claude Code and Codex. A test home needs a copy of the
  sign-in, and a sign-in that a copy renews can end the sign-in of the person. The script removed
  only the one file that it made.

### Case 16: the approval of an MCP tool call on Codex

With `approvalPolicy: "never"` and the sandbox `workspace-write`, each call of `thread-read` failed
with "MCP tool call requires approval, but approval policy is never" [R]. The rule of Codex
[S, `mcp_tool_call.rs`]: a tool with the annotation `readOnlyHint: true` needs no approval; without
it, a tool counts as destructive. Two changes made each call pass [R]:

- the tool declares `annotations: { readOnlyHint: true }`, which is true for `thread-read`;
- or the server entry has `default_tools_approval_mode = "approve"`.

Cursor did not need the hint [R].

### Case 14: what `host.fork` copies

- The entry of the new thread has the harness name only. It has no title and no `metadata`, so the
  lineage is not copied. A later `host.sessions.update` wrote the lineage of the fork [R].
- The log of the fork has one record of the type `harness.transcript`. Its feed has one event,
  `harness.ownership.changed`. The feed of the source has 49 events for the three turns [R].
- The scripted adapter got the earlier messages in the turn of the fork: 39 prompt tokens, against 8
  for the same message in a new thread [R].
- `host.fork` with a second harness definition throws: `Thread "source-1" belongs to harness
  "prototype/assistant", not "prototype/other"` [R].

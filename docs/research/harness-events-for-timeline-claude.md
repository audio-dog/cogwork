# The Harness events that the timeline needs: Claude

Part of [the Harness events that the timeline needs](./harness-events-for-timeline.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference

Date: 2026-12-16. This part is for the Claude Harness (the Claude Code CLI that Cogwork drives
through the Claude Agent SDK). A **frame** is one JSON message that the CLI writes on its output
stream. The **translator** is `translateSdkStream` of `@tanstack/ai-claude-code`: it reads frames and
emits AG-UI chunks. A **steer** is a message that the person sends while a turn runs. A **tool** is a
tool of the Harness (`Bash`, `Read`). A **Cogwork Tool** is a tool that Cogwork gives the agent.

No run on the real CLI was made for this note. Each **[R]** names the earlier note or the log of the
earlier run. The `harness.*` session events of `@tanstack/ai-harness` are not in this part.

## The files of this part

- [Claude, what the translator reads](./harness-events-for-timeline-claude-translator.md)
- [Claude, the table](./harness-events-for-timeline-claude-table.md)
- [Claude, detail for TL-1 to TL-8](./harness-events-for-timeline-claude-detail-tl-1-to-tl-8.md)
- [Claude, detail for TL-9 to PL-04](./harness-events-for-timeline-claude-detail-tl-9-to-pl-04.md)
- [Claude, detail for SA-01 to AQ-06](./harness-events-for-timeline-claude-detail-sa-01-to-aq-06.md)

## Versions and sources

| Short name | Source                                                                                                                         | Version                                                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `T/`       | The translator: `@tanstack/ai-claude-code/src/stream/` (`translate.ts`, `sdk-types.ts`)                                        | 1.2.0 with the Cogwork patch. The upstream working copy `live-turn-cogwork-1519` (commit `ec8424daee0b`) has the same two files, byte for byte (`diff`) [R, this note]. |
| `SDK:`     | `sdk.d.ts` of `@anthropic-ai/claude-agent-sdk` (the copy in `.repos/t3code/node_modules`)                                      | 0.3.321 (`claudeCodeVersion` 2.1.321). Line numbers are from this file.                                                                                                 |
| `SDK337:`  | `sdk.d.ts` of the copy in `prototype-live-turn/sdk/node_modules`                                                               | 0.3.337 (`claudeCodeVersion` 2.1.337). Used only where it differs.                                                                                                      |
| `TOOLS:`   | `sdk-tools.d.ts` of the same SDK package                                                                                       | 0.3.321                                                                                                                                                                 |
| `API:`     | `@anthropic-ai/sdk/resources/beta/messages/messages.d.ts` (the content block types that the SDK refers to)                     | 0.93.0                                                                                                                                                                  |
| `T3:`      | t3code `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`                                                          | Commit `61ee644f16f3`                                                                                                                                                   |
| `out/`     | The logs of the real runs of the probe: `prototype-live-turn/sdk/out/*.log`                                                    | SDK 0.3.337, Claude Code 2.1.337, model `haiku`, 2026-12-09                                                                                                             |
| `probe:`   | `prototype-live-turn/sdk/claude-sdk-probe-adapter.mjs`                                                                         | Same working copy                                                                                                                                                       |
| N-wire     | `claude-agent-sdk-adapter-wire-and-versions.md` (branch `research/claude-agent-sdk-adapter`)                                   | 2026-12-09                                                                                                                                                              |
| N-proof    | `claude-agent-sdk-adapter-proof.md` (same branch)                                                                              | 2026-12-09                                                                                                                                                              |
| N-tests    | `coding-cli-live-turn-tests.md` (branch `research/tanstack-ai-harness-live-turn`)                                              | 2026-12-03, Claude Code 2.1.334                                                                                                                                         |
| CLI text   | Text strings in the installed CLI binary `~/.local/share/claude/versions/2.1.347` (`rg -a`)                                    | 2.1.347                                                                                                                                                                 |
| Docs       | `code.claude.com/docs/en/`: `agent-sdk/todo-tracking`, `agent-sdk/streaming-output`, `agent-sdk/subagents`, `env-vars`, `goal` | Read 2026-12-16                                                                                                                                                         |

The type blocks that this note cites have the same fields in 0.3.321 and 0.3.337, with four
additions in 0.3.337 [S, a diff of 33 type blocks with the comments removed]:

- `task_notification` gets `task_type` and `duration_ms` (`SDK337:7018`, `SDK337:7033`).
- `tool_progress` gets `description`.
- The `init` frame gets `managed_lock` on a plugin.
- An error `result` gets `invalid_config_file`.

The `SDKMessage` union is the same line in the two versions.

A frame of the real CLI can have fields that the SDK type does not declare. Example: the `status`
frame has `user_message_uuids` and `written_at` [R, `out/raw-steer.log`], and `SDKStatusMessage` does
not declare them (`SDK:6326-6339`).

## Not answered

**Only a run on the real CLI can prove these.** The shapes come from the types or from t3code:

- The frames `compact_boundary`, `rate_limit_event`, `background_tasks_changed`, `task_progress`,
  `task_updated`, `tool_progress`, `thinking_tokens`, `session_state_changed`: no log has one.
- The `tool_use_result` of each tool, `BashOutput.gitOperation`, and the image blocks of a result.
- The value of `terminal_reason` for a stopped turn and for a failed turn.
- The exit code of a command in the foreground: no field found. Is it in the `tool_result` text?
- `get_task_output` for a command that runs, and the path of the output file that t3code reads.
- Reasoning text with `thinking.display: "summarized"`. The only real run had an empty block.
- A Subagent: the default child frames. The SDK comment says only `tool_use` and `tool_result`
  blocks come. t3code reads `thinking` blocks from child frames (`T3:13609-13624`) and does not set
  `forwardSubagentText`.
- A wake turn after background work, and the meaning of `lifecycle_wakeup_source_v1`.
- `active_goal` on the SDK route, and the goal texts on a current CLI.
- `ExitPlanMode` with `input.plan`, and plan mode.
- A steer during a compaction. A steer with `priority: "now"`.
- `init.effort` on the SDK route, and the frames that follow `setModel`.
- Does the SDK throw after each `result` with `is_error: true`, or only at the start?
- Does a session of the SDK with no `systemPrompt` option get the Markdown and
  `file_path:line_number` instructions?

**Not found in the sources.**

- The full frame of `command_lifecycle`: the logs have the uuid and the state only. The wire logs of
  the probe were in a temporary folder.
- An input type for the built-in tools `SendUserMessage` and `SendUserFile`.
- The meaning of the capabilities `msg_lifecycle_v1`, `lifecycle_wakeup_source_v1`,
  `lifecycle_idle_v1`: the names are only in the `init` frame of the real run.

**Limits of this note.**

- Line numbers of `SDK:` are for 0.3.321. Cogwork will pin a newer SDK. The fields of the cited
  frames are the same in 0.3.337, with the four additions named above.
- The translator was read as it is with one process for each model call (the probe). Its behaviour
  in a process that stays open for a thread was read in source only.
- The CLI text strings are from 2.1.347, not from the version of the logs (2.1.337).

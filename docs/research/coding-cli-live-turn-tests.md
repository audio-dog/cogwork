# Live-turn tests of the real coding CLIs

Date: 2026-12-03. Question: for steer, approvals, and questions, is the limit in the CLI, in the
TanStack AI coding-agent adapter, or in `@tanstack/ai-harness`?

**Answer.** The limit is not in Claude Code or Codex. Each takes input during a turn and waits for
a person, in one process. The limit is in the TanStack AI adapters, which start each CLI in a mode
that takes one prompt. `@tanstack/ai-harness` has a second, smaller limit: it sends a steer only
between model calls that it makes itself. Cursor through ACP waits for an approval, but it has no
steer and no question tool.

Labels: **[R]** ran against the real CLI with the person's sign-in, **[S]** read in source. `TanStack/ai`
paths are from `main` of 2026-12-02. This file extends
[`tanstack-ai-harness-for-chat-and-workflows.md`](./tanstack-ai-harness-for-chat-and-workflows.md),
which ran a fake `claude` script only.

## Layer 1: the CLIs

Each test started one process and sent small prompts. "Wait" means the test held its answer for 5
or 6 seconds and the CLI did not continue until the answer arrived.

| CLI and version | Interface | Steer | Approval wait | Question |
|---|---|---|---|---|
| Claude Code 2.1.334 | `claude -p --input-format stream-json --output-format stream-json` | Yes [R] | Yes [R] | Yes [R] |
| Codex 0.173.0 | `codex app-server` (JSON-RPC on stdio) | Yes [R] | Yes [R] | Not run |
| Cursor 2026.12.01 | `agent acp` | No: the turn is cancelled [R] | Yes [R] | No tool [R] |

### Claude Code

- **Steer.** The first user message asked for `sleep 15; echo slept` and the reply `ALPHA`. A second
  user message on stdin, 3 seconds into the tool call, asked for `BRAVO`. Result: one process, one
  `result` event, `num_turns=2`, reply `BRAVO`. Input line:
  `{"type":"user","message":{"role":"user","content":"…"}}`.
- **Approval and question.** With `--permission-mode default --permission-prompt-tool stdio`, the CLI
  writes `{"type":"control_request","request_id":…,"request":{"subtype":"can_use_tool","tool_name":…,"input":…}}`
  and waits for
  `{"type":"control_response","response":{"subtype":"success","request_id":…,"response":{"behavior":"allow","updatedInput":…}}}`.
  `AskUserQuestion` arrives as the same request; the answer goes in `updatedInput.answers`, keyed by
  the question text. Result: one run, the file `choice.txt` contained `blue`.
- This is the script mode that `@tanstack/ai-claude-code` already uses, plus two flags and an input
  stream that stays open. The `stdio` value is the wire protocol of the Claude Agent SDK. It is not
  in `claude --help`. A documented route exists: an MCP tool as `--permission-prompt-tool`, which
  the adapter has now and answers with `deny` at once (`packages/ai-claude-code/src/adapters/text.ts:446`) [S]. Not run with a tool that waits.

### Codex

- `initialize`, `thread/start` with `approvalPolicy: "untrusted"` and `sandbox: "read-only"`, then
  `turn/start`. The server sent the request `item/commandExecution/requestApproval` and waited for
  `{"decision":"accept"}`. Then `turn/steer` with `expectedTurnId` returned the same turn id.
  Result: one turn, status `completed`, last agent message `BRAVO`.
- `item/tool/requestUserInput` is in the types that `codex app-server generate-ts --experimental`
  writes for this version. Not run.
- `codex exec`, which `@tanstack/ai-codex` uses, has no input after the prompt
  (`packages/ai-codex/src/adapters/policy-map.ts:5`) [S].

### Cursor

- `session/request_permission` arrived for the shell command and the agent waited for the selected
  option. `@tanstack/ai-acp` can wait here now: `onPermissionRequest` can return a Promise
  (`packages/ai-acp/src/adapters/compatible.ts:179`) [S]. Cogwork sets `permissions: "headless"`.
- A second `session/prompt` during the turn ended the first with `stopReason: "cancelled"`, and the
  command did not finish. The second prompt ran as a new turn. That is stop-and-send, not steer.
- Asked to use a question tool, the agent replied that the session has none.
- `@cursor/sdk`, which t3code uses for steer, was not run.

## Layer 2: the adapters

- `@tanstack/ai-claude-code`: the smallest change is two flags, an open input stream, and a
  permission answer that waits. The spawn in a sandbox stays.
- `@tanstack/ai-codex`: must move from `codex exec` to `codex app-server`. This is a new transport
  in the adapter. The protocol types come from the CLI.
- `@tanstack/ai-acp`: approvals need configuration only. Steer and questions need another Cursor
  interface.
- The adapter interface has no input after the call, but `createCapability`
  (`packages/ai/src/activities/chat/middleware/capabilities.ts:114`) lets middleware give an
  adapter an object. A live-turn capability (steer messages in, a request that waits out) fits it [S].
- A sandbox provider with no writable input stream (the adapter names Docker and Cloudflare) cannot
  hold the stream open. The local-process provider can [S].

## Layer 3: `@tanstack/ai-harness`

- **Steer.** The `harness:steering` middleware adds queued steers in `onConfig` at `beforeModel`
  (`packages/ai-harness/src/session/turn-parts.ts:919`). A CLI turn is one model call for the
  session, so the steer has no place to join. The session must give the steers to the adapter.
- **Waits.** A wait that keeps the turn open exists: `live: { name: 'mcp-elicitation'; run }`
  (`packages/ai-harness/src/commands.ts:50`, `session/state.ts:2217`). The type permits only an MCP
  elicitation. A wait that an adapter opens is one more name for the same mechanism.
- **Tools of the app.** The tool bridge calls `tool.execute()` directly, so `permissions()` and
  `durableTool` do not apply to a Tool that Cogwork gives the CLI. `TanStack/ai` issue #2223 is open
  for this.

## What an upstream contribution contains

1. `@tanstack/ai`: a live-turn capability.
2. `@tanstack/ai-claude-code`: streaming input and a permission answer that waits.
3. `@tanstack/ai-codex`: an `app-server` transport.
4. `@tanstack/ai-harness`: steers go to an adapter that takes them; an adapter can open a live wait.
5. The tool bridge: the fix for #2223.

## Not verified

- No change to TanStack AI code was made or run. The five items are a design from source, not a
  result.
- A Codex question, a Claude Code permission answer through an MCP tool that waits, and `@cursor/sdk`.
- How a steer behaves when no tool call is in progress, and with many steers.
- Whether the maintainers accept the contribution.

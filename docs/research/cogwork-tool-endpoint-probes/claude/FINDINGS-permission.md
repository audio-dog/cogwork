# Claude Code: the approval request in each mode (case 7)

This file is a part of [`FINDINGS.md`](FINDINGS.md). Read the terms and the state of the note there
first. Each **[R]** is from `out/C7.log`, a run with agent calls: 17 processes at the same time, one
turn each.

**Result: passed with agent calls. With the rule `mcp__cogwork`, no approval request comes in the
four Permission modes. In plan mode, a Tool that does not only read gives an approval request.**

Each agent called `thread-read` (only reads), `thread-mark` (sets a state) and `outside-write`
(destructive and open-world). The init frame of each process names its mode. An approval request
comes to the `canUseTool` callback of the SDK, and the driver answers it.

## The four Permission modes of ADR 0052

| Mode (Claude Code)                | `allowedTools`              | Approval requests         | Tools that ran |
| --------------------------------- | --------------------------- | ------------------------- | -------------- |
| Supervised (`default`)            | `mcp__cogwork`              | 0                         | 3 of 3         |
| Auto-accept edits (`acceptEdits`) | `mcp__cogwork`              | 0                         | 3 of 3         |
| Auto (`auto`)                     | `mcp__cogwork`              | 0                         | 3 of 3         |
| Full access (`bypassPermissions`) | `mcp__cogwork`              | 0                         | 3 of 3         |
| Supervised, the answer "allow"    | none                        | 3, also for `thread-read` | 3 of 3         |
| Supervised, the answer "deny"     | none                        | 4: `thread-read` 2 times  | 0              |
| Auto-accept edits, "allow"        | none                        | 3, also for `thread-read` | 3 of 3         |
| Auto                              | none                        | 0                         | 3 of 3         |
| Full access                       | none                        | 0                         | 3 of 3         |
| Supervised                        | `mcp__cogwork__*`           | 0                         | 3 of 3         |
| Supervised                        | `mcp__cogwork__thread-read` | 2 (not for `thread-read`) | 1              |

- **[R]** With the rule `mcp__cogwork`, no approval request came in any of the four modes, and the
  three Tools ran. This is the claim of ADR 0054.
- **[R]** With no rule, Supervised and Auto-accept edits ask for each Tool, also for a Tool with
  `readOnlyHint: true`. The annotations do not stop the request.
- **[R]** With no rule, Auto sent no request to the host, and the three Tools ran: the classifier
  of Claude Code decided. Each result came 1.0 to 3.3 seconds after its `tool_use` part, and 0.0
  seconds in the mode Auto with the rule. This is one run: it does not prove that the classifier
  permits each Cogwork Tool.
- **[R]** A request has the name `mcp__cogwork__<tool>`, the input, and a `toolUseID` that is the
  id of the `tool_use` part.
- **[R]** After the answer "deny", the agent receives the message of the callback as the tool
  result: `{"type":"tool_result","content":"The probe permits only the Tools of cogwork.","is_error":true}`.
  The Tool does not run. In the row with the answer "deny", the agent sent `thread-read` two
  times: its first input had excess quote characters, and it sent the correct input after the
  refusal.
- **[D]** [Permissions](https://code.claude.com/docs/en/permissions): "`mcp__puppeteer` matches any
  tool provided by the `puppeteer` server", and `mcp__puppeteer__*` "also matches all tools".
- **[D]** [Permission modes](https://code.claude.com/docs/en/permission-modes), "How the classifier
  evaluates actions": in the mode `auto`, "Actions matching your allow, ask, or deny rules resolve
  immediately", before the classifier.

## Plan mode

Plan mode is not one of the four Permission modes of ADR 0052. The driver tested it because Claude
Code can be in it.

| Row                                              | Approval requests                    | Answer | Tools that ran           |
| ------------------------------------------------ | ------------------------------------ | ------ | ------------------------ |
| The rule `mcp__cogwork`, three Tools             | `thread-mark`, `outside-write`       | deny   | `thread-read`            |
| The rule, seven Tools                            | each Tool with `readOnlyHint: false` | allow  | 7 of 7                   |
| One rule for each Tool                           | `thread-mark`, `outside-write`       | allow  | 3 of 3                   |
| `permission_policy: "always_allow"` in the entry | `thread-mark`, `outside-write`       | allow  | 3 of 3                   |
| The rule and a `PreToolUse` hook, "allow"        | each Tool with `readOnlyHint: false` | deny   | the Tools that only read |
| No rule and the same hook                        | each Tool with `readOnlyHint: false` | deny   | the Tools that only read |

- **[R]** In plan mode, a Tool with `readOnlyHint: true` runs with no approval request
  (`thread-read`, `thread-attachment`, `wait-seconds`, `fail-with-retry`).
- **[R]** In plan mode, an agent call of a Tool with `readOnlyHint: false` (`thread-mark`,
  `thread-start`, `outside-write`) gives an approval request. It is not a refusal. With the answer
  "allow" the Tool runs. With the answer "deny" the agent receives the message of the callback.
- **[R]** The rule `mcp__cogwork`, one rule for each Tool, the key `permission_policy` of the entry,
  and a `PreToolUse` hook that answers "allow" do not stop this request. Claude Code called the
  hook for each of the seven Tools.
- **[D]** [Permissions](https://code.claude.com/docs/en/permissions), "Hook approvals in plan mode":
  the "allow" of a hook "has no effect on a file edit or another call that isn't read-only".
- **A host call is different.** A host call with `check_permissions` of the same Tools in plan mode
  got no approval request and a refusal: "Cannot call mcp__cogwork__thread-mark while in plan mode."
  **[S]** `sdk.d.ts:5451`: for a host call, an ask "in dontAsk or plan mode … is refused". (The
  host-call run is in no log now.)

## What this means for the adapter

- **[I]** `allowedTools: ["mcp__cogwork"]` is sufficient for the four Permission modes.
- **[I]** If a thread can be in plan mode, the adapter gets an approval request for each Cogwork
  Tool that does not only read, and it must answer it. The annotation `readOnlyHint` decides which
  Tools ask.

**Missing.** A second run of the mode Auto with no rule. A Tool with `requiresUserInteraction`.

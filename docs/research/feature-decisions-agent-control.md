# Feature decisions: approvals, plans, models, Harness setup

Part of the [feature decisions](./feature-decisions.md). The index gives the rules, the answers and
the marks: **(N)** new row from the audit, **(S)** a setting, **(T)** a Tool for the agent, **(+)**
more than t3code has.

## Approvals and questions (AQ)

| ID | Feature | Answer | Note |
|---|---|---|---|
| AQ-01 | Approval request: Approve, Always allow this session, Decline, Cancel | In | Claude, Codex. Cursor: not in the first build (#1521) |
| AQ-02 | Decline with feedback | In | Claude |
| AQ-03 | An approval of a subagent shows in the parent thread | In | Codex |
| AQ-04 | Question from the agent | In | Claude, Codex. Cursor through a custom tool (+) (#1521) |
| AQ-05 | Files and images in an answer | In | |
| AQ-06 | A question while the agent continues to work | In | Codex |
| AQ-07 | A push that runs local Git hooks asks first | In | |
| AQ-08 | An agent asks to use an external app | In | Claude, Codex |
| AQ-09 | Sign-in notice for an MCP server | In | |
| AQ-10 | A message typed while an approval waits declines it (N) | In | |
| AQ-11 | "Why am I being asked this?" (N) | In | Claude |
| AQ-12 | A request whose agent process is gone says so (N) | In | |
| AQ-13 | An agent answers the pending question of a second thread (N) (T) | In | `t3_pending_request` |
| AQ-14 | An agent answers the pending approval of a second thread (N) (T) | Never | #1524, AM-05: the person chose a mode that asks the person |

## Plans (PL)

All are In, as t3code has them. The maintainer refused a plan mode control for a person and an
"Implement" button: t3code has neither.

| ID | Feature | Answer | Note |
|---|---|---|---|
| PL-01 | Plan mode: the agent makes a plan and does not edit | In | Only an agent Tool or a Workflow step sets it |
| PL-02 | Plan card: expand, copy, download, save, quote | In | Also shows when Claude calls its exit-plan tool |
| PL-03 | "Plan Ready" status on the thread row | In | Only for a thread in plan mode |
| PL-04 | Task list of the agent in the thread details | In | |
| PL-05 | An agent or a Workflow step starts a thread in plan mode (N) (T) | In | |

## Models and modes (MO)

| ID | Feature | Answer | Note |
|---|---|---|---|
| MO-01 | Model picker | In | |
| MO-02 | Change the Harness in a thread | In | Portable handoff. ADR to write |
| MO-03 | Reasoning effort | In | |
| MO-04 | Speed and the other options of a model | In | |
| MO-05 | Permission mode for a thread | In | #1689 decides how the four modes work |
| MO-06 | Default permission mode (S) | In | |
| MO-07 | Remembered defaults | In | |
| MO-08 | Custom models | In | |
| MO-09 | Hide and order models (S) | In | |
| MO-10 | Context window meter | In | |
| MO-11a | A Harness writes titles, branch names, commit and pull request text | In | |
| MO-11b | A "text generator" API writes them | Out (map) | Model provider API |
| MO-12 | Model favourites (N) | In | |
| MO-14 | A mode that is not available shows the cause (N) | In | |
| MO-15 | Effort as a label or as bars (N) (S) | In | |
| MO-16 | "New" badge; a group for older models (N) | In | |

MO-13 is PJ-17 (fallback model).

## Harness setup (PS)

| ID | Feature | Answer | Note |
|---|---|---|---|
| PS-01 | Settings page with each Harness and its status | In | |
| PS-02 | Welcome page with setup steps | In | |
| PS-03 | Install and sign in from the app | In | Claude Code, Codex, Cursor. Now richer in t3code |
| PS-03b | Codex with a ChatGPT account on a runtime that the app manages | Later | Host login stays the mode (#1520) |
| PS-04 | Banner in the thread when the Harness is not ready | In | |
| PS-05 | Many accounts for one Harness | In | Term proposed: **Harness instance** |
| PS-06 | Settings of a Harness instance | In | |
| PS-07 | Update the Harness CLIs | In | |
| PS-08 | ACP Registry; local ACP command | Later | |
| PS-09 | Other providers | Later | |
| PS-10a | Claude Code: auto-compact threshold, idle compaction | In | |
| PS-10b | Claude Code: `--chrome`, OpenRouter | Later | |
| PS-11 | Codex options | Later | |
| PS-12 | Cursor: MCP servers and plugins from `~/.cursor` | In | |
| PS-13 | "Add provider" from the model picker (N) | In | With PS-05 |
| PS-14 | Version notice (N) | In | |
| PS-15 | Controls of the other providers (N) | Later | |

## The capabilities of the three agents in t3code (2026-12-10)

Read in source: `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`,
`CodexAdapterV2.ts`, `packages/provider-cursor/src/server/adapter.ts`. The full table is in the
[audit report](./feature-inventory-audit/agent-control.md).

- The Cursor driver declares no approval request, no structured question, and no native fork. Its
  steer takes text only. This did not change after the inventory.
- Claude now declares steer during compaction.
- Background wait: Claude and Cursor declare it. Codex does not.

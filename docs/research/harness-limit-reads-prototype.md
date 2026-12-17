# The limit reads and the limit signal of each Harness: prototype result

Date: 2026-12-17. Resolves [#1748](https://github.com/audio-dog/cogwork/issues/1748). Part of the map
[#1510](https://github.com/audio-dog/cogwork/issues/1510). This branch is not for merge.

**Question:** Can Cogwork read the usage limits of a Harness account, and know that a turn stopped at
a usage limit, on each Harness, as ADR 0069 (HA-01 to HA-33) decided it?

**Answer:** Yes, with six corrections to the decisions. Each read ran against the real Harness and
spends no usage. One real Claude Code turn stopped at a usage limit, and it spent no usage. No Harness
holds a turn at a limit: the turn fails immediately, so Cogwork must continue it itself.

Labels: **[R]** ran on 2026-12-17, **[S]** read in source, **[D]** read in docs or in a doc comment,
**[I]** inference. **System:** each finding is **shared**, unless a line names the chat or the AFK
system.

## Terms

- A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor.
- A **Harness account** is one sign-in of one Harness on this machine.
- A **turn** is one message to the agent and the work until the agent stops.
- A **check** is the read of the state of an account. It sends no prompt (HA-13).
- A **window** is one limit of an account, with a percent used and, usually, a reset time.
- A **limit stop** is a turn that stopped with the limit signal of the Harness.
- The **usage state** is a value of one account and one model: has usage, no usage left until a time,
  or not known.
- **Extra usage** (Claude Code) and **credits** (Codex) are usage that the person or the organization
  pays for when a window of the plan is full.

## The versions

| Thing            | Version that ran                  | Version of the source read                   |
| ---------------- | --------------------------------- | -------------------------------------------- |
| Claude Code CLI  | 2.1.351                           | 2.1.337 (the binary, for the hold of a turn) |
| Claude Agent SDK | 0.3.349                           | 0.3.337 and 0.3.349 (types)                  |
| Codex CLI        | 0.178.0                           | `30c23de` (CLI 0.178.0)                      |
| `@cursor/sdk`    | 1.6.0 (only its credential store) | 1.5.5, and one path of 1.6.0                 |
| t3code           |                                   | `61ee644f`                                   |

## The accounts of this machine

The results depend on them, so a reader must know them.

- **Claude Code** has two sign-ins. With the user settings, the CLI uses a gateway token
  (`ANTHROPIC_AUTH_TOKEN` in the settings). With no user settings, it uses the Keychain sign-in, a
  Claude Enterprise account. That account is at its spend limit. **[R]**
- **Codex** has a ChatGPT sign-in (plan `team`) in the folder of the person. The configuration selects
  a model provider that is not OpenAI. **[R]**
- **Cursor** has the key of a browser sign-in, from the earlier probes
  (`~/.cogwork-probe/cursor-sdk/sign-in.json`). It expires on 2027-03-09, 90 days after the sign-in.
  **[R]**

## The parts

| Part                                                                                         | Content                                                                        |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [Claude Code](./harness-limit-reads-prototype-claude-code.md)                                | Cases 1 to 5: the read, the event, and the real limit stop                     |
| [Codex](./harness-limit-reads-prototype-codex.md)                                            | Cases 6 to 8: the read, the notification, and the sequence at a limit          |
| [Cursor](./harness-limit-reads-prototype-cursor.md)                                          | Cases 9 to 11: the dashboard read, the windows, and the error codes            |
| [The usage state function](./harness-limit-reads-prototype-usage-state.md)                   | Cases 12 and 13: the interface, the tests, and the fixed output for a fake CLI |
| [The decisions and what goes to other tickets](./harness-limit-reads-prototype-decisions.md) | The changes to HA-13 to HA-28, the test cases, and where the code lives        |

## The table of cases

| #   | Case                                                         | Result                                                                                                                                             | Label   |
| --- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | Claude Code: `get_usage` with no prompt                      | Works. 0.3 s to 2.5 s, about 130 MB, session cost 0, the same answer two times. The Enterprise account has no window and one spend limit at 100 %. | [R]     |
| 1   | Claude Code: the numbers of a 5-hour window                  | Not seen. No Pro or Max account is on this machine. The fields are in the types.                                                                   | [S]     |
| 2   | Claude Code: the read with an API key                        | `rate_limits_available: false`, `subscription_type: null`. Ran with a key that is not valid: the read makes no call.                               | [R]     |
| 2   | Claude Code: the read with a gateway token                   | The same answer.                                                                                                                                   | [R]     |
| 2   | Claude Code: the read with a token of `claude setup-token`   | Not run: it needs a browser sign-in of the maintainer. The types say `false` for a token with no profile scope.                                    | [D] [I] |
| 3   | Claude Code: `rate_limit_event` in a turn                    | One event, at the request that the service refused. `resetsAt` is in seconds. A gateway account gets no event.                                     | [R]     |
| 3   | Claude Code: the event in a turn that the service permits    | Not run. The CLI sends it only when the information changes.                                                                                       | [D] [S] |
| 4   | Claude Code: a turn at a usage limit                         | It fails immediately (0.4 s to 1.2 s), with cost 0. The CLI does not hold it. The user document of t3code is not correct.                          | [R]     |
| 5   | Claude Code: a short rate limit against a usage limit        | The CLI retries a short limit and sends `api_retry`. The real limit stop had no `api_retry`.                                                       | [S] [R] |
| 6   | Codex: `account/rateLimits/read` with no thread              | Works on the ChatGPT sign-in of the person. 1.3 s, about 85 MB. The step for the maintainer was not necessary.                                     | [R]     |
| 6   | Codex: the read with an API key, and with no sign-in         | JSON-RPC error `-32600`, with a different message for each.                                                                                        | [R]     |
| 7   | Codex: `account/rateLimits/updated` in a turn                | One notification for each model response. With a model provider that is not OpenAI, each field is null.                                            | [R]     |
| 8   | Codex: the sequence at a usage limit                         | The snapshot, then `error` with `usageLimitExceeded`, then `turn/completed` with `failed`. No retry. The error has no reset time as data.          | [S]     |
| 9   | Cursor: `GetCurrentPeriodUsage` with the browser sign-in key | Works, 0.6 s to 1.2 s, with no process. This account gets no `planUsage`, so its limits are not known.                                             | [R]     |
| 9   | Cursor: the read with a pasted key                           | Not run with a real key: none is on this machine. The two kinds of key use one path.                                                               | [S]     |
| 9   | Cursor: a failure of the read                                | HTTP 401 for a key or a token that is not valid.                                                                                                   | [R]     |
| 10  | Cursor: which window applies to which model                  | A model of Cursor stops only when the two windows are full. A model of a different vendor stops when `apiPercentUsed` is full.                     | [S]     |
| 11  | Cursor: the error codes                                      | The result of a run has `message` and `code`, and no `isRetryable`. The SDK waits out a short rate limit itself.                                   | [S]     |
| 12  | The usage state function                                     | 24 tests pass.                                                                                                                                     | [R]     |
| 13  | The fixed output for a fake CLI                              | Claude Code: recorded from the real CLI. Codex and Cursor: made from the types.                                                                    | [R] [S] |

## How to run it

The code is in `packages/engine/prototype-usage-limits/`. It is not a workspace package.

```sh
cd packages/engine/prototype-usage-limits
pnpm install --ignore-workspace
node --test usage-state.test.ts                       # the function, no network
SETTING_SOURCES= LEAN=1 node claude-usage-read.mjs    # case 1, the Keychain sign-in
LEAN=1 node claude-usage-read.mjs                     # case 1, with the user settings
SETTING_SOURCES= node claude-turn.mjs                 # cases 3 and 4: ONE REAL TURN
node codex-rate-limits-read.mjs                       # case 6
MODEL_PROVIDER=openai node codex-turn.mjs             # case 7: ONE REAL TURN
node cursor-usage-read.mjs browser                    # case 9
```

Each script writes its output to `evidence/`, with no e-mail address, no account id and no key. The
two scripts with "ONE REAL TURN" spend a small amount of usage: one short prompt.

## The usage that this prototype spent

- Claude Code, the gateway account: one turn, 0.004 USD. **[R]**
- Claude Code, the Enterprise account: 0. The service refused each turn. **[R]**
- Codex, the ChatGPT account: one turn on the configured provider, and one turn that moved the 5-hour
  window from 0 % to 1 %. **[R]**
- Cursor: 0.

## Not verified

- The numbers of a plan window of Claude Code (a Pro or Max account).
- The read of Claude Code with a real API key, and with a token of `claude setup-token`.
- `rate_limit_event` in a turn that the service permits.
- A real limit stop on Codex and on Cursor. The ticket does not permit usage to reach a limit.
- The read of Cursor with a pasted key, and for an account that has `planUsage`.
- If `@cursor/sdk` 1.6.0 gives the `code` of a usage limit to the caller. The source read says that
  1.5.5 gives no code for a local run. **[I]**

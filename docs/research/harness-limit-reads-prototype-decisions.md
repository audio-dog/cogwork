# The decisions that must change, and what goes to other tickets

Part of [the prototype result](./harness-limit-reads-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[D]** read in docs, **[I]** inference.

The decisions are in the resolution of
[#1711](https://github.com/audio-dog/cogwork/issues/1711#issuecomment-7785113381) and in ADR 0069.

## What the prototype proves with no change

| ID    | Decision                                                               | Proof                                                                           |
| ----- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| HA-13 | A check sends no prompt and spends no tokens.                          | **[R]** Claude Code: session cost 0. Codex: no thread. Cursor: two HTTP calls.  |
| HA-16 | When a read fails, the limits are "not known", and nothing else stops. | **[R]** Each failed read gives a typed error or `rate_limits_available: false`. |
| HA-18 | An account with an API key is "not known" on Claude Code and Codex.    | **[R]**                                                                         |
| HA-20 | A limit stop of Cursor has no reset time.                              | **[S]**                                                                         |
| HA-33 | Cogwork does not set `fallbackModel` of Claude Code.                   | No fact against it.                                                             |

## The changes

Each one is a dated comment on #1711.

### 1. HA-13: a check must read the account that a turn uses

- **Fact.** Claude Code selects its sign-in from the settings and the environment of the process. On
  this machine, the user settings give a gateway token, and no user settings give the Keychain
  sign-in. **[R]**
- **Fact.** Codex reports the windows of the ChatGPT plan when the configuration selects a model
  provider that does not use that plan. **[R]**
- **Change.** A check of Claude Code starts the CLI with the folder, the setting sources and the
  environment variables of the account, as a turn does. A check of Codex reads `account/read` first:
  when `requiresOpenaiAuth` is false, or the account is not a ChatGPT account, the limits are "not
  known". **Name the authority; derive the rest.**
- **Change.** A check of Claude Code starts no MCP server and no hook (`strictMcpConfig`,
  `mcpServers: {}`, `disableAllHooks`). With no such option, the check started three MCP servers of
  the person and used 353 MB more. **[R]**
- **Change of the words.** "A check starts a short process" is true for Claude Code and Codex. A check
  of Cursor starts no process.

### 2. HA-16: three additions to the sources

- **Claude Code.** The types of the read do not declare the spend limit (`spend`), and 33 of the 39
  fields of the real answer are not in the types. The event has fields that are not in the types.
  Each decoder must permit a field that it does not know. **[R]**
- **Codex.** `account/rateLimits/updated` has one snapshot. A client keeps the windows of the limit
  `codex`, looks at `limitId`, and does not replace a known window with null. **[R] [S]**
- **The units.** Claude Code: `resetsAt` of the event is in seconds, and `resets_at` of the read is an
  ISO 8601 text. The percent of the event is 0 to 1, and of the read 0 to 100. Codex: seconds. Cursor:
  milliseconds, as text. **[R] [S]**

### 3. HA-18 and HA-19: a spend limit is a limit with no window and no reset time in the read

- **Fact.** The Claude Enterprise account has no window. It has one spend limit at 100 %, and the read
  gives no reset time for it. The limit stop gives one: the first day of the next month. **[R]**
- **Fact.** A plan window at 100 % does not stop a turn when extra usage (Claude Code) or credits
  (Codex) pay for it. Codex says in a doc comment that a client must not infer recovery from
  percentages. **[S] [D]**
- **Change to HA-19.** "A window is at 100 % with a reset in the future" becomes: "a limit that
  applies to the model is at 100 %, nothing else pays for the turn, and the limit has a reset time in
  the future". A limit at 100 % with no reset time gives "not known" (HA-20).
- **To accept or reject.** For an account such as this Enterprise account, the first turn after a
  restart tries, fails in less than 1.5 s with cost 0, and then the state has a time. A new chat
  thread thus uses the fallback model (HA-23) only after one stop. t3code does not do this: it says
  "exhausted" for a full window with no reset time. The other answer is a fourth value, "no usage
  left, end not known".

### 4. HA-19: the limit signal of each Harness

| Harness     | The decision said                     | The signal                                                                                                                                                                                                                                                                                                                   |
| ----------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code | `rate_limit_event` with `rejected`    | The `result` of the turn has `is_error: true` and `api_error_status: 429`, **and** one of: a `rejected` event in the turn with no extra usage that pays; a text that starts with a value of `USAGE_LIMIT_ERROR_PREFIXES`; `api_error: "usage_limit_reached"` (not in the types). The event gives the reset time. **[R] [S]** |
| Codex       | `usageLimitExceeded`                  | The same. The reset time is in the snapshot before the error, not always. **[S]**                                                                                                                                                                                                                                            |
| Cursor      | A code such as `PRO_USER_USAGE_LIMIT` | `run.wait()` resolves with `status: "error"` and `error.code`. With SDK 1.5.5 the code probably does not come: the adapter needs 1.6.0 or later, and one real stop must prove it. **[S] [I]**                                                                                                                                |

- **A `rejected` event alone is not a limit stop.** The event does not end a turn, and it comes also
  when extra usage pays. **[S]**
- **A status 429 alone is not a usage limit.** An account with a gateway gets 429 after ten retries,
  with no event and no reset time. **[S]**
- **The short rate limit** is confirmed: Claude Code sends `api_retry`, Codex sends `error` with
  `willRetry: true`, and the Cursor SDK waits with no message for 5 minutes at most. **[S]**
- **Cursor has no `isRetryable` on the result of a run.** The words "with the value of `isRetryable`"
  have no source. t3code gives one class to the usage limit codes and the rate limit codes. **[S]**

### 5. HA-20: the reset time comes from the check after the stop

- **Fact.** A limit stop gives a reset time on Claude Code **[R]**, sometimes on Codex **[S]**, and
  never on Cursor **[S]**. The read gives one for a window of Codex and of Cursor.
- **Change.** HA-13 already has a check "after a turn that ends with a limit". HA-20 and HA-28 read
  "no reset time" as "no reset time after that check". If not, a Run on Cursor always ends as failed.
- **Change.** Cogwork does not read the reset time from the text of an error. The Codex text is in the
  local time of the process, with no zone. t3code reads it as its last source. **[S]**
- **Change.** "No usage left until a time" uses the last reset time of the full limits, not the first.
  t3code does the same for a continuation. **[S]**

### 6. HA-28: no Harness holds a turn, so Cogwork continues it

- **Fact.** The "Not verified" part of the resolution asked: does Claude Code hold a turn at a limit?
  It does not. The turn fails in 0.4 s to 1.2 s with cost 0. **[R]** Codex and the Cursor SDK do not
  retry a usage limit. **[S]**
- **Result.** "The Run waits and continues at the reset" is work of Cogwork: a time, and a
  continuation message. t3code sends "Continue where you left off." at the reset time. **[S]**
- **Change.** Cogwork does not set `CLAUDE_CODE_RETRY_WATCHDOG`. With it, the CLI holds a request until
  the reset, and the process and the turn stay open. **[S]**
- **For the adapter.** After a limit stop, the Claude Agent SDK throws from the message stream when
  the input ends. This is the usual end, not a second failure. **[R]**

### 7. HA-14: Claude Code reports an end date of the sign-in

Each `result` has `credential_expires_at`. **[R] [D]** HA-14 applies to "each Harness that reports an
end date", so it applies to Claude Code. The date comes with a turn, not with a check.

## For the test set that each Harness must pass

For [#1531](https://github.com/audio-dog/cogwork/issues/1531). Each case names its Harness.

**The limit read**

1. Each: a check sends no prompt, and the usage is the same before and after it.
2. Each: a check has a deadline, and a time-out gives "not known".
3. Claude Code and Codex: a check starts no MCP server and no hook of the person.
4. Claude Code: a check and a turn of one account give the same account information.
5. Each: a read with an answer that has a field that the decoder does not know does not fail.
6. Claude Code: an API key, and a gateway token, give "not known".
7. Claude Code: an account with extra usage on gives one limit with no reset time.
8. Codex: no sign-in, and an API key, give "not known", with no failure of the account.
9. Codex: an account whose model provider does not use the ChatGPT sign-in gives "not known".
10. Cursor: an answer with no `planUsage` gives "not known".
11. Cursor: a key that is not valid gives "signed out", not a limit.
12. Each: a window for one model family applies only to that family.

**The limit signal**

13. Each: a turn that stops at a usage limit ends as failed with the cause "usage limit", and the
    process is usable for the next turn or ends cleanly.
14. Claude Code: the stop gives the reset time of the event, from seconds.
15. Claude Code: a `rejected` event with extra usage that pays is not a stop.
16. Claude Code: `api_retry`, and then a turn that completes, is not a stop.
17. Claude Code: a status 429 with no event and no usage limit text is a failure, not a usage limit.
18. Codex: `usageLimitExceeded` with a snapshot gives the reset time of the full window.
19. Codex: `usageLimitExceeded` with no snapshot, or with a snapshot of a different limit, gives no
    reset time, and the check after it gives one.
20. Codex: `error` with `willRetry: true` is not a stop.
21. Codex: a notification with null windows does not change the known windows.
22. Cursor: a run that resolves with `status: "error"` and a usage limit code is a stop with no reset
    time.
23. Cursor: no output for 5 minutes during a wait of the SDK is not a failure.

The three files in `fixtures/` are the fixed output for cases 13, 14, 18 and 22.

## For the target code structure

For [#1532](https://github.com/audio-dog/cogwork/issues/1532), which has the packages `harness`,
`harness-claude`, `harness-codex` and `harness-cursor`, and the engine module `harness-accounts`
(CS-01, CS-02).

| Thing                                                                    | Place                                               | Reason                                                                                 |
| ------------------------------------------------------------------------ | --------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `usageState`, and the types of its input                                 | `harness`, as a pure function                       | It reads only data of an account, as the selection of a portable handoff does (CS-08). |
| The schema of the usage state and of a window, for the window of the app | `contracts`                                         | The Limits view and the banner read them.                                              |
| "Read the limits of an account": one call of the adapter contract        | `harness` (the contract)                            | The result is `AccountLimits` and the windows for the view. A failure is `NotKnown`.   |
| The read, its translation, and the family of each model                  | `harness-claude`, `harness-codex`, `harness-cursor` | Only the adapter knows the names of its windows and how its process starts.            |
| The limit stop as one event of a turn                                    | Each adapter, with the type in `harness`            | The adapter reads the native signal. `harness` gives the turn its cause.               |
| When a check runs, the last read, the last limit stop                    | The engine module `harness-accounts`                | CS-11 gives it the record and the checks of an account (HA-04, HA-13).                 |
| The hold of a Run, the continuation at the reset                         | The AFK modules of the engine                       | HA-27 and HA-28 are AFK decisions.                                                     |

For the reads, from `effect-process-edges.md` and `effect-time-bounds.md`:

- **Each read has a deadline at its port,** and a time-out becomes `NotKnown`. t3code uses 25 s for the
  start of Claude Code and 4 s for its read, 20 s for Codex, and 10 s for Cursor. **[S]**
- **The process of a check belongs to a scope.** Its release ends the input, and then kills the
  process after a short time. The Codex app-server ended in less than 10 ms after the end of its
  input. **[R]**
- **The Cursor read is an HTTP call** of `harness-cursor`. The engine gives it the key explicitly
  (HA-09). It exchanges the key each time and stores no token.
- **No retry in a read.** A check runs again each 5 minutes (HA-13).

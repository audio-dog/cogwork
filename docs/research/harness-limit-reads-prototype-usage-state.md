# The usage state function, and the fixed output for a fake CLI

Part of [the prototype result](./harness-limit-reads-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[I]** inference. The code is in `packages/engine/prototype-usage-limits/`:
`usage-state.ts`, `harness-limits.ts` and `usage-state.test.ts`.

The prototype is plain TypeScript with no Effect code, and the lint rules of the repository do not
pass on it. The build makes each type a tagged union of Effect Schema (`effect-schema-unions.md`).

## Case 12: the interface as it ran

One pure function. Each time is in milliseconds since the epoch.

```ts
type UsageWindow = {
  readonly id: string; // the name that the Harness gives the window
  readonly usedPercent: number | null; // 0 to 100
  readonly resetsAt: number | null; // null: the Harness gives no reset time
  readonly family: string | null; // the model family of the window; null: each model
};

type AccountLimits =
  | { readonly _tag: "NotKnown" }
  | { readonly _tag: "Known"; readonly checkedAt: number; readonly windows: ReadonlyArray<UsageWindow> };

type LimitStop = {
  readonly at: number;
  readonly resetsAt: number | null;
  readonly family: string | null;
};

type UsageState =
  | { readonly _tag: "HasUsage" }
  | { readonly _tag: "NoUsageLeft"; readonly until: number }
  | { readonly _tag: "NotKnown" };

declare function usageState(input: {
  readonly limits: AccountLimits; // the last read of the account
  readonly modelFamily: string | null; // of the model, from the catalog of the Harness
  readonly lastLimitStop: LimitStop | null;
  readonly lastTurnCompletedAt: number | null; // on this account and this model family
  readonly now: number;
}): UsageState;
```

### The rule

**The newest evidence decides.**

1. A window applies to the model when its `family` is null, or is the family of the model.
2. A window is full at 100 % or more.
3. A read counts only when no turn completed after it. A limit stop counts only when no turn completed
   after it, and when no later read found each window not full.
4. When a full window or a limit stop that counts has a reset time in the future, the state is
   `NoUsageLeft`, and `until` is the **last** of those times.
5. If not, when a full window or a limit stop has no reset time, or when the read is `NotKnown`, the
   state is `NotKnown`.
6. If not, the state is `HasUsage`.

`NotKnown` counts as "has usage" for the caller (HA-18): the next turn tries.

### The translation of each Harness

The adapter of a Harness owns the translation, because only it knows the names of its windows. The
functions are in `harness-limits.ts`.

| Harness     | The read to `AccountLimits`                                                                                                                           | The signal to `LimitStop`                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Claude Code | `NotKnown` when `rate_limits_available` is false. With extra usage on: one window `extra_usage`, with no reset time. If not: the plan windows.        | `rate_limit_event` with `rejected` and no extra usage that pays. `resetsAt` × 1000.                          |
| Codex       | `NotKnown` when the read fails, or when the account does not use the ChatGPT sign-in. One window for each `primary` and `secondary` of each limit id. | `usageLimitExceeded`. The reset time is the last one of the full windows of the snapshot before it, or null. |
| Cursor      | `NotKnown` when the answer has no `planUsage`. `apiPercentUsed` for the family `other`. The smaller of the two percentages for the family `cursor`.   | A `code` that the regular expression of t3code matches. No reset time.                                       |

- **The family of a model.** Claude Code: `opus`, `sonnet`, or the name of a `model_scoped` window, when
  the model id holds it. Codex: the limit id whose `normalModelSlug` is the model. Cursor: `cursor`
  for a model id that starts with `auto`, `default`, `grok` or `composer`, and `other` for each other
  model.
- **Claude Code, extra usage.** A plan window that is full does not stop a turn when extra usage pays
  for it. This rule is an **[I]** from the fields `isUsingOverage` and `overageStatus` of the event.
  No account with a plan window ran.
- **Codex, `ordinaryUsageAllowed: false`.** The translation adds a full window with no reset time, so
  the state is `NotKnown` and the next turn tries. **[I]**

### The tests

`node --test usage-state.test.ts` gives 24 tests that pass. **[R]**

| Group                                    | Tests | Content                                                                                                                                                                    |
| ---------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The cases of t3code that apply           | 3     | Has usage; a full window; a reset time that passed                                                                                                                         |
| The cases of the ticket                  | 9     | A window for one model family; an API key; a limit stop with no reset time; a reset time that passed; a later check; a later turn; a stop for one family; two full windows |
| The output of the real Harnesses         | 6     | The `evidence/` files of 2026-12-17 through the translation of each Harness; the three Cursor cases of t3code                                                              |
| The limit stop of each fixture           | 5     | The three `fixtures/` files through the translation of each Harness                                                                                                        |
| A decision that is different from t3code | 1     | A full window with no reset time                                                                                                                                           |

The states of the real accounts **[R]**:

| Account                                             | State                                                     |
| --------------------------------------------------- | --------------------------------------------------------- |
| Claude Code, the gateway token                      | Not known                                                 |
| Claude Code, an API key                             | Not known                                                 |
| Claude Code, the Enterprise account, from the read  | Not known: the spend limit is at 100 % with no reset time |
| Claude Code, the Enterprise account, after the stop | No usage left until 2027-01-01T00:00:00Z                  |
| Codex, the ChatGPT sign-in                          | Has usage                                                 |
| Codex, the configured model provider                | Not known                                                 |
| Cursor, the browser sign-in key                     | Not known                                                 |

### The t3code cases that do not apply

- **"treats an unknown reset as exhausted".** t3code says that a full window with no reset time has no
  usage left. HA-20 says that Cogwork does not keep a state with no reset time. The function gives
  `NotKnown`. This is the fourth test group.
- **The cases for `antigravity` and `opencode`.** Cogwork does not have these Harnesses.
- **The case for Codex `individual`.** The credit limit of a Codex account stops a model only for a
  plan with no plan window. The prototype has no window for the credit limit: no account with one ran.
- **The cases "rejects an unusable fallback" and "environment disabled".** They are for the fallback
  model (HA-22), not for the usage state.
- **`exhaustedUsageWindow` gives the first full window.** The function gives the last reset time,
  because usage comes back only when each full window has reset. t3code does the same for a
  continuation (`codexUsageLimitResetAt`). **[S]**

## Case 13: the fixed output for a fake CLI

The files are in `packages/engine/prototype-usage-limits/fixtures/`. A Scenario for HA-23 to HA-30
needs a turn that stops at a usage limit, and a check before it.

| Harness     | File                             | Source                                                                                                                                                   |
| ----------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code | `claude-usage-limit-stop.ndjson` | **[R]** Recorded from `claude -p --output-format stream-json --verbose`, CLI 2.1.351. The ids and the folder are replaced, and the `init` line is short. |
| Codex       | `codex-usage-limit-stop.ndjson`  | **[S]** Made from the types of Codex at `30c23de`. Each id, each time and each number is a placeholder.                                                  |
| Cursor      | `cursor-usage-limit-stop.json`   | **[S]** Made from the types of `@cursor/sdk`. The message text is a placeholder.                                                                         |

What each fake must do:

- **Claude Code.** Answer the control request `initialize`. Answer `get_usage` with
  `subscription_type`, `rate_limits_available` and `rate_limits` (t3code has such a fake CLI:
  `ProviderInstanceRegistryLive.fixture.mjs`). For the turn, print the four lines of the file:
  `system` / `init`, `rate_limit_event`, `assistant`, `result`. Set `resetsAt` to a time after the
  clock of the Scenario. Then keep the process open until the input ends.
- **Codex.** Answer `initialize`, `account/read` and `account/rateLimits/read`. For the turn, print the
  five lines of the file after the answer to `turn/start`. A second variant has no
  `account/rateLimits/updated` line, for the case with no reset time.
- **Cursor.** The fake SDK resolves `run.wait()` with `status: "error"` and
  `error: { message, code: "PRO_USER_USAGE_LIMIT" }`, and its stream ends with a `status` message with
  `ERROR`. It must not throw. The read is HTTP, so a Scenario needs a local address for the two calls,
  or a double of the read.

The recorder of [#1693](https://github.com/audio-dog/cogwork/issues/1693) cannot record a limit stop
on request: an account must be at its limit. The Claude Code file is such a record. Keep it.

# Claude Code: the limit read and the limit signal

Part of [the prototype result](./harness-limit-reads-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[D]** read in docs, **[I]** inference. The scripts are `claude-usage-read.mjs` and
`claude-turn.mjs`.

## Case 1: `get_usage` on a process that gets no prompt

The call is the method `usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors })`
of a query of the Claude Agent SDK. It sends the control request `get_usage` with
`skip_behaviors: true`. The doc comment says that the name of the method will change. **[S]**

The script starts the CLI with an input stream that gives no message, reads the limits two times, and
closes the input. **[R]**

| Start of the CLI                           | Account              | Time to the first answer | Memory of `claude` | Other processes       |
| ------------------------------------------ | -------------------- | ------------------------ | ------------------ | --------------------- |
| User settings, no other option             | The gateway token    | 2.0 s                    | 156 MB             | 3 MCP servers, 353 MB |
| User settings, no MCP server and no hook   | The gateway token    | 0.3 s                    | 126 MB             | None                  |
| No user settings                           | The Keychain sign-in | 0.6 s to 1.3 s           | 125 MB to 145 MB   | None                  |
| No user settings, with `ANTHROPIC_API_KEY` | The API key          | 0.3 s                    | 125 MB             | None                  |

- The options for "no MCP server and no hook" are `strictMcpConfig: true`, `mcpServers: {}` and
  `settings: { disableAllHooks: true }`. t3code uses the same options. **[R] [S]**
- **The account depends on the settings.** With the user settings, the CLI reads `ANTHROPIC_AUTH_TOKEN`
  from them, and the read gives no limits. With no user settings, the CLI uses the Keychain sign-in.
  A check that starts the CLI with other settings than a turn reads a different account. **[R]**
- The session cost is 0 and `model_usage` is empty after the reads. The two reads give the same
  values. **[R]**
- The first read of a process takes 0.36 s to 0.5 s when no process read the limits in the last
  minutes, and 4 ms to 11 ms when one did. Thus the CLI keeps the answer between processes for a short
  time, and a check can give a value that is about one minute old. **[R]**, the cause is **[I]**.
- `skip_behaviors` does not change the usage. It stops a scan of the local transcripts of the last
  seven days. **[D]**

### What the read gives

For the Enterprise account of this machine (`subscription_type: "enterprise"`,
`rate_limits_available: true`) **[R]**:

- `five_hour`, `seven_day`, `seven_day_opus`, `seven_day_sonnet`: each is `null`. `limits` is `[]`.
- `extra_usage`: `is_enabled: true`, `utilization: 100`, `spend_limit_reached: false`, with
  `monthly_limit` and `used_credits` in 1/100 USD. The amounts are not in this note.
- `spend`: `percent: 100`, `severity: "critical"`. The SDK types do not declare this field.
- **No reset time is in the read for the spend limit.**
- 33 of the 39 fields of `rate_limits` are not in the SDK types.

For a Pro or Max account, the types give **[S]**:

- A window (`five_hour`, `seven_day`, `seven_day_opus`, `seven_day_sonnet`) has `utilization` (0 to
  100), `utilization_precise` and `resets_at` (an ISO 8601 text).
- `model_scoped` is a list of weekly windows for one model, with a `display_name` such as "Fable".
- The doc comment says: "To tell whether the limit is reached, use utilization: a blocked account can
  read just under 100" in `utilization_precise`.

## Case 2: an API key, a gateway token, a token of `claude setup-token`

- **API key [R].** `rate_limits_available: false`, `rate_limits: null`, `subscription_type: null`. The
  account information has `apiKeySource: "ANTHROPIC_API_KEY"`. The key of the run was not valid: the
  read makes no call for an API key, so the answer is the same.
- **Gateway token [R].** The same answer. The account information has
  `tokenSource: "ANTHROPIC_AUTH_TOKEN"`.
- **`claude setup-token` [D] [I].** Not run. The types say that `rate_limits_available` is false for a
  token with no profile scope, and the CLI binary says that such a token has only the scope
  `user:inference`.

## Case 3: `rate_limit_event` during one real turn

- **The gateway account [R].** The turn completed (`init`, `assistant`, `result`), and no
  `rate_limit_event` came. The types say that the event is for claude.ai subscription accounts.
- **The Enterprise account [R].** One event came, 0.36 s after the prompt, before the `assistant`
  message:

```json
{
  "type": "rate_limit_event",
  "rate_limit_info": {
    "status": "rejected",
    "resetsAt": 1798761600,
    "rateLimitType": "overage",
    "overageStatus": "rejected",
    "overageResetsAt": 1798761600,
    "overageDisabledReason": "org_level_disabled_until",
    "memberSpendLimit": {},
    "isUsingOverage": false,
    "usageScopes": { "others": {} }
  }
}
```

- **The unit of `resetsAt` is seconds.** 1798761600 is 2027-01-01T00:00:00Z, the start of the next
  month. **[R]**
- `utilization` of the event is 0 to 1, and `utilization` of the read is 0 to 100. **[S]**, t3code
  `claudeUsageLimits.ts`. The real event had no `utilization`.
- `memberSpendLimit` and `usageScopes` are not in the SDK types. A strict decoder fails. **[R]**
- **How often.** The CLI sends the event only when the information changes. A recorded t3code turn has
  one event in the first turn and none in the second. **[D] [S]**

## Case 4: what a turn does at a usage limit

**The turn fails immediately. The CLI does not hold it.** **[R]**, Claude Code 2.1.351.

The sequence, with the time after the prompt:

1. 0.36 s: `rate_limit_event` with `status: "rejected"` (above).
2. 0.36 s: `assistant` with `error: "rate_limit"`, `message.model: "<synthetic>"`, and the text
   `You've hit your individual spend limit · run /usage-credits to ask your admin for a higher limit`.
   It also has `api_error: "usage_limit_reached"`, `api_error_status: 429`,
   `api_error_type: "rate_limit_error"`, and a copy of the rate limit information in
   `api_error_params.rate_limit_info`.
3. 0.37 s: `result` with `subtype: "success"`, `is_error: true`, `api_error_status: 429`,
   `api_error: "usage_limit_reached"`, `terminal_reason: "api_error"`, `total_cost_usd: 0`, and the
   same text in `result`.

After the sequence:

- With `claude -p`, the CLI ends with exit code 1. **[R]**
- With an open input stream, the process stays. When the input ends, the SDK throws from the message
  stream: `Claude Code returned an error result: You've hit your …`, with `errorClass: "error_result"`.
  An adapter must read this as the usual end after a limit stop. **[R]**
- The read after the stop gives the same values as before it. **[R]**

Which fields are in the SDK types **[S]**: `error: "rate_limit"`, `is_error`, `api_error_status`,
`terminal_reason`. The fields `api_error`, `api_error_type` and `api_error_params` are not in the
types.

The text starts with `You've hit your`, which is one of the twelve values of
`USAGE_LIMIT_ERROR_PREFIXES` that the SDK exports (marked `@alpha`). **[R] [S]**

### "Claude holds the turn" is not correct

- `docs/user/providers-claude.md` of t3code says: "Claude holds the turn until reset". **[D]**
- The CLI waits for the reset inside a request only when the variable `CLAUDE_CODE_RETRY_WATCHDOG` is
  set. t3code does not set it. **[S]**, the CLI binary and t3code.
- The t3code adapter shows a "paused" notice at the event, and then fails the turn with the class
  `usage_limit` when the `result` comes. `UsageLimitRecoveryWorker.ts` sends "Continue where you left
  off." at the reset time, only when the setting is on. **[S]**
- The setting `autoContinueAtUsageLimit` of Claude Code puts a new prompt in the queue after the
  reset. It is not known if it applies to an SDK session. **[D] [S]**

## Case 5: a short rate limit against a usage limit

| Signal                 | A short rate limit or an overload                               | A usage limit                                                            |
| ---------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `system` / `api_retry` | Yes: `attempt`, `max_retries`, `retry_delay_ms`, `error_status` | None in the real stop **[R]**                                            |
| `rate_limit_event`     | No change to `rejected`                                         | `status: "rejected"`, and no extra usage that pays                       |
| The end of the turn    | The turn continues. It fails only when the retries are used     | `result` with `is_error`, status 429, `api_error: "usage_limit_reached"` |
| The text               | `API Error: …`                                                  | Starts with a value of `USAGE_LIMIT_ERROR_PREFIXES`                      |

- `api_retry` with `error_status: 429` does not prove a usage limit. An account with a gateway gets ten
  such messages and then a failed `result` with no event and no reset time. **[S]**, the recorded
  t3code fixture `usage_limit`.
- A `rejected` event is not a limit stop when extra usage pays: `overageStatus` is `allowed` or
  `allowed_warning`, or `isUsingOverage` is true. **[S]**, t3code `ClaudeAdapterV2.ts`.

## One more fact: the end date of the sign-in

Each `result` has `credential_expires_at`. The doc comment says that it is the time when the claude.ai
sign-in ends for good. The real value was a time 14 days after the run. **[R] [D]** Thus Claude Code
reports an end date, and HA-14 applies to it. The date comes with a turn, not with a check.

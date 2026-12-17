# Codex: the limit read and the limit signal

Part of [the prototype result](./harness-limit-reads-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[D]** read in docs, **[I]** inference. The scripts are `codex-rate-limits-read.mjs` and
`codex-turn.mjs`. They start `codex app-server` and send JSON-RPC on its stdio. A line has no
`jsonrpc` field.

## Case 6: `account/rateLimits/read` on an app-server that starts no thread

The read needs `initialize` first, and no thread. It makes one `GET` to the usage address of the
ChatGPT service with the token of the sign-in, and no model call. **[R] [S]**

The step for the maintainer (a ChatGPT sign-in in a test folder) was not necessary: the folder of the
person has a ChatGPT sign-in. **[R]**

| Value                    | Result                                                                    |
| ------------------------ | ------------------------------------------------------------------------- |
| `initialize`             | 0.1 s to 0.2 s                                                            |
| One read                 | 0.4 s to 0.6 s. Each read makes a network call                            |
| The full check           | 1.3 s                                                                     |
| Memory of the app-server | 81 MB before the reads, 87 MB after them                                  |
| Notifications            | `remoteControl/status/changed` and `skills/changed`. No MCP server starts |

The answer **[R]**:

```json
{
  "ordinaryUsageAllowed": true,
  "rateLimits": {
    "limitId": "codex",
    "limitName": null,
    "normalModelSlug": null,
    "primary": { "usedPercent": 0, "windowDurationMins": 300, "resetsAt": 1797551260 },
    "secondary": { "usedPercent": 0, "windowDurationMins": 10080, "resetsAt": 1798138060 },
    "credits": { "hasCredits": true, "unlimited": false, "balance": null },
    "individualLimit": null,
    "spendControlReached": false,
    "planType": "team",
    "rateLimitReachedType": null
  },
  "rateLimitsByLimitId": { "codex": { "…": "the same snapshot" } },
  "rateLimitResetCredits": { "availableCount": 1, "credits": [{ "…": "one credit" }] },
  "accountId": "<redacted>",
  "rateLimitUpsell": null
}
```

- `primary` is the 5-hour window, and `secondary` is the weekly window. `resetsAt` is in seconds.
  **[R] [D]**
- **A window with 0 % has no fixed reset time.** The second read, one second later, gave a `resetsAt`
  that was one second later. Two reads are thus not equal as text. **[R]**
- `ordinaryUsageAllowed` is the permission of the service for the usage of the plan. The doc comment
  says: "Null means unavailable; clients must not infer recovery from percentages or reset times."
  **[R] [D]**
- A limit for one model is one more entry in `rateLimitsByLimitId`, with its own `limitId` (for
  example `codex_bengalfox`), a `limitName`, and `normalModelSlug`, which names the model. This account
  has only `codex`. **[S]**
- `rateLimitReachedType` is null, or one of `rate_limit_reached`, `workspace_owner_credits_depleted`,
  `workspace_member_credits_depleted`, `workspace_owner_usage_limit_reached`,
  `workspace_member_usage_limit_reached`. **[S]**

### The read reports limits that do not apply

The configuration of this machine selects the model provider `ramp-router`. `account/read` gives
`account: null` and `requiresOpenaiAuth: false`. The limit read still gives the windows of the ChatGPT
plan. A turn of this account does not use that plan. **[R]**

t3code reads the limits only when `requiresOpenaiAuth` is true, the account is not an API key, and the
configuration goes to OpenAI. **[S]**, `CodexProvider.ts:133-137`.

### The errors

| Account                      | `account/read`                              | `account/rateLimits/read`                                                     |
| ---------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------- |
| No sign-in (an empty folder) | `account: null`, `requiresOpenaiAuth: true` | `-32600`, `codex account authentication required to read rate limits` **[R]** |
| An API key (not valid)       | `account: { "type": "apiKey" }`             | `-32600`, `chatgpt authentication required to read rate limits` **[R]**       |
| The service call fails       |                                             | `-32603`, `failed to fetch codex rate limits: …` **[S]**                      |

Each error comes in 3 ms, with no network call. **[R]**

## Case 7: `account/rateLimits/updated` during one real turn

One notification came for one model response, at the same time as `thread/tokenUsage/updated`.
**[R]** The app-server sends it for each token count event of a thread, so an app-server with no
thread gets none. **[S]**

**With the ChatGPT sign-in** (`modelProvider: "openai"` in `thread/start`) **[R]**:

```json
{
  "rateLimits": {
    "limitId": "codex",
    "limitName": null,
    "normalModelSlug": null,
    "primary": { "usedPercent": 0, "windowDurationMins": 300, "resetsAt": 1797551353 },
    "secondary": { "usedPercent": 0, "windowDurationMins": 10080, "resetsAt": 1798138153 },
    "credits": { "hasCredits": true, "unlimited": false, "balance": null },
    "individualLimit": null,
    "spendControlReached": null,
    "planType": "team",
    "rateLimitReachedType": null
  }
}
```

- The notification has one snapshot, and no `rateLimitsByLimitId`. **[R]**
- The read after the turn gave `primary.usedPercent: 1`. The notification gave 0. **[R]**
- The snapshot can be for a limit that is not `codex`, because the app-server keeps one snapshot. A
  client must look at `limitId`. **[S]**

**With the configured model provider** (`ramp-router`) **[R]**:

```json
{
  "rateLimits": {
    "limitId": "codex",
    "primary": null,
    "secondary": null,
    "credits": null,
    "planType": null,
    "rateLimitReachedType": null
  }
}
```

A snapshot with null windows is not "0 % used". The doc comment calls the notification a "sparse
rolling rate-limit update" that a client merges into the last read. **[R] [D]**

A thread start also starts the MCP servers of the person (12 notifications) and two hooks. The check
starts none of them. **[R]**

## Case 8: the sequence at a usage limit

Not run: the account has usage. Read in the source of Codex at `30c23de`. **[S]**

1. The service answers HTTP 429 with the error type `usage_limit_reached`.
2. `account/rateLimits/updated`: the snapshot from the headers of that answer, for the limit that the
   header `x-codex-active-limit` names.
3. `thread/status/changed` with `{ "type": "systemError" }`.
4. `error` with `error.codexErrorInfo: "usageLimitExceeded"`, `willRetry: false`, and a message.
5. `turn/completed` with `turn.status: "failed"` and the same error.

- **Codex does not retry a usage limit.** The retry policy of the error is `Never`, and a test asserts
  0 retries. **[S]**
- **The error has no reset time as data.** `TurnError` has `message`, `codexErrorInfo`,
  `additionalDetails` and `misalignment`. **[S]**
- **Where the reset time is.** In the snapshot of step 2, when the headers of the answer have a reset
  for the active limit. In the text of the message: `… or try again at 3:37 PM.`, in the local time of
  the app-server, with no zone and no seconds. Four messages for a workspace have no time. **[S]**
- **The snapshot of step 2 is not sure.** It can be for a different limit with null windows, or it can
  be absent when a proxy removes the headers. t3code then makes one more read with a deadline of 10
  seconds, and then reads the time from the text. **[S]**
- `usageLimitExceeded` has two more causes with no reset time: "Quota exceeded" and "usage not
  included in the plan". **[S]**

### A short rate limit

- Codex retries it, 5 times for a stream. During a retry the client gets `error` with
  `willRetry: true` and `codexErrorInfo: { "responseStreamDisconnected": { … } }`. The cause is in
  `additionalDetails`. **[S]**
- The last error is `rateLimitExceeded`, or
  `{ "responseTooManyFailedAttempts": { "httpStatusCode": 429 } }`. **[S]**
- t3code gives the class `usage_limit` to `usageLimitExceeded`, to `rateLimitExceeded`, and to each
  last error with status 429. **[S]**

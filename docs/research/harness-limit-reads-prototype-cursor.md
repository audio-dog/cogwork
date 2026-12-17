# Cursor: the limit read and the limit signal

Part of [the prototype result](./harness-limit-reads-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[D]** read in docs, **[I]** inference. The script is `cursor-usage-read.mjs`.

## Case 9: the read of `GetCurrentPeriodUsage`

The Cursor SDK has no call for the limits of a plan. Its bundle holds the description of the dashboard
service, and no code calls it. **[S]** The read is two HTTP calls, as t3code makes them
(`packages/provider-cursor/src/server/usageLimits.ts` and `apiKey.ts`). **No process starts.**

1. `POST https://api2.cursor.sh/auth/exchange_user_api_key`, with the API key as the bearer value and
   the body `{}`. The answer has `accessToken` and `refreshToken`.
2. `POST https://api2.cursor.sh/aiserver.v1.DashboardService/GetCurrentPeriodUsage`, with the access
   token as the bearer value, the headers `connect-protocol-version: 1` and
   `x-cursor-client-type: cli`, and the body `{}`.

### With the key of the browser sign-in **[R]**

| Step          | Status | Time   |
| ------------- | ------ | ------ |
| The exchange  | 200    | 0.36 s |
| The read      | 200    | 0.29 s |
| The same read | 200    | 0.20 s |

The answer:

```json
{ "billingCycleStart": "1797533402369", "billingCycleEnd": "1797533402369", "displayThreshold": 100 }
```

- **This account gets no `planUsage`.** The start and the end of the billing cycle are the time of the
  call, in milliseconds, as text. t3code gives "unsupported" for such an answer. In Cogwork the limits
  of this account are "not known". **[R] [S]**
- For an account with a plan, the answer has `planUsage` with `totalPercentUsed`, `autoPercentUsed`
  and `apiPercentUsed`, and `billingCycleEnd` is the reset time. The sample of the t3code test is
  `billingCycleEnd: "1789876386000", planUsage: { totalPercentUsed: 72.4, autoPercentUsed: 69.5, apiPercentUsed: 100 }`.
  **[S]** No real answer with `planUsage` is known.
- The dashboard percentages include bonus usage. **[D]**, t3code.
- The key of the sign-in expires on 2027-03-09T23:25:39Z. That is 90 days after the sign-in, the
  default of the SDK. **[R] [S]**
- The access token has a short life: the SDK renews it 5 minutes before its end. A check must make the
  exchange each time and must not store the token. **[S]**

### With a pasted key

Not run with a real key: no pasted key is on this machine. A sign-in makes an API key with a name and
an end date, and it is the only credential that the SDK accepts. t3code gives the two kinds of key to
the same read. **[S] [D]** A pasted key can be the key of a team or of a service account. It is not
known if the read works for such a key.

### A failure **[R]**

| Cause                     | Answer                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| A key that is not valid   | The exchange gives HTTP 401, `{ "code": "error", "message": "Invalid User API Key" }`                           |
| A token that is not valid | The read gives HTTP 401, `code: "unauthenticated"`, with the detail `ERROR_NOT_LOGGED_IN`, `isRetryable: false` |

t3code gives "probeFailed" for each failure and for a time of more than 10 seconds, and "unsupported"
when the endpoint is not the default one. **[S]**

## Case 10: which window applies to which model

`exhaustedUsageWindow` of t3code, for the driver `cursor` **[S]**:

- A window is full when it is at 100 % or more, and its reset time is absent or in the future.
- A model id that starts with `auto`, `default`, `grok` or `composer` is a model of Cursor. It stops
  only when `autoPercentUsed` **and** `apiPercentUsed` are full.
- Each other model (Claude, GPT, Gemini) stops when `apiPercentUsed` is full. The window
  `autoPercentUsed` has no effect on it.
- `totalPercentUsed` stops no model. It is for the view only.

The three t3code tests for Cursor, and two more cases, pass on the usage state function. See
[the usage state function](./harness-limit-reads-prototype-usage-state.md).

## Case 11: the error codes of a usage limit and of a short rate limit

Not run. Read in `@cursor/sdk` 1.5.5. **[S]**

### What a failed run gives

- `run.wait()` does not throw. It resolves with `status: "error"` and `error: { message, code? }`.
- **The result of a run has no `isRetryable`,** no reset time and no retry time. `isRetryable` is only
  on an error that `agent.send()` throws, and its value is the flag `is_retryable` of the service, or
  `false`. The SDK has no rule "a rate limit is retryable, a usage limit is not".
- `code` is the name of a value of the enum `ErrorDetails.Error`. `message` is the title and the
  detail of the service, with a space between them.

### The codes

| Code                                                                                                                                                                                                                   | Meaning, from the name                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `FREE_USER_USAGE_LIMIT` (9), `PRO_USER_USAGE_LIMIT` (10)                                                                                                                                                               | The plan has no usage left            |
| `USAGE_PRICING_REQUIRED` (44), `USAGE_PRICING_REQUIRED_CHANGEABLE` (45)                                                                                                                                                | The person must turn on usage pricing |
| `FREE_USER_RATE_LIMIT_EXCEEDED` (7), `PRO_USER_RATE_LIMIT_EXCEEDED` (8), `GENERIC_RATE_LIMIT_EXCEEDED` (22), `RATE_LIMITED` (50), `RATE_LIMITED_CHANGEABLE` (51), `API_KEY_RATE_LIMIT` (34), `RESOURCE_EXHAUSTED` (41) | A rate limit                          |

- The SDK makes one class, `RateLimitError`, for the usage limit codes and the rate limit codes.
- t3code gives the class `usage_limit` to each of them, with one regular expression on `code`, to the
  error name `RateLimitError`, and to status 429. It sets no reset time. **[S]**, `CursorAgentSdk.ts`.
- No error has a reset time for a plan limit. A reset time comes only from the read (`billingCycleEnd`).

### The SDK waits out a short rate limit itself

- The agent client of the SDK retries by default: 1 s, then two times more for each attempt, 60 s at
  most. A usage limit is not retried.
- For `RATE_LIMITED` with a wait time from the service, the SDK waits, for 5 minutes at most. **The
  message stream is quiet during the wait.** Only the callback `onConnectionStateChange` gets
  `reconnecting`. A deadline for "no output" must allow for this.

### With 1.5.5, the code of a usage limit probably does not reach the caller

In 1.5.5 the agent client changes the error of the service into an error with no `code`, and the SDK
converts only a direct `ConnectError`. 1.6.0 changed this path. One t3code test has an error of this
kind with a message and no code. **[I]**, from the source of the two versions.

The prototype installed 1.6.0. No run stopped at a limit, so this is not verified.

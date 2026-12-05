## Run behaviour

**Session resume.**

- ACP: `session/load` through `modelOptions.sessionId`. It works across processes (spikes #9 and #99).
  On a load failure `@tanstack/ai-acp` starts a new session. The only signal is a changed
  `<name>.session-id` event, which the engine can compare with the requested handle.
- SDK: `Agent.resume(agentId, options)` throws `AgentNotFoundError`. `tools`, `disallowedTools`,
  `systemPrompt`, and `teamId` are not persisted. Each resume must send them again. `local.store`
  lets the caller own the agent store.

**Structured output.**

- Neither transport has a native schema option. Both keep prompt-and-parse. t3code parses JSON from
  text.

**Usage and cost.**

- ACP: none. The prompt response is `{ stopReason }`.
- SDK: `turn-ended` and the `usage` message carry input, output, cache-read, cache-write, and reasoning
  tokens. `RunResult.usage` is cumulative. `agent.getUsage()` adds `rawCostCents` and `chargedCents`.
  `usageQuality` becomes `"metered"`.
- Not a third option: t3code reads account usage from `cursor.com/api/dashboard/get-filtered-usage-events`
  with a session cookie from the keychain (`accountUsage.ts`). The endpoint is undocumented, and the
  data is per account, not per Run.

**File-change events.**

- ACP: none (`fileEventFidelity: "absent"`).
- SDK: `edit` results carry `diffString`. Shell writes report nothing.
- Both: the runtime File-diff feed (`transport.runtimeFileDiffFeed: true`) works on either transport,
  as it does for Codex. It sees shell writes too. Use it on both, and do not map SDK `edit` results.
  ACP Cursor can set it today, without this change.

**Cancellation.**

- ACP: `session/cancel`, then kill the `agent` process.
- SDK: `run.cancel()`. t3code waits 10 seconds, then finalizes the turn itself. Killing the child
  process is the backstop.

**Authentication.**

- ACP: host login (`agent login` or `CURSOR_API_KEY`). Readiness cannot see login state.
- SDK: an explicit `apiKey`, then `CURSOR_API_KEY`, then `~/.cursor/sdk/auth.json`. It does not read
  the `agent login` credential. `Cursor.auth.login()` opens a browser and mints a 90-day API key.
  `Cursor.auth.status()` gives readiness a real login state.

**Readiness and catalog.**

- ACP: `agent --version` and `agent --list-models`. `model.ts` decomposes composite model ids.
- SDK: no CLI to install. `Cursor.models.list()` returns `{ id, parameters, variants }`, which matches
  Cogwork's option axes without composite ids. t3code calls the public `/v1/me` and `/v1/models`
  endpoints, so readiness does not start the agent runtime. ADR 0024 still holds: the catalog stays
  generated and checked in.

### Known SDK failure modes from t3code

- **An error after the final message.** A retryable stream error after `turn-ended` can make the SDK
  resume from an older checkpoint and end the run with an error. t3code treats such an error as
  completed (`CURSOR_RESUME_NO_PROGRESS_MESSAGE` in `adapter.ts`).
- **Unawaited promise rejections after close.** t3code installs a process-wide `unhandledRejection`
  guard (`CursorSdk.ts`). The daemon must not. A child process contains them.
- **Sandbox support is cached per process.** A child process for each Run avoids the shared cache.
- **`~/.cursor/sandbox.json` widens writable paths** outside `settingSources`. t3code refuses a
  sandboxed run when the file exists.
- **Platform binaries.** The SDK finds `@cursor/sdk-<platform>-<arch>` (ripgrep and the sandbox
  helper, about 10 MB) by walking up `node_modules`. The desktop package must ship it.

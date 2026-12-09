# The cost

Part of [the Codex adapter on `codex app-server`](./codex-app-server-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## What Cogwork must write again

The installed `@tanstack/ai-codex` 1.3.0 has 1,757 source lines. It runs `codex exec
--experimental-json` one time for each model call, and gives the prompt on stdin [S]. Its package
exports `codexText`, `translateThreadEvents`, `toolNameForItem`, `buildPrompt`, `SESSION_ID_EVENT`,
`BRIDGED_MCP_SERVER_NAME`, `codexPlanLogin`, `CODEX_MODELS`, and `codexByok`
[S, `dist/esm/index.d.ts`].

"Uses it now" is what the Codex Harness of Cogwork does on `main`
[S, `packages/codex-cli/src` and `packages/engine/src/external-harness-runtime*.ts`].

| Part of the TanStack adapter                                                             | Source lines | Cogwork uses it now                                                                                                | On the app-server                                                                                                                                                                                           | Label    |
| ---------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| The start of the process (`buildCommand`, `spawnNdjson`, the prompt on stdin)            | about 130    | Yes, in each Run.                                                                                                  | **Write**: a connection on `sandbox.process.spawn` with JSON-RPC, and the start of the thread and the turn. About 270 lines in the probe. Each flag becomes a field of `thread/start` or `turn/start`.      | [R]      |
| The translation of the stream into events (`stream/translate.ts`, `stream/sdk-types.ts`) | 542          | Yes, in each Run.                                                                                                  | **Keep.** Import `translateThreadEvents`. **Write** a map of about 130 lines from the app-server notifications to its input. See its limits in [the wire](./codex-app-server-adapter-wire-and-versions.md). | [R]      |
| The session id and resume (`SESSION_ID_EVENT`, `buildPrompt`, `resume <id>`)             | about 80     | Yes: the resume handle.                                                                                            | **Keep** the event: the translator makes it from the Codex thread id. `thread/resume` replaces `resume <id>`.                                                                                               | [R]      |
| The instructions (the system prompts go before the prompt text)                          | about 10     | Yes: `instructionProjection: "system-prompt"`.                                                                     | **Write**, a few lines: `developerInstructions` of `thread/start` and `thread/resume`.                                                                                                                      | [R]      |
| The projection of Skills and MCP (`adapters/projection.ts`)                              | 259          | No. `satisfiedProjection()` makes the pass do nothing, and the MCP servers go through the `config` of the adapter. | **Drop.**                                                                                                                                                                                                   | [S]      |
| The policy map (`adapters/policy-map.ts`, and the flags in `buildCommand`)               | about 80     | In part. Cogwork sets `approvalPolicy: "never"`, the network flag and the writable folders itself.                 | **Write again** in Cogwork: `approvalPolicy`, `sandbox`, and the network and the writable folders as `config` keys. The network and the writable folders did not run.                                       | [R], [S] |
| Structured output (a schema file in the checkout, `--output-schema`)                     | about 25     | Yes: the Stage-result interface.                                                                                   | **Drop** the file. `outputSchema` of `turn/start` takes the schema, and the translator makes the events.                                                                                                    | [R]      |
| The bridge for Cogwork Tools (the provision, and `--config mcp_servers.tanstack…`)       | about 30     | Yes: Tools, Subagents, and `load_skill`.                                                                           | **Keep** the bridge of `@tanstack/ai-sandbox` (exported). **Write** 15 lines that give it in the `config` of the thread.                                                                                    | [R]      |
| The file diff                                                                            | none         | The engine makes it (`runtimeFileDiffFeed`).                                                                       | No change.                                                                                                                                                                                                  | [S]      |
| The journal and takeover (`journalOptionsFor`, `alignedIfAttaching`)                     | about 60     | No. The profile declares `journal: true` and `takeover: true`. No code gives durability to `withSandbox`.          | **Drop**, and set the two flags to `false`.                                                                                                                                                                 | [S]      |
| Reasoning and the model                                                                  | about 20     | Yes. Cogwork gives the effort itself.                                                                              | `model` of `thread/start`, `effort` of `turn/start`. Not run with a value.                                                                                                                                  | [S]      |
| The sign-in (`mountHostLogin`, and `env -u` for the API key variables)                   | about 40     | Yes: Host login.                                                                                                   | The probe needed no mount: the CLI used the `CODEX_HOME` of the person [R]. `mountHostLogin` is an export of `@tanstack/ai-sandbox`. What it does in the sandbox of a Run is not examined.                  | [R], [S] |
| The error of a turn                                                                      | about 30     | Yes.                                                                                                               | **Write**: `turn/completed` with the status `failed` has the message. A stream that ends with no `turn/completed` is a failed turn.                                                                         | [R]      |
| The live turn                                                                            | none         | No.                                                                                                                | **Write**, about 250 lines in the probe: the steers, the five server requests, the stop.                                                                                                                    | [R]      |

Parts of Cogwork that change [S, `packages/codex-cli/src/harness.ts`]:

- **The MCP servers.** Cogwork writes each server as `--config` texts in TOML, with a function that
  escapes a text for TOML. In the `config` of a thread, a server is one JSON object [R].
- **The bearer of an MCP server.** Cogwork gives the name of an environment variable, and puts the
  token into the environment of the process, because `codex exec` has only the command line. The
  `config` of a thread goes on stdin, so `http_headers` can hold the token [R, the bridge]. For a
  process that lives longer than a Run, the environment is the wrong place: it is set one time.
- **The hook wrapper.** Cogwork adds `--dangerously-bypass-hook-trust` to `codex exec` with a shell
  wrapper. The app-server takes the key `bypass_hook_trust: true` in the `config` of a thread
  [S, `app-server/src/config_manager.rs:713`]. Not run.
- **The readiness check.** `codex --version` and `codex login status` are two processes. The response
  of `initialize` has the version [R], and `account/read` has the sign-in [D].
- **The tests and the fake.** `fake-codex.mjs` (131 lines) prints `codex exec` events, and three test
  files check the arguments of the command. A fake for the app-server answers JSON-RPC requests.
  The Scenarios use the same fake.

**The size.** The probe is 1,022 lines with 81 comment lines. It has both process modes, and it has
no policy map, no error mapping, no readiness check, and no Effect code. An adapter for Cogwork is
about 700 to 1,000 source lines, and its tests [I]. Cogwork asks TanStack AI to export nothing: each
part that the probe keeps is an export now [R].

**One dependency stays.** Cogwork then uses `@tanstack/ai-codex` for the translator and the model
types. If a later version removes the translator, Cogwork copies it (476 lines, MIT license) [I].
The limits of the translator are a reason to write the translation in Cogwork when the chat needs
an event that the translator does not make.

## Which patches the adapter needs

| Patch                                                                                | Does the Codex adapter need it?                      | Evidence                                     |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------- |
| `@tanstack/ai` (the `LiveTurn` contract, 65 source lines)                            | Yes, for a live turn. No, for a turn with no person. | [R] 18 cases with it, 4 cases with no patch. |
| `@tanstack/ai-harness` (the session gives steers and waits to an adapter, 129 lines) | Yes, for a live turn through a session.              | [R]                                          |
| `@tanstack/ai-sandbox` (the `onStdin` option of `spawnNdjson`, 14 lines)             | **No.**                                              | [R] 18 cases on the published package.       |
| `@tanstack/ai-claude-code`                                                           | No.                                                  | It is not a part of this adapter.            |

- **No new patch, and no change to a patch.** Cogwork has no patch to `@tanstack/ai-codex` [S], and
  the adapter needs none.
- **The `@tanstack/ai-sandbox` patch has no user after the two moves.** The Claude Code adapter on
  the Claude Agent SDK does not need it, and the Codex adapter does not need it. The only code that
  uses `onStdin` is the patched `@tanstack/ai-claude-code` adapter, which the Claude Code decision
  ends. The Cursor ticket reports for Cursor.
- **The contract did not change.** The probe uses `onSteer` and `request` of `LiveTurn` as the patch
  ticket made them. The known gaps are the same: an approval wait shows as a wait of the kind
  `question`, and the contract has no field for "approve for the session" or for a reason.
- **The move does not depend on the patches.** An adapter that does not find `getLiveTurn` runs a
  turn with no person on the published packages [R]. So the build can move the Codex Harness to the
  app-server before the chat adds steer and waits.

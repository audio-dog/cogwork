# The cost

Part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The case numbers
are those of [what ran](./cursor-sdk-live-turn-proof.md).

## What the person loses

**On the SDK**, compared with the Cursor Harness of today:

| Loss                                           | Detail                                                                                                                                                                                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The sign-in of the Cursor CLI                  | The SDK needs a Cursor API key [R]. A person who signed in with `agent login` signs in a second time, or pastes a key. The key of a browser sign-in expires after 90 days [S]. See [the sign-in](./cursor-sdk-live-turn-sign-in.md). |
| A plan that the service accepts                | t3code tells the person that this provider "needs a paid plan" when the service answers `plan_required` [S, `status.ts`]. The account of the probe passed. A free account was not tested.                                            |
| The native approval prompt                     | Cogwork does not use it today: the Cursor Harness sets `permissions: "headless"` [S, `packages/cursor-acp/src/harness.ts:433`]. So a Run of today loses nothing. The chat loses an approval that is native.                          |
| A true result for a command that a steer stops | A steer stops the command that runs. The SDK reports `status: success` and `exitCode: 0` for it [R, cases 1 and 2]. The person and the agent see a success for a build or a test run that did not finish.                            |
| Disk space                                     | The SDK and its packages for one platform are 42 MB [R]. Each platform has its own package, with the sandbox helper.                                                                                                                 |

**On ACP**, compared with the SDK:

| Loss           | Detail                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Steer          | A message during a turn cancels the turn and the command that runs [R, CLI tests]. The person can stop and send. The person cannot add to the work in progress.     |
| Usage and cost | ACP reports no usage. Cogwork estimates 1 token for each 4 characters [S, `harness.ts:224`]. The SDK reports the tokens of each turn [S, `usage-types.d.ts`].       |
| Parity         | t3code has steer on this Harness, and its ACP integration for it is retired [D, `docs/user/providers-grok.md` in t3code]. The map does not permit less than t3code. |

## What Cogwork writes

- **The adapter.** The probe adapter is 583 lines with its comments. It has the steer, the cancel,
  the stream of events, the custom tool, and the hook. It has no error map, no model list, no
  readiness check, no Effect code, and no child process. An adapter for Cogwork is about 600 to 900
  source lines, and its tests [I]. The earlier research estimated 500 to 700 lines with no live turn.
- **A host for the SDK in a child process.** The local runtime of the SDK runs the agent loop and
  its tools in the process that loads the SDK [S]. The shell of the agent gets the environment of
  that process. In Cogwork, the engine starts each Harness process in the sandbox of the Run
  [S, `external-harness-runtime.ts`]. So the adapter starts a small Node.js program through
  `sandbox.process.spawn`, and that program loads the SDK. The adapter and the program exchange
  lines: the prompt, the steers, the cancel, the events, and the requests of the custom tool and the
  hook. t3code does this with a worker process: `CursorAgentSdkWorker.ts` (663 lines),
  `CursorAgentSdkWorkerProtocol.ts` (330 lines) and `CursorAgentSdkProcessRunner.ts` (1,194 lines)
  [S]. **Ran on 2026-12-15**, with a program of 247 lines: see
  [the child process](./cursor-sdk-live-turn-child-process.md).
- **The sign-in.** A browser sign-in and a pasted key, in the Credential store. See
  [the sign-in](./cursor-sdk-live-turn-sign-in.md).
- **The fake and the tests.** `fake-cursor-agent.mjs` (161 lines) speaks ACP. A fake for the SDK
  replaces the module: the probe has one, `fake-cursor-sdk.mjs` (196 lines). The Scenarios need the
  same fake in the built app.

What leaves Cogwork [S]:

- `packages/cursor-acp`: `harness.ts` (473 lines), the usage estimate, the ACP fake, and their tests.
  The model list (`model.ts`, `models.generated.ts`) changes its source: `Cursor.models.list` gives
  the models of the account.
- The dependencies `@tanstack/ai-acp` and `@agentclientprotocol/sdk`.

Cogwork does not take the driver of t3code (`adapter.ts`, 3,941 lines). The probe reads 5 kinds of
SDK update. The adapter of Cogwork decodes what the chat feature set needs, and no more (**The ask
bounds the design**).

## Which patches the adapter needs

| Patch                                                                     | Does the Cursor adapter need it?                     | Evidence                                                                                |
| ------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `@tanstack/ai` (the `LiveTurn` contract)                                  | Yes, for a live turn. No, for a turn with no person. | [R] The cases with it. A turn with no patch was not run for Cursor: see the note below. |
| `@tanstack/ai-harness` (the session gives steers and waits to an adapter) | Yes, for a live turn through a session.              | [R]                                                                                     |
| `@tanstack/ai-sandbox` (the `onStdin` option of `spawnNdjson`)            | **No.**                                              | [R, 2026-12-15] The child process ran on the published package, which has no `onStdin`. |
| `@tanstack/ai-claude-code`                                                | No.                                                  | It is not a part of this adapter.                                                       |
| A patch to `@cursor/sdk`                                                  | **No.**                                              | [R] Each case ran on the published 1.5.5.                                               |

- **No new patch, and no change to a patch.** Cogwork has no patch to `@tanstack/ai-acp` [S], so the
  move removes a dependency and no patch.
- **The contract did not change.** The probe uses `onSteer` and `request` of `LiveTurn` as the patch
  ticket made them.
- **The `@tanstack/ai-sandbox` patch has no user after the three moves.** The Claude Code note and
  the Codex note report the same for their adapters. The condition was an open stdin for the child
  process of the Cursor adapter. **Confirmed on 2026-12-15** [R]: the child process ran through
  `sandbox.process.spawn` of the published package. See
  [the child process](./cursor-sdk-live-turn-child-process.md).
- **The move does not depend on the patches.** An adapter that does not find `getLiveTurn` runs a
  turn with no person on the published packages. **Ran on 2026-12-15** [R]: five cases of the child
  process passed on the published packages with no patch.

## The patch of t3code to the SDK

t3code carries a patch to `@cursor/sdk` 1.5.5 (`patches/@cursor__sdk@1.5.5.patch`) [S]. The patch
changes minified code, so the list below is from the texts that it adds. It adds:

1. A callback that lets the host keep a shell command that the agent moves to the background.
2. Rules from the parent folders of a workspace root (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`).
3. A setting for the clone of a Plugin (`sparsePluginClones`).
4. A callback that reports the start phases (Plugins, MCP, hooks, Skills, the connection).
5. A change to `send` for an agent whose last run did not end.

It does not change the approval or the question handling: each text of that code occurs the same
number of times in the removed lines and in the added lines [S]. Cogwork needs none of the five for
the live turn. A later feature can need one of them: a command in the background is a feature of
t3code. That is a question for the chat feature set, and each one is a new patch to a closed-source
package.

## The SDK versions

- **1.5.5** is the version of each run of 2026-12-09. t3code pins it.
- **1.6.0** came out on 2026-12-12. The cases of the child process passed on it on 2026-12-15 [R].
  The cases of 2026-12-09 that the child process does not have (the hook, the sandbox, the question
  tool of the agent) did not run on it.
- **1.5.6** came out on 2026-12-08. The release-age gate of pnpm does not permit it yet. Only its
  types were read [S]:
  - No callback for an approval or a question. `answerLocalInteractionQuery` has the same parameters.
  - `outputSchema` on a send, and `structuredOutput` on the result: the service holds the final reply
    to a JSON Schema. This fits the Stage-result interface. It works with Claude, GPT and Grok models
    only.
  - `apiKey` also takes a function that gives a credential that expires.
  - More places where the SDK looks for a key by itself (`CURSOR_API_KEY_FILE`,
    `CURSOR_SERVICE_ACCOUNT_KEY`, a pod identity). Cogwork gives the key explicitly, so they have no
    effect.
- **The SDK changes fast, and its source is closed.** The earlier research counted six releases in
  two weeks. The license is "© Anysphere Inc. All rights reserved". A test that runs the fake and one
  real case on each update is the guard [I].

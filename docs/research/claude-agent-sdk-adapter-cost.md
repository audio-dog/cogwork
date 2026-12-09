# The cost

Part of [the Claude Code adapter on the Claude Agent SDK](./claude-agent-sdk-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## What Cogwork must write again

The installed `@tanstack/ai-claude-code` 1.2.0 has 2,624 source lines with the patch (2,394 without
`adapters/live-turn.ts`). The ticket says that the package exports only `claudeCodeText`,
`buildPrompt` and types. That is not correct [S, `dist/esm/index.d.ts` of the installed package]: it
also exports `translateSdkStream`, `stripMcpPrefix`, `SESSION_ID_EVENT` and
`BRIDGED_MCP_SERVER_NAME`. The translator is the largest file, and the probe uses it with no change
[R].

"Uses it now" is what the Claude Code Harness of Cogwork does on `main`
[S, `packages/claude-code/src` and `packages/engine/src/external-harness-runtime*.ts`].

| Part of the TanStack adapter                                                                 | Source lines | Cogwork uses it now                                                                                                                                                               | On the SDK route                                                                                                                                                                                     | Label                         |
| -------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| The translation of the stream into events (`stream/translate.ts`, `stream/sdk-types.ts`)     | 871          | Yes, in each Run.                                                                                                                                                                 | **Keep.** Import `translateSdkStream`. The frames of the SDK fit it with no change.                                                                                                                  | [R]                           |
| The session id and resume (`SESSION_ID_EVENT`, `buildPrompt`, `--resume`)                    | 68           | Yes: the resume handle.                                                                                                                                                           | **Keep** the event and `buildPrompt` (exported). The `resume` option replaces the flag.                                                                                                              | [R] resume, [S] `buildPrompt` |
| The projection of instructions (`--append-system-prompt`)                                    | about 10     | Yes: `instructionProjection: "system-prompt"`.                                                                                                                                    | **Write again**: the `systemPrompt` option with the preset and `append`. A few lines.                                                                                                                | [S]                           |
| The projection of Skills and MCP (`adapters/projection.ts`)                                  | 236          | No. The MCP servers go through `--mcp-config`, the instructions through the system prompt, and Skills through the Tool bridge. `satisfiedProjection()` makes the pass do nothing. | **Drop.** The `mcpServers` option replaces the inline `--mcp-config` JSON.                                                                                                                           | [S], [R] one HTTP server      |
| The policy map (`adapters/policy-map.ts`, and the permission resolver in `adapters/text.ts`) | about 160    | In part: the permission mode and the tool lists.                                                                                                                                  | **Write again** in Cogwork, about 100 lines: mode and tool lists from the Operation policy, and `canUseTool` for an `ask`. `resolveApproval` and `approvalId` are exports of `@tanstack/ai-sandbox`. | [S]                           |
| Structured output (`--json-schema`, the runner file of `adapters/claude-run-source.ts`)      | about 95     | Yes: the Stage-result interface.                                                                                                                                                  | **Drop** the runner file. The `outputFormat` option gives the object, and the translator makes the events.                                                                                           | [R]                           |
| The bridge for Cogwork Tools (the provision, and the `--mcp-config` file)                    | about 70     | Yes: Tools, Subagents, and `load_skill`.                                                                                                                                          | **Keep** the bridge of `@tanstack/ai-sandbox` (exported). **Write** about 30 lines that give it to the SDK as `mcpServers`.                                                                          | [R]                           |
| The file diff (`emitDiff`)                                                                   | about 20     | Yes: the Terminal file diff.                                                                                                                                                      | **Write again**, 20 lines. Or set `runtimeFileDiffFeed`, which the engine has, and drop it.                                                                                                          | [S]                           |
| The journal and takeover (`journalOptionsFor`, `alignedIfAttaching`, the run-scoped ids)     | about 60     | No. The profile declares `journal: true` and `takeover: true`. No code gives durability to `withSandbox`.                                                                         | **Drop**, and set the two flags to `false`.                                                                                                                                                          | [S]                           |
| Reasoning (`claudeCodeReasoning`)                                                            | about 40     | No. Cogwork gives `--effort` itself.                                                                                                                                              | The `effort` option.                                                                                                                                                                                 | [S]                           |
| The start of the process (`spawnNdjson`, with the `onStdin` patch)                           | about 40     | Yes.                                                                                                                                                                              | **Write**: `spawnClaudeCodeProcess` on `sandbox.process.spawn`, about 90 lines in the probe.                                                                                                         | [R]                           |
| The live turn (`adapters/live-turn.ts`, from the patch)                                      | 230          | Only the patch test.                                                                                                                                                              | **Write** in the adapter, about 300 lines in the probe, with the steer decision built.                                                                                                               | [R]                           |

Three parts of Cogwork become smaller:

- **The native settings.** Cogwork puts `--settings <JSON>`, `--strict-mcp-config`, `--mcp-config
  <JSON>` and `--effort` into the `claudeExecutable` text. The adapter splits that text on spaces, so
  `harness-native-arguments.ts` writes each space in the JSON as `\u0020` [S]. The `settings`,
  `strictMcpConfig`, `mcpServers` and `effort` options take the same values as objects. A deny rule
  in the `settings` object stopped a command [R].
- **The approval tool.** The patched adapter asks through an MCP tool on the HTTP bridge, with a
  timeout of one day in the MCP config. `canUseTool` is a callback in the daemon [R].
- **The bearer of the bridge.** The patched adapter writes a file in the checkout to keep the token
  off the command line, then deletes it. The SDK sends the MCP servers over stdin [R, no
  `--mcp-config` flag].

What Cogwork must carry into its adapter [S]: the two corrections that the review of the patch made
to the approval message. The message shows the full input of the tool call, and it shows a control
or format character as its code point (`approvalMessage` in `adapters/live-turn.ts`). The package
does not export that function. The probe does not have it.

**The size.** The probe is 656 lines with 67 comment lines. It has no instructions, no policy map,
no file diff, no error mapping, and no Effect code. An adapter for Cogwork is about 600 to 900 source
lines, and its tests [I]. Cogwork asks TanStack AI to export nothing: each part that the probe keeps
is an export now [R].

**One dependency stays.** Cogwork then uses `@tanstack/ai-claude-code` for three exports: the
translator, `buildPrompt`, and `claudeCodeByok`. If a later version removes the translator, Cogwork
copies it (710 lines, MIT license) [I].

## Which patches go away

| Patch                            | Lines | For an adapter on the SDK                                                                                       | Label |
| -------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------- | ----- |
| `@tanstack/ai-claude-code@1.2.0` | 925   | **Goes away.** The probe uses no patched file of the package.                                                   | [R]   |
| `@tanstack/ai-sandbox@1.7.2`     | 111   | **Goes away** for Claude Code. `sandbox.process.spawn` gives a stdin that stays open, in the published package. | [R]   |
| `@tanstack/ai@1.12.0`            | 182   | **Stays.** It is the `LiveTurn` capability.                                                                     | [R]   |
| `@tanstack/ai-harness@0.8.0`     | 468   | **Stays.** It gives the steers to the adapter and makes the request of an adapter a wait.                       | [R]   |

The proof [R]: nine cases passed on the published packages with only the last two patches. See
[what ran](./claude-agent-sdk-adapter-proof.md).

One condition for the `@tanstack/ai-sandbox` patch: the Codex probe uses `spawnNdjson` with `onStdin`
[S]. A Codex adapter that reads its lines itself from `sandbox.process.spawn` needs no patch [I].
[Prototype the Codex adapter on codex app-server with the live turn](https://github.com/audio-dog/cogwork/issues/1520)
decides that.

What changes in Cogwork with the patches:

- `live-turn-patch.test.ts` uses `claudeCodeText` and a fake `claude`. The two patches that stay
  still need a guard, so the test moves to the adapter of Cogwork.
- Step 4 of `docs/agents/dependency-updates.md` names four patches. It then names two.

## The goal: no patch, or a smaller one

The preference of the maintainer, 2026-12-09: no patch to TanStack AI is the best result. A smaller
patch, and thus a smaller pull request, is also a win.

A patch holds the source change and the same change in the built files. The source lines are the
size of what a pull request must carry, with no tests and no docs [S, `patches/`].

| Patch                      | Source lines added | After the Claude Code decision |
| -------------------------- | ------------------ | ------------------------------ |
| `@tanstack/ai-claude-code` | 310                | Goes away.                     |
| `@tanstack/ai-sandbox`     | 14                 | Goes away for Claude Code.     |
| `@tanstack/ai-harness`     | 129                | Stays.                         |
| `@tanstack/ai`             | 65                 | Stays.                         |

What Cogwork needs from TanStack AI drops from 518 source lines to 194.

**The Codex part can change this.** Cogwork has no patch to `@tanstack/ai-codex` or `@tanstack/ai-acp`
[S]. Codex probably moves to `codex app-server`, in an adapter that Cogwork owns. If that adapter
reads its lines from `sandbox.process.spawn`, the `@tanstack/ai-sandbox` patch goes away for each
Harness [I]. Each transport ticket must report which patches its adapter needs.

**Can the two patches that stay go away?** Not tested.

- `@tanstack/ai`: `createCapability` is a public export, so the contract could be in Cogwork code
  [S]. But the `@tanstack/ai-harness` patch imports the contract from this patch [S].
- `@tanstack/ai-harness`: 103 of its 129 lines are one middleware and one method in
  `session/turn-parts.ts`. They use parts of the session that are not public: the steer queue, the
  `ask` call that opens a wait, and the commit that records a join. The public session has no call
  that opens a wait [S].
- The route with no patch [I]: Cogwork keeps the steers and the waits of a live turn in its own
  layer, and gives them to its own adapter through a capability that it defines. The cost: Cogwork
  then owns a part of a session layer, which the map direction gives to `@tanstack/ai-harness`.
- A third result [I]: TanStack AI merges the 194 lines. Then Cogwork has no patch.

[Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696)
owns this decision.

## What is left of the contribution to TanStack AI

1. **What Cogwork runs.** The `LiveTurn` capability (`004ff1f38`) and the session part of
   `@tanstack/ai-harness` (`e49db94b2`, and the correction `b85469944`).
2. **What Cogwork does not run after the move.** The live turn of `@tanstack/ai-claude-code`
   (`328679000`, and the corrections `02e538b98` and `af0ff0c4d`) and the `onStdin` option
   (`d9a4ba13a`). They are still the adapter that shows the contract in the repository of TanStack AI,
   with its tests. A contract with no adapter is hard to review [I]. But Cogwork then gives code
   that it does not run, and that code counts a steer as delivered at the write.
   [Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696)
   decides: keep these commits in the pull request, or leave them out.
3. **What this probe adds to the list of known gaps.** See
   [the results for other tickets](./claude-agent-sdk-adapter-decision.md).

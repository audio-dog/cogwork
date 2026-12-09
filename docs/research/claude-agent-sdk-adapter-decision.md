# The decision, and the results for other tickets

Part of [the Claude Code adapter on the Claude Agent SDK](./claude-agent-sdk-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The names in bold
are heuristics of `docs/agents/technical-disposition.md`.

## The options

| Option                                                            | What Cogwork carries                                                        | The steer decision                                                        |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| A. Keep the TanStack adapter and its patch.                       | Four patches. Each change of the Claude Code protocol is a patch change.    | A patch change: the uuid, the priority, the lifecycle frames, the cancel. |
| B. An adapter that Cogwork owns, which talks to the CLI directly. | Two patches, the adapter, and a client for the control requests of the CLI. | In the adapter.                                                           |
| C. An adapter that Cogwork owns, on the Claude Agent SDK.         | Two patches, the adapter, and one dependency of Anthropic.                  | In the adapter. Built in the probe [R].                                   |

## The decision

**The Claude Code Harness moves to option C.** The technical decision had one condition:
[the sign-in question](./claude-agent-sdk-adapter-sign-in-and-terms.md), which was for the maintainer.
The maintainer answered it on 2026-12-09: Cogwork builds on the SDK and keeps Host login. Option B is
what remains if the terms of Anthropic change: the wire is the same, so the adapter changes its
client and not its shape [R]. Option A ends.

Why not option A:

- The [rules for a later change to the patches](https://github.com/audio-dog/cogwork/issues/1519#issuecomment-7563858615)
  ask: "Is there no seam?" Seam 3 is "an adapter or a transport that Cogwork owns". The probe is that
  seam, and it passed [R]. So the changes that the steer decision needs do not pass the test for a
  patch change.
- The patch that goes away is the largest one: 925 lines [S].

Why option C and not option B:

- **Prior art is a fact, not a decision.** The SDK and a program with no SDK use one wire, and the
  CLI gives the two the same frames [R]. So the two options differ only in who writes the client for
  that wire. On option B Cogwork writes it, and follows a CLI that gets a release on most days
  [S, npm].
- **Record the strength of a borrow.** This is a borrow, not a standard: there is no specification of
  the wire to link. It has two supports. The vendor documents the SDK as the way to "embed Claude
  Code's agent in your own Python or TypeScript application" [D]. The reference, t3code, builds on it
  [S].
- **Take the shape that survives the turn you can see coming.** The chat needs plan mode, a model
  change during a session, background work, and a fork of a session
  ([Grill: Harness interaction](https://github.com/audio-dog/cogwork/issues/1526)). Each is in the
  SDK: the methods `setPermissionMode`, `setModel` and `backgroundTasks`, and the function
  `forkSession` [S]. On option B each is one more control request that Cogwork writes and tests.
  Nothing is released, so Cogwork takes the clean shape.
- **Complexity is earned by depth.** The callers get simpler. The JSON workaround of
  `harness-native-arguments.ts`, the runner file for the schema, the MCP config file, and the approval
  tool on the HTTP bridge go away [R].

The costs of option C that the build must accept:

1. **The CLI range rises.** With the SDK, Cogwork supports Claude Code 2.1.326 or newer. That is the
   first version that takes the MCP servers over stdin, and a Run with a Tool, a Skill, a Subagent
   or an MCP server has such a server [S], [R]. The other choice is `mcpServersDelivery: "argv"`, which puts each bearer on the command
   line. **Weigh the cost at scale, the benefit at the margin:** the low end of the range gets no
   native Sandbox policy now [S], and a CLI that updates itself is not there. The adapter reads the
   capability list of the `init` frame, and does not call `onSteer` when `msg_lifecycle_v1` is absent.
   Then the session keeps its steers, and no Harness shows a mode that it does not have.
2. **Two calls are not in the types of the SDK**: `cancelAsyncMessage` and `interrupt({ cancelQueued
   })` [S]. **Declared is not reachable** applies the other way here: they are reachable and not
   declared. The two are plain control requests of the CLI [R for the first], so a version of the SDK
   that removes them does not remove the behaviour. The test with a fake CLI must cover the two.
3. **The SDK version is pinned, and the CLI is not.** An older SDK with a newer CLI passed [R, one
   pair]. An update of the SDK is a dependency update with a run of the real cases.
4. **The package.** 5.3 MB, with the eight binary packages removed in `pnpm-workspace.yaml`, as t3code
   does [S].
5. **Explicit over ambient.** The adapter sets the `env` option. The default gives `process.env` of
   the daemon to the CLI [S]. The adapter gives the path of the CLI, and does not use the binary of
   the SDK.

What this decision does not decide (**The ask bounds the design**): one process for each model call
or one for each session, and the place of the Codex and Cursor adapters.

## Results for other tickets

**For [Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696):**

1. Two patches go away for Claude Code. The ticket must decide if the Claude Code commits stay in the
   pull request. See [the cost](./claude-agent-sdk-adapter-cost.md).
2. **A steer cannot be taken back while the adapter delivers it.** When `deliver` resolves at the
   moment the CLI takes the steer, the session holds the steer for all of that time. `cancelInput`
   then answers `rejected: not_waiting` [R, case 11], [S, `takeWaiting` in `session/inputs.ts`]. The
   contract has no call that tells the adapter to remove the steer, and the CLI can remove it
   (`cancelAsyncMessage`) [R]. A `signal` on the steer of `deliver` is one possible shape [I]. This
   is a change to the contract, so it can pass question 1 of the patch rules. Make it only when a
   build ticket needs it.
3. The approval wait still shows as a wait of the kind `question` [R, cases 3 and 13].
4. **Not a part of the live turn:** `wait()` of the local-process sandbox gives exit code 0 for a
   process that a signal stopped [S], [R]. It is a candidate for an issue in `TanStack/ai`.

**For [Grill: Harness interaction](https://github.com/audio-dog/cogwork/issues/1526):**

1. **A stop and a steer.** The decision on steer delivery says: "A stop by the person cancels the
   steer." The CLI part works: the adapter stops with `interrupt({ cancelQueued: true })`, and the
   CLI does not run the steer [R, case 10]. A plain `interrupt()` leaves the steer, and the CLI then
   runs it [R]. But `@tanstack/ai-harness` keeps a steer whose `deliver` rejected, and after the stop
   it runs that steer as a new turn [R, case 10]. To cancel the steer, the layer of Cogwork above the
   session must take the waiting steers out when the person stops the turn. What the person sees
   then is a product question.
2. **The failed turn and the steer.** When the CLI fails before it takes the steer, the session runs
   the steer as the next turn, in a new process that resumes the Claude session [R, case 8]. In each
   run the agent then did the work of the failed turn again (`sleep 12`) before it answered the
   steer [R].
3. **One process for each model call.** The probe starts a process for each model call and resumes
   the session. The start takes 2.3 s to 2.9 s [R]. t3code keeps one process for a thread [S]. The
   adapter interface of TanStack AI has no state between calls.
4. **The capabilities of a CLI** are a list in its `init` frame [R]. An adapter can declare steer from
   that list.
5. **A late steer and the transcript.** After a steer that came after the reply, the turn text has
   the two replies, and the transcript of the session has only the second reply in its assistant
   message [R, case 2]. This note did not compare it with the CLI route.

**For the map item "Approval and run-once for a Cogwork Tool that a CLI calls":** on the SDK route the
CLI asks `canUseTool` before a bridged Tool when no allow rule covers it. The callback gets
`mcpServer: { name: "tanstack", source: "dynamic" }`, and the host ran the Tool only after the answer
[R, case 13]. So the callback is one place for that approval: it runs before the bridge gets the
call. Run-once is not tested.

**For [Prototype the Codex adapter on codex app-server with the live turn](https://github.com/audio-dog/cogwork/issues/1520):**
`sandbox.process.spawn` of the published `@tanstack/ai-sandbox` gives a stdin that stays open [R]. An
adapter that reads its lines itself needs no `onStdin` patch [I]. It must not read a failure from the
exit code of the sandbox.

## Not verified

- A real turn on Claude Code 2.1.83. The run used an empty configuration folder, so it had no login.
  An old CLI on the real folder can change the sign-in state of the person, and this work did not
  take that risk.
- The first CLI version that writes `command_lifecycle` frames.
- A CLI newer than 2.1.337, and a steer on a CLI that has no `msg_lifecycle_v1`.
- The native Sandbox settings (`sandbox.enabled`, the network list) through the `settings` object.
  One deny rule ran. `autoAllowBashIfSandboxed` with `canUseTool` did not run.
- The MCP bearer as an environment reference (`${NAME}`) in a `mcpServers` entry.
- What the SDK code does in the daemon process apart from the transport to the CLI: network calls,
  files, telemetry. t3code runs some SDK calls in a worker process [S].
- The modes Anthropic BYOK and Ramp Router on the SDK route. Each case here used Host login.
- Images in a steer, more than one question in one request, plan mode, and Subagents.
- A host stop during a wait, and a daemon restart.
- Windows, Docker, and other sandbox providers. The probe quotes a command line for a POSIX shell.
- The Scenario with the fake Harness CLIs. An adapter on the SDK needs a fake `claude` that speaks the
  control requests of the SDK.

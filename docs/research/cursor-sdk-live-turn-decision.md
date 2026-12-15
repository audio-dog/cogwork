# The decision

Part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The heuristics
are from `docs/agents/technical-disposition.md`. The case numbers are those of
[what ran](./cursor-sdk-live-turn-proof.md).

## The decision

1. **The Cursor Harness moves to an adapter that Cogwork owns, on the local runtime of
   `@cursor/sdk`.** The same `LiveTurn` capability, with no change, gives steer, a question, and an
   approval wait [R].
2. **`packages/cursor-acp` and the dependency on `@tanstack/ai-acp` go.** Nothing is released, so
   Cogwork keeps no second transport and no compatibility code.
3. **The first build gives steer, cancel, and a question.** The question is a Tool that Cogwork gives
   to the agent, because the agent has no question tool on this transport [R].
4. **The approval wait through a hook is not in the first build.** It works [R]. It needs a file in
   the working folder of the agent, and t3code has no approvals on this Harness. The permission
   modes of Cursor are a question for
   [Grill: the sandbox and the permission modes, as t3code has them](https://github.com/audio-dog/cogwork/issues/1689).
5. **No patch changes, and no new patch.** The adapter needs the `@tanstack/ai` and
   `@tanstack/ai-harness` patches only for a live turn [R]. It needs no patch to `@cursor/sdk` [R].

These are technical decisions, made by an agent. The maintainer reviews them. The sign-in is not one
of them: the maintainer decided it on 2026-12-09. See [the sign-in](./cursor-sdk-live-turn-sign-in.md).

## The transport

| Option                                                      | Result                                                                                                                                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Stay on ACP, through `@tanstack/ai-acp`                  | No steer: a second prompt cancels the turn and the command [R, CLI tests]. No tool or hook of Cogwork can add a steer.                                                              |
| B. The print mode of the CLI (`agent -p`)                   | It has an output format `stream-json` and no option for an input stream [R, `agent --help`, CLI 2026.12.01]. No input after the prompt.                                             |
| C. The two transports: ACP for approvals, the SDK for steer | Two adapters, two sign-ins, two fakes, and two sets of tests for one Harness. A thread cannot have the two in one turn.                                                             |
| D. An adapter that Cogwork owns, on `@cursor/sdk`           | **Chosen.** 17 cases passed, with no new patch [R]. Steer and cancel are native. A question and an approval wait come from a custom tool and a hook, on the unchanged contract [R]. |

- **The rule of the map decides between A and D.** "When t3code has a feature on a Harness, Cogwork
  does not remove that feature for that Harness." t3code has steer on this Harness [S, its capability
  table]. ACP cannot give it.
- **t3code is the prior art.** It drives this Harness through the SDK, and its ACP integration for
  it is retired [D, `docs/user/providers-grok.md` in t3code]. The strength of the borrow is **a
  borrow**: one application chose the SDK. The runs of this ticket are the evidence, not the choice
  of t3code (**Prior art is a fact, not a decision**).
- **The capability table of t3code is not the limit of the SDK.** t3code declares no approvals and
  no questions, and that is correct for the callbacks of the SDK. A custom tool and a hook give the
  two waits [R]. The table records what t3code built, not what the SDK can do.
- **The earlier research** (`cursor-acp-versus-cursor-sdk.md`, 2026-11-05) recommended the SDK for
  usage numbers, a tool allow list, and members with no files in the worktree, on the condition of
  three probes. This ticket did not run those probes. The steer decides the transport without them.
  Two of them stay open for the build: Skills through `local.dirs`, and a Read only profile through
  `disallowedTools`.

## What the adapter needs to fit the live-turn capability

| Part of the contract            | On the SDK                                                                                                                                                                                     | Evidence           |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `onSteer(deliver)`              | `run.steer(text)`. `deliver` resolves on `complete_delivered`. It rejects on `revert_to_followup`: the layer above keeps the steer and sends it as the next turn.                              | [R], [R, stand-in] |
| A steer that is not text        | `deliver` rejects. `run.steer` takes text only [S]. t3code starts the run again for a steer with an attachment [D].                                                                            | [S]                |
| A steer that the service queues | `run.steer` can answer `{ outcome: "queued" }`: the service made a follow-up run [S]. The contract has no word for that. The probe resolves `deliver`, so that the text does not go two times. | [S]                |
| The abort signal                | `run.cancel()`. The adapter then gives an interrupted result for each tool call that is open.                                                                                                  | [R]                |
| `request`, a question           | A Tool of Cogwork, given to the SDK as a custom tool. Its callback calls `request` and returns the answer.                                                                                     | [R]                |
| `request`, an approval          | Not in the first build. The route that ran: a hook process that waits for the adapter.                                                                                                         | [R]                |
| A turn with no person           | With no live turn, the custom tool answers "no person is available", and the hook answers `deny` at once.                                                                                      | [S, the probe]     |

Three more things that the adapter needs:

- **A child process that the sandbox starts.** The SDK runs the agent loop in the process that loads
  it. See [the cost](./cursor-sdk-live-turn-cost.md). The requests of the custom tool go from the
  child to the adapter, and the answers go back. **Ran on 2026-12-15**: see
  [the child process](./cursor-sdk-live-turn-child-process.md).
- **A mark for a tool call that a steer stopped.** The SDK reports it as a success with exit code 0
  [R, cases 1 and 2]. The adapter knows when it gave each steer. Without a mark, the chat shows a
  success for a command that did not finish. The rule for the mark is not designed here.
- **The key as an option.** See [the sign-in](./cursor-sdk-live-turn-sign-in.md).

The SDK agent is state of the process and of its store. A wait of a custom tool or of a hook lives in
the process. So the question of
[Grill: the owner of a Harness process that lives longer than one turn](https://github.com/audio-dog/cogwork/issues/1698)
applies to Cursor as it applies to Codex and Claude Code.

## Results for other tickets

**[Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696).**

- The Cursor test makes no change to the contents of the patches.
- The place of the Cursor work is Cogwork only. It adds nothing to the pull request.
- The Cursor adapter does not need the `onStdin` option of the `@tanstack/ai-sandbox` patch. The
  condition, the child process through `sandbox.process.spawn`, is proven [R, 2026-12-15]. After the
  three moves, Cogwork has no user of the option.
- The gap "an approval wait shows as a wait of the kind `question`" shows on Cursor also [R].
- A new gap: the contract has no word for a steer that the service takes as a follow-up run
  (`queued`) [S].

**[Grill: Harness interaction](https://github.com/audio-dog/cogwork/issues/1526).**

1. A steer joins a Cursor turn during a command and during the answer of the model [R].
2. A steer **stops** the command that runs [R]. On Codex, the steer waits until the command ends.
   The person sees a different effect of the same action on two Harnesses.
3. The stopped command shows as a success [R].
4. A steer is text only [S].
5. A stop ends the run in about 30 ms, also during a wait [R].
6. A question works on each of the three Harnesses. On Cursor it is a Tool of Cogwork, so the agent
   sees a tool with the name and the description that Cogwork gives [R].
7. The SDK can refuse a steer near the end of a run (`revert_to_followup`) [S]. Then the steer is the
   next turn. Not seen in a real run.

**[Grill: the sandbox and the permission modes, as t3code has them](https://github.com/audio-dog/cogwork/issues/1689).**

- On the SDK, Cursor has no "ask the person" mode by itself. The modes are: no sandbox (each tool call
  runs), a sandbox (the system blocks, with no question), and Auto-review (a classifier of Cursor
  decides) [S, R for the first two]. t3code maps its modes to these [D].
- The sandbox permitted a write to `/private/tmp` and blocked a write below the home folder [R].
- An approval wait is possible through a hook [R]. Its costs: a file in the working folder, a map
  from hook inputs to what the person approves, and the Skills that `settingSources: ["project"]`
  loads. See [a wait for a person](./cursor-sdk-live-turn-waits.md).

**[Grill: Tools, and what replaces Output actions](https://github.com/audio-dog/cogwork/issues/1527).**
"Ask the person" is a Tool that Cogwork needs for Cursor. The SDK takes a Tool as a callback in the
host process (`customTools`), or as an MCP server (`mcpServers`) [S]. The types say that a custom tool
never asks for an approval. The two routes ran on 2026-12-15 [R]. With the sandbox of the SDK on, the
SDK refused each call to the MCP server, and the custom tool ran. See
[the child process](./cursor-sdk-live-turn-child-process.md).

**[Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).**
The 17 cases are a start for Cursor. The fake for this Harness replaces a module, not a CLI on `PATH`.

## Not verified

- The first two items of this list ran on 2026-12-15, in the ticket
  [Prototype the Cursor SDK in a child process that the sandbox starts](https://github.com/audio-dog/cogwork/issues/1705):
  the SDK in a child process that the sandbox starts, and a Cogwork Tool on the SDK. See
  [the child process](./cursor-sdk-live-turn-child-process.md), which has its own list of what is not
  verified.
- **Instructions, Skills, Subagents, structured output, and the model list on the SDK.** The earlier
  research read them in the types. No case of this ticket used them.
- **A steer that the service does not deliver, a steer during a wait, and many steers.**
- **The default time limit of a hook, a hook that fails, and a hook for a tool call of a Subagent or
  of an MCP server.**
- **The source of the 114 Skills** that the SDK loaded with `settingSources: ["project"]`.
- **What a daemon restart does to a run.** A resume in a new process (`Agent.resume`) ran on
  2026-12-15.
- **Windows and Linux.** `@cursor/sdk` 1.6.0 ran on 2026-12-15, for the cases of the child process.
- **A free Cursor account.**

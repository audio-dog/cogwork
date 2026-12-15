# The Cursor Harness on `@cursor/sdk`: live-turn test and transport decision

Date: 2026-12-09. Ticket:
[Test steer and questions through @cursor/sdk, then decide the Cursor move](https://github.com/audio-dog/cogwork/issues/1521).

Addition of 2026-12-15, from the ticket
[Prototype the Cursor SDK in a child process that the sandbox starts](https://github.com/audio-dog/cogwork/issues/1705):
the part [the child process](./cursor-sdk-live-turn-child-process.md), and a dated line in each part
that it changes.

**Question.** Does `@cursor/sdk` give steer and questions from the agent, and does the Cursor Harness
move from ACP to the SDK? ACP gave an approval wait and no steer. The Cursor driver of t3code, on
the SDK, declares steer and no approvals and no questions. Can one transport give both, and what does
the person lose on each?

**Answer.** Yes, the SDK gives all three. One probe adapter, outside the TanStack AI packages, on the
unchanged `LiveTurn` capability, passed each case against the real Cursor service through
`@cursor/sdk` 1.5.5.

- 17 real cases passed on the packages of the patch branch. The three main cases (steer, question,
  approval) passed again on the patched packages that Cogwork installs.
- **Steer is native.** `run.steer(text)` answers `complete_delivered` for a local run. The steer
  joins the running turn: 1 SDK run, 1 model call. A steer stops a shell command that runs, and the
  SDK reports that tool call as a success with exit code 0.
- **Cancel is fast.** The SDK run ended 31 ms after `run.cancel()`, and the shell command was stopped.
- **The SDK has no callback for an approval or a question, and the agent has no question tool.** But
  two parts of the SDK can keep a turn open for a person. A custom tool gives a question. A hook
  gives an approval wait. Each one passed on the unchanged contract. An approval wait of 330 seconds
  passed.
- **ACP cannot give a steer.** A second prompt cancels the turn (the CLI tests of 2026-12-03). The
  installed CLI is the version of that test.
- **The hook has a cost.** The SDK reads a project hook only from `.cursor/hooks.json` in the working
  folder of the agent. A hook file in a second folder had no effect.
- **The SDK does not use the sign-in of the Cursor CLI.** It needs a Cursor API key.
- **The SDK runs in a child process that the sandbox starts** (2026-12-15). The adapter starts a small
  program with `sandbox.process.spawn`, and the program loads the SDK. The steer, the cancel, a
  question, a second turn and a Cogwork Tool passed across the process boundary, on `@cursor/sdk`
  1.5.5 and 1.6.0. The sandbox sets the working folder and the environment of the child, and the API
  key goes to the child as an option on stdin. A kill of the child does not stop the command of the
  agent, and with the sandbox of the SDK on, the SDK refuses a call to an MCP server.

**Decision.** The Cursor Harness moves to an adapter that Cogwork owns, on `@cursor/sdk`.
`packages/cursor-acp` and the dependency on `@tanstack/ai-acp` go. The first build gives steer, cancel
and a question. The approval wait through a hook is possible, and it is not in the first build: t3code
has no approvals on this Harness, and the place of the hook file is not solved. The move needs no
change to a patch and no new patch. See [the decision](./cursor-sdk-live-turn-decision.md).

**The answer of the maintainer, 2026-12-09.** The Cursor credential works as in t3code: a person
signs in through the browser, or pastes a Cursor API key. See
[the sign-in](./cursor-sdk-live-turn-sign-in.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. "Real" means the
real Cursor service through the SDK, with a Cursor account of the maintainer and the default model of
that account.

## Parts

- [What ran](./cursor-sdk-live-turn-proof.md): the cases, the packages, and where the probe is.
- [A wait for a person](./cursor-sdk-live-turn-waits.md): what the SDK does itself, the question
  through a custom tool, the approval through a hook, and the two transports side by side.
- [The cost](./cursor-sdk-live-turn-cost.md): what the person loses on each transport, what Cogwork
  writes, which patches the adapter needs, and the SDK versions.
- [The sign-in](./cursor-sdk-live-turn-sign-in.md): what t3code does, the answer of the maintainer,
  and what it means for the authentication modes of Cogwork.
- [The decision](./cursor-sdk-live-turn-decision.md): the transport, what the adapter needs to fit
  the live-turn capability, the results for other tickets, and what is not verified.
- [The child process](./cursor-sdk-live-turn-child-process.md): the SDK in a program that the sandbox
  starts, the lines between the adapter and the program, the environment of the shell of the agent,
  the two routes for a Cogwork Tool, how the child ends, and the patches.

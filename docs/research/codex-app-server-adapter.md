# The Codex adapter on `codex app-server`: prototype result

Date: 2026-12-09. Ticket:
[Prototype the Codex adapter on codex app-server with the live turn](https://github.com/audio-dog/cogwork/issues/1520).

**Question.** Does the same live-turn capability give steer, an approval wait, and a question on
Codex through `codex app-server`? A comment on the ticket adds a second question: one process for
each turn with `thread/resume`, or one process that lives longer than a turn?

**Answer.** Yes. One probe adapter, outside the TanStack AI packages, on the unchanged `LiveTurn`
capability, passed each case against the real `codex app-server` (codex-cli 0.175.0).

- 19 cases passed through the patched packages that Cogwork installs. They include the five cases of
  the Claude Code prototype, a question, two questions in one request, an approval of a bridged Tool,
  structured output, and the two cases of the steer decision that Codex can have.
- The adapter reads the lines of the app-server from `sandbox.process.spawn`. It does not use
  `spawnNdjson`, so it does not use the `onStdin` option of the `@tanstack/ai-sandbox` patch.
- 18 cases passed on the published packages with only the `@tanstack/ai` and `@tanstack/ai-harness`
  patches. The four cases with no live turn passed on the published packages with no patch.
- A steer is delivered when Codex takes it: `turn/steer` carries an id, and Codex returns that id on
  the user message that it records. In one run, Codex accepted the steer after 7.2 s and recorded it
  after 16.4 s, when the command ended.
- The two process lifetimes work on the same contract. A second turn in a new process, with
  `thread/resume`, started in 244 ms to 556 ms. Three things are state of the process and end with
  it: the answer "approve for the session", a command that the agent leaves in the background, and
  (read in the t3code source) Subagents.
- The translator that `@tanstack/ai-codex` exports fits the app-server, through a map of about 130
  lines.

**Decision.** The Codex Harness moves to an adapter that Cogwork owns, on `codex app-server`. The
adapter runs a turn on a connection that an owner gives it. The owner decides how long the process
lives: one turn for a Run of today, and the life of a thread for the chat. The move needs no change
to a patch and no new patch. See [the decision](./codex-app-server-adapter-decision.md).

**The answer of the maintainer, 2026-12-09.** Host login stays the mode of the Codex Harness on the
app-server, as t3code does for the installed Codex. Cogwork is a local application. OpenAI writes
that "app-server authentication has never been permitted for commercial or hosted services", and
that a local or open-source application can continue to use it. See
[sign-in and terms](./codex-app-server-adapter-sign-in-and-terms.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. "Real" means the
real CLI with the Codex configuration of this machine: the model `gpt-6.2-sol` from the model
provider `ramp-router`.

## Parts

- [What ran](./codex-app-server-adapter-proof.md): the cases, the packages, and where the probe is.
- [The wire and the versions](./codex-app-server-adapter-wire-and-versions.md): the requests of a
  turn, how Codex confirms a steer, the approvals, the questions, and the CLI versions.
- [The cost](./codex-app-server-adapter-cost.md): what Cogwork writes again, and which patches the
  adapter needs.
- [Sign-in and terms](./codex-app-server-adapter-sign-in-and-terms.md): the text of OpenAI, what
  t3code does, and the question for the maintainer.
- [The decision](./codex-app-server-adapter-decision.md): the process lifetime, the reasons, the
  results for other tickets, and what is not verified.

# The decision

Part of [the Codex adapter on `codex app-server`](./codex-app-server-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs on 2026-12-09, **[I]** inference.
The heuristics are from `docs/agents/technical-disposition.md`.

## The decision

1. **The Codex Harness moves to an adapter that Cogwork owns, on `codex app-server`.** The same
   `LiveTurn` capability, with no change, gives steer, an approval wait and a question [R].
2. **The adapter runs one turn on a connection that an owner gives it.** A connection is one
   app-server process with its JSON-RPC. The adapter does not decide how long the process lives.
3. **The owner decides the lifetime.** For a Run of today, the owner starts a process for the turn
   and stops it at the end: this is what `codex exec` does now. For the chat, the process lives as
   long as the thread is in use.
4. **No patch changes, and no new patch.** The adapter needs the `@tanstack/ai` and
   `@tanstack/ai-harness` patches only for a live turn [R].

These are technical decisions, made by an agent. The maintainer reviews them. The sign-in question
is not one of them. The maintainer answered it on 2026-12-09: Host login stays the mode of the Codex
Harness. See [sign-in and terms](./codex-app-server-adapter-sign-in-and-terms.md).

## The transport

| Option                                                 | Result                                                                                                                              |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| A. Stay on `codex exec`, through `@tanstack/ai-codex`  | `codex exec` takes no input after the prompt [R in the CLI tests]. No steer and no wait are possible.                               |
| B. The Codex SDK of OpenAI                             | It starts `codex exec --experimental-json` [S, `.repos/codex/sdk/typescript/src/exec.ts:95`]. The same limit.                       |
| C. Change `@tanstack/ai-codex` to speak the app-server | A new patch of the size of an adapter. It fails the test for a patch change: an adapter that Cogwork owns is a seam that works [R]. |
| D. An adapter that Cogwork owns, on `codex app-server` | **Chosen.** 19 cases passed, with no new patch [R].                                                                                 |

- OpenAI makes the app-server for this use: "Use it when you want a deep integration inside your
  own product: authentication, conversation history, approvals, and streamed agent events" [D].
- The same page says: "If you are automating jobs or running Codex in CI, use the Codex SDK
  instead" [D]. A Run of a Workflow is such a job. Cogwork uses the app-server for it also, for two
  reasons. A Run and a chat thread are probably one thing (the direction of the map), and two
  transports for one Harness double the adapter, the fake and the tests. The cases with no person
  passed on the app-server: a Tool, structured output, instructions, and an approval that the
  adapter declines [R].
- t3code is the prior art: it drives each Codex thread through the app-server. It uses `codex exec`
  only to make a short text with no thread [S, `apps/server/src/textGeneration/CodexTextGeneration.ts`].
  The strength of the borrow is **a convergence**: OpenAI documents the protocol, t3code uses it,
  and the probe ran it.
- Cogwork does not take the client of t3code (`packages/effect-codex-app-server`: 1,878 lines, and
  57,799 lines that a script generates from the Codex source [S]). The probe reads about 15 kinds
  of message. An adapter of Cogwork decodes those with Effect Schema, and passes the others
  (**The ask bounds the design**). The CLI writes its protocol as JSON Schema and as TypeScript
  (`codex app-server generate-json-schema`, `generate-ts`) [R], so a test can compare the schema of
  the installed CLI with what the adapter reads.

## The process lifetime

The comment on the ticket asks: one process for each turn with `thread/resume`, or one process that
lives longer?

**The two work on the same contract** [R, [the two process modes](./codex-app-server-adapter-proof.md)].

|                             | One process for each turn                                                                                                                            | One process for the thread                                                                                                        |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| The cost of a later turn    | 244 ms to 556 ms: the process, `initialize`, `thread/resume` [R].                                                                                    | About 15 ms [R].                                                                                                                  |
| "Approve for the session"   | Lost at the end of the turn [R].                                                                                                                     | Kept [R].                                                                                                                         |
| A command in the background | Ends with the turn [R].                                                                                                                              | Runs on, and ends with the process [R].                                                                                           |
| Subagents of Codex          | End with the process [S, t3code: "Exec sessions, background terminals and subagents all live in the app-server process"].                            | Kept [S].                                                                                                                         |
| The Tool bridge             | One for each turn, as now [R].                                                                                                                       | The MCP servers are set when the process loads the thread. The bridge of today has a new address for each `chat()` call. Not run. |
| What owns the process       | The adapter call. Nothing lives after it.                                                                                                            | A component that lives longer than a `chat()` call. In the probe: the adapter object, in a `@tanstack/ai-harness` session [R].    |
| The engine of today         | Fits. The engine makes a new adapter and a new sandbox for each Run, and destroys the sandbox at the end [S, `external-harness-runtime.ts:301-307`]. | Does not fit: the process is a child of the sandbox of one Run.                                                                   |

**What the chat needs.** The map has the rule: when t3code has a feature on a Harness, Cogwork does
not remove that feature for that Harness. t3code has "approve for the session", background
commands and Subagents on Codex [S]. Each one is state of the process. So the chat needs a process
that lives longer than a turn. A cost of 0.5 s for each turn is not the reason.

**What a Run of today needs.** One turn. One process for the turn is equal to `codex exec`.

**So the lifetime is not a property of the adapter.** The adapter takes a connection and runs a
turn on it. This is **Put the decision where the information is**: the owner knows when a thread
is in use, and the adapter does not. It is also **Take the shape that survives the turn you can see
coming**: the first build ticket can use one process for each turn, and the chat build changes the
owner and not the adapter.

**One process for one thread, not one for all threads** [I]. t3code uses one app-server for each
Codex installation, and that process serves all threads [S]. In Cogwork, the sandbox, the working
folder and the environment of the Harness process belong to one Run or one thread
[S, `external-harness-runtime.ts`]. One process for all threads puts the Runs of different
Operation policies into one process environment. This is a recommendation for the ticket below.

**Not decided here.** Which component owns a process that lives longer than a turn, when it stops
the process, and what it does after a crash or a daemon restart. The same question applies to
Claude Code: `query()` of the Claude Agent SDK also holds a process, and a background task of Claude
Code ends with it. A new ticket holds the question.

## Results for other tickets

**[Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696).**

- The Codex prototype makes no change to the contents of the patches.
- The `onStdin` option (`@tanstack/ai-sandbox`, commit `d9a4ba13a`) has no user in Cogwork after
  the Claude Code move and the Codex move. Its only user is the Claude Code part of the change.
- The place of the Codex work: in Cogwork only. A later contribution is a new file in TanStack AI,
  not a patch here.
- The gap "an approval wait shows as a wait of the kind `question`" shows on Codex also [R].
- The contract has no field for "approve for the session", for a reason of a denial, or for the
  descriptions of the options of a question. The probe puts the first one into `schema`.

**[Grill: Harness interaction](https://github.com/audio-dog/cogwork/issues/1526).**

1. A steer joins a Codex turn at each point: during a command, during the last answer, and right
   after the start [R]. Codex takes it before its next request to the model.
2. A steer cannot be taken back, and a stop removes it from the queue of Codex [R]. After a stop,
   `@tanstack/ai-harness` runs a steer that it kept as a new turn [R, case 11]. This is the same
   result as on Claude Code.
3. Codex has a second, experimental queue for messages that wait for the next turn
   (`thread/queue/*`) [R, the schema]. Not run.
4. The question tool needs Plan mode or a feature that is under development [R], [S].
5. A denial has no reason on Codex [R].
6. "Approve for the session" and background commands need a process that lives longer than a turn
   [R]. A Codex turn can end while a command runs [R, case 19 in the session mode]. The experimental
   requests `thread/backgroundTerminals/list`, `clean` and `terminate` show and stop such commands
   [D]. Not run.
7. A second turn resumes the thread in a new process with the full conversation [R, case 12].

**[Grill: the sandbox and the permission modes, as t3code has them](https://github.com/audio-dog/cogwork/issues/1689).**

1. The Codex configuration of the person can send approvals to a reviewer agent
   (`approvalsReviewer: "auto_review"`). The adapter must set `user` [R].
2. `acceptWithExecpolicyAmendment` writes a rule into the Codex configuration of the person, and
   the rule stays [S]. `acceptForSession` stays in the process only [R].
3. The approval of an MCP tool offers `persist: ["session", "always"]` [R]. Not run.
4. `default_tools_approval_mode: "approve"` on an MCP server removes the approval for its tools [R].
5. With `approvalPolicy: "untrusted"` and `sandbox: "workspace-write"`, Codex asked for
   `echo hi > made.txt` and for `sleep 12` [R].

**[Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).**
The 19 cases of [what ran](./codex-app-server-adapter-proof.md) are the list for Codex. Two cases of
Claude Code have no Codex form: "the CLI removes the steer", and a denial with a reason.

**[Build the command that records real CLI output for the fake CLIs](https://github.com/audio-dog/cogwork/issues/1693).**
A fake `codex` for the app-server answers requests: it cannot print fixed lines. The wire log of the
probe has each line of a real turn in the two directions, with its time. It is the form of a
recording.

**The build of the adapter.** The six rules of "what the adapter must do" in
[the wire](./codex-app-server-adapter-wire-and-versions.md).

## Not verified

- A turn with the ChatGPT sign-in as the model provider. The Codex configuration of this machine
  uses the model provider `ramp-router`.
- A turn on a CLI older than 0.175.0. The schema of 0.149.0, 0.156.0 and 0.159.0 has what the probe
  uses [R].
- An approval of a file change, and `item/permissions/requestApproval`.
- `acceptWithExecpolicyAmendment`, and the `persist` values of an MCP tool approval: each one
  changes the Codex configuration of the person.
- A process for the thread together with a Tool bridge, in the Cogwork engine, and across a daemon
  restart.
- The network setting and the writable folders as `config` keys, `bypass_hook_trust`, the `effort`
  field, and an image in a steer.
- Plan mode apart from one question. The collaboration tools and the Subagents of Codex.
- A steer that Codex accepted in a turn that then fails with an error. Codex records the input at
  the end of that turn [S, `core/src/tasks/mod.rs:874`].
- A steer at the moment when the turn ends (`no active turn to steer`). The adapter rejects the
  delivery, as in case 10 [I].
- A form or a link that an MCP server asks for through `mcpServer/elicitation/request`.
- The usage of one turn.
- Docker, Windows, and a Scenario: a Scenario needs a fake `codex` that speaks the app-server
  protocol.

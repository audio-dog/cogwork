# The Claude Code adapter on the Claude Agent SDK: prototype result

Date: 2026-12-09. Ticket:
[Prototype the Claude Code adapter on the Claude Agent SDK, then decide the Claude Code transport](https://github.com/audio-dog/cogwork/issues/1697).

**Question.** Does the Claude Code Harness move from the `claude` CLI with `stream-json` input to the
Claude Agent SDK, and what does the move cost?

**Answer.** An adapter on the SDK that Cogwork owns works, and it costs less than the adapter that
Cogwork patches now.

- One probe adapter, outside the TanStack AI packages, passed 15 cases against the real Claude Code
  2.1.337 through the patched packages that Cogwork installs. The cases include the two that the
  decision on steer delivery asks for: the CLI fails before it takes the steer, and the CLI removes
  the steer.
- The sandbox starts the CLI process (`spawnClaudeCodeProcess`). The daemon environment does not
  reach it.
- Two of the four patches are not necessary for this adapter: `@tanstack/ai-claude-code` and
  `@tanstack/ai-sandbox`. The same cases passed on the published packages with only the
  `@tanstack/ai` and `@tanstack/ai-harness` patches.
- Cogwork writes one adapter of about 600 to 900 lines. It keeps the stream translator and the Tool
  bridge of TanStack AI, because the packages export them.
- The SDK does not give more than the CLI gives. The CLI takes the same input lines from a program
  that has no SDK. So the steer decision does not force the SDK: the SDK is the client that the
  vendor maintains for that wire.
- The SDK does not work with each CLI of the range `>=2.1.83 <3`. The full behaviour needs Claude
  Code 2.1.326 or newer.

**Decision.** The Claude Code Harness moves to an adapter that Cogwork owns, on the Claude Agent SDK.
The steer decision does not go into the `@tanstack/ai-claude-code` patch. See
[the decision](./claude-agent-sdk-adapter-decision.md).

**The answers of the maintainer, 2026-12-09.** Host login stays the default mode of the Harness on the
SDK, as in t3code. The product uses two names: "Claude" for the agent that a person picks, and
"Claude Code" only for the installed CLI that Cogwork drives. See
[sign-in and terms](./claude-agent-sdk-adapter-sign-in-and-terms.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. "Real" means the
real CLI with the sign-in of the person and the `haiku` model.

## Parts

- [What ran](./claude-agent-sdk-adapter-proof.md): the 15 cases, and where the probe is.
- [The wire and the versions](./claude-agent-sdk-adapter-wire-and-versions.md): the frames that confirm
  a steer, the CLI with no SDK, and the CLI versions.
- [The cost](./claude-agent-sdk-adapter-cost.md): what Cogwork writes again, which patches go away,
  and what is left of the contribution to TanStack AI.
- [Sign-in and terms](./claude-agent-sdk-adapter-sign-in-and-terms.md): the texts of Anthropic, what
  t3code does, and the answers of the maintainer.
- [The decision](./claude-agent-sdk-adapter-decision.md): the options, the reasons, the results for
  other tickets, and what is not verified.

# Full Runs act on GitHub with the Connection's token

The follow-up Operating Instructions said that a Run can have no network and no host login, so the agent must not read the pull request, its checks, its feedback, or its check logs over the network. Work Context carries a frozen excerpt of that state, and an excerpt is not always enough: a failed check can need the full log, and a review thread can need a reply. The coding Workflows already grant `github` in an Operation's `connections`: the engine puts the Workspace's GitHub Connection token in `GH_TOKEN` and allows the hosts that `gh` needs. So a `full` Run with a `github` grant acts on GitHub with the Connection's token. This amends the rule that a Run can have no network and no host login.

- **Reads.** The agent may read anything with `gh`: the pull request, its checks, `gh run view --log-failed`, and issues.
- **Writes.** The agent may write with `gh` only to move the pull request forward. It never merges, approves, or resolves review threads. Every comment, reply, or review body it writes carries `<!-- cogwork:agent-note -->`. The Trigger sources ignore a comment that has a `cogwork` marker, so an agent comment does not start another follow-up round. The round summary lists each GitHub write that the agent made with `gh`.
- **Push.** The engine owns push. Every `full` worktree blocks its normal push path, and the engine pushes the head when an output action needs it.

## The token is the person's identity

The Connection's token is the person's own GitHub identity. In the current setup, no bot identity is possible, so a write by the agent shows as a write by the person. The token cannot be narrowed: a GitHub token that can comment can also merge, approve, and resolve.

The Operation's `commands.deny` rules (for example `*gh pr merge*`) and the allowed domains are guardrails, not a boundary. They stop the usual shape of a mistake. They do not stop an agent that writes the same request another way, for example with `gh api`. The Operating Instructions and the human who gates the merge are the real controls.

## The engine decides on GitHub state

The engine bases its decisions on GitHub state, not on which path made a write. A write by the engine and the same write by `gh` must end in the same state. No engine decision may depend on the engine having made a write itself.

## Considered Options

- **Keep the agent offline and grow Work Context.** Rejected: each missing fact becomes an engine change, and a reply to a review thread is a write that Work Context cannot carry.
- **A bot identity for agent writes.** Rejected for now: the current setup has only the person's Connection.

## Consequences

- The follow-up and implement Operating Instructions cite this ADR for the read, write, marker, and summary rules.
- An agent comment without the marker reads as human feedback and starts another follow-up round. The marker rule is what prevents that loop.
- This decision ends when the permissions design for Customizable Workflows replaces it.

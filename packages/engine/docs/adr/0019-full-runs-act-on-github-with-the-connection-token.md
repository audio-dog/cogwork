# Full Runs act on GitHub with the Connection's token

Amended by ADR [0044](../../../../docs/adr/0044-a-blocked-work-item-starts-on-the-stack-of-its-blockers.md). A Run that has the `publish-pull-request` Engine tool can also change the base of its own pull request, open it again, and add it to the top of a GitHub stack. The engine still owns push. GitHub can rewrite an engine-owned branch that is in a stack.

Amended by ADR [0045](../../../../docs/adr/0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md). A Run that has the stack Tools pushes through `publish-pull-request`, and it can push from the shell when the Tool cannot do what is necessary. It can force push with a lease, but only to its own branches and to the connected account's branches that a join changes. It never writes to a pull request that another person opened.

Amended by ADR [0047](../../../../docs/adr/0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md). A Run can add and remove the relations of any Work item, also of an item in another repository, when its Workflow's instructions permit it. An Operation that is not `full` can also have a Connection.

Amended by ADR [0048](../../../../docs/adr/0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md) (2026-12-09). The rule "the engine constrains the model" is removed: the Engine does not withhold work that the agent can complete. The list of writes that a Run never makes is therefore open again. [#1524](https://github.com/audio-dog/cogwork/issues/1524) decides what an agent may do, and the list stays on `main` until then.

Amended by ADR [0052](../../../../docs/adr/0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md) (2026-12-10). Cogwork puts no Connection token in the environment of the agent: `gh` and Git in the shell use the person's own sign-in, and the `connections` grant goes. The deny rules, the blocked push path and the allowed domains go. Cogwork holds no rule about what an agent may do in the shell, so the list of writes that a Run never makes is text in the instructions of a Workflow. The Tools of Cogwork continue to use the Connection. The mechanisms below stay on `main` until the build ticket that deletes them closes.

The follow-up Operating Instructions said that a Run can have no network and no host login, so the agent must not read the pull request, its checks, its feedback, or its check logs over the network. Work Context carries a frozen excerpt of that state, and an excerpt is not always enough: a failed check can need the full log, and a review thread can need a reply. The coding Workflows already grant `github` in an Operation's `connections`: the engine puts the Workspace's GitHub Connection token in `GH_TOKEN` and allows the hosts that `gh` needs. So a `full` Run with a `github` grant acts on GitHub with the Connection's token. This amends the rule that a Run can have no network and no host login.

- **Reads.** The agent may read anything with `gh`: the pull request, its checks, `gh run view --log-failed`, and issues.
- **Writes.** The agent may write with `gh` only to move the pull request forward: comments, replies, and reviews on it. It never merges, approves, or resolves review threads, and it never changes labels, starts workflows, or writes to another item. Every comment, reply, or review body it writes carries `<!-- cogwork:agent-note -->`. The Trigger sources ignore a comment that has a `cogwork` marker, so an agent comment does not start another follow-up round. The round summary lists each GitHub write that the agent made with `gh`.
- **Push.** The engine owns push. Every `full` worktree blocks its normal push path, and the engine pushes the head when an output action needs it.

## The token is the person's identity

The Connection's token is the person's own GitHub identity. In the current setup, no bot identity is possible, so a write by the agent shows as a write by the person. The token cannot be narrowed: a GitHub token that can comment can also merge, approve, and resolve.

The Operation's `commands.deny` rules (for example `*gh pr merge*`), the blocked push path, and the allowed domains are guardrails, not a boundary. They stop the usual shape of a mistake. They do not stop an agent that writes the same request another way, for example with `gh api`, or a push to a URL that carries the token. The Operating Instructions and the human who gates the merge are the real controls.

## The engine decides on GitHub state

The engine bases its decisions on GitHub state, not on which path made a write. A write by the engine and the same write by `gh` must end in the same state. No engine decision may depend on the engine having made a write itself.

## Considered Options

- **Keep the agent offline and grow Work Context.** Rejected: each missing fact becomes an engine change, and a reply to a review thread is a write that Work Context cannot carry.
- **A bot identity for agent writes.** Rejected for now: the current setup has only the person's Connection.

## Consequences

- An agent comment is written as the person, so the next round's Work Context shows it with the person's write access. The Operating Instructions treat a comment with a `cogwork` marker as context, never as a steer, so an agent cannot turn text it read in a log or an outside comment into a maintainer steer.
- The engine pushes only with a plain push, so the follow-up agent no longer rebases and force-pushes for a linear-history repo. It escalates a base divergence instead. This amends ADR 0003.
- This decision ends when the permissions design for Customizable Workflows replaces it.

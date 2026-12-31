# Technical disposition: The engine, placement, and trust

Part of [Technical disposition](./technical-disposition.md). Cite these heuristics by name.

## Models and the engine

**Models are for intelligence; the engine is for everything else.** Reach for a model when the work
needs synthesis, reasoning, or creativity — putting pieces of information together into something
new. Everything else is deterministic code: it is cheaper, it is faster, and it gives the same
result on each run. The test: **could two runs on the same input disagree, and would that
disagreement be a bug?** Then it belongs in code. Where that code acts for an agent, it is a Tool
that the agent calls during the Run, inside the limits that the next two heuristics give.

**The engine computes; the agent decides; Tools act.** The engine gives the agent reliable Tools and
facts, and it shows the person what the agent can do. It does not withhold work that the agent can
complete. A decision that the engine makes before a Run can go stale, and a write that the engine
makes after a Run can fail where the agent cannot see it. Each of them becomes work that the agent
does during the Run, and the next heuristic says with what. A Cogwork Tool sets a state and reads
the authority first, it returns a failure as data with its cause, and the shell stays as the
fallback. What stays in the engine is what one agent cannot see: the Claim, the branch lease, and
the request budget. The test: **can the agent see this step, and correct it when it is wrong?** If
it cannot, move the step into the Run. Which actions ask the person first is the decision of the
Permission mode of the thread, which each Harness enforces
(ADR [0052](../adr/0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md)).
(ADR [0048](../adr/0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md);
ADRs [0045](../adr/0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md) and
[0047](../adr/0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md) are this rule
applied.)

**A general tool first, then a Skill, then a Cogwork Tool.** For each thing that an agent must do,
take the first answer that works. A general tool is the shell (`git`, `gh`) or the MCP server of
the vendor. A Skill is the answer when the general tool can do the work and the agent does not know
how. A Cogwork Tool exists only when one of three rules is true. _Only Cogwork can do it_: the thing
is Cogwork itself, such as a thread, a Workflow, a setting, or the result of a Run. _Only Cogwork
knows it_: the Tool needs a fact that one agent cannot see, such as the Claim, the branch lease, or
the stack across Work items. _Proven hard_: the agent fails from the shell, also with a Skill, and a
recorded Run shows it; such a Tool names its evidence, and it goes when a newer model does not need
it. A boundary is not a fourth rule: the shell is always open, so a check holds only where the Tool
is the only path, and that is the first rule. The test: **can the shell or the MCP server of the
vendor do this, and does the agent know how?** Then Cogwork adds no Tool.
(ADR [0057](../adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md))

**Build the environment, not the prompt.** What surrounds a model matters more to its success than
the model itself. Give it prepared context and deterministic checks up front rather than making it
discover them, since the minutes spent discovering are both the latency and the unreliability. A
check being deterministic is a reason to hand it to the model, not a reason to withhold it.
(engine ADR [0007](../../packages/engine/docs/adr/0007-context-assembler-layers-and-playbook-skill-provision.md)
is this rule implemented.)

**Utility calls skip the harness.** Direct model calls the app makes for itself — triage routing,
ranking, drafting, summaries — go through the owned provider layer and must not depend on an external
agent CLI being installed. This rule does not cover Operations; each Operation uses the Harness its
author chose. During the rework Cogwork has no owned provider layer: a Harness writes the title of
a thread and the text of a commit, and this rule applies again when the owned runtime comes back.
(engine ADR [0006](../../packages/engine/docs/adr/0006-first-party-runtime-behind-the-harness-seam.md);
ADR [0071](../adr/0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md))

## What runs where

**The engine assembles; the runner renders.** The engine resolves what a run gets — context,
instructions, MCP skills, credentials — and each runner projects that into its own native channel.
A runner chooses presentation, never membership.
(engine ADRs [0005](../../packages/engine/docs/adr/0005-mcp-skills-engine-assembles-harness-runner-renders.md)
and [0006](../../packages/engine/docs/adr/0006-first-party-runtime-behind-the-harness-seam.md))

**Explicit over ambient.** Anything mandatory arrives because the engine supplied it. Ambient
discovery — a CLI finding a config file, a tool the host happens to have installed — may add optional
context and may never carry a requirement. The test: **would this still work on a clean machine the
engine had just provisioned?** This is a rule about what Cogwork depends on. It is not a reason to
exclude the person's own Harness configuration, which applies for each Harness (ADR
[0052](../adr/0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md)).
(engine ADRs [0007](../../packages/engine/docs/adr/0007-context-assembler-layers-and-playbook-skill-provision.md)
and [0010](../../packages/engine/docs/adr/0010-codex-cli-is-an-external-harness.md))

**Put the decision where the information is.** A choice made where the inputs are stale or partial is
a choice made wrong. Context grows inside the model loop, so only the loop can decide what to keep —
a transcript frozen at dispatch time cannot. When a decision keeps needing data from elsewhere, the
decision is in the wrong place, not the data.
(engine ADR [0006](../../packages/engine/docs/adr/0006-first-party-runtime-behind-the-harness-seam.md))

**Name the authority; derive the rest.** Exactly one system is authoritative for a given fact, and
everything else derives from it. A key derived from an immutable id beats a dual write that has to be
reconciled. It follows that anything derived is disposable: losing the Run ledger is safe because the
Control store stays authoritative for coordination, and new state is derivable until it demonstrably
cannot be.
(ADR [0036](../adr/0036-every-work-item-is-coordinated-in-the-control-store.md); engine ADR
[0004](../../packages/engine/docs/adr/0004-issue-tracker-and-source-control-provider-are-separate-ports.md))

## Trust and boundaries

**Secure the channel, not the payload.** The client is the user's own UI and needs rich detail to
render a good experience — full error messages, file paths, live agent output. Keep RPC payloads
rich and secure the channel instead: owner-only socket now, real auth and TLS when it goes remote.
The one thing withheld is a _raw, unexpected_ exception — return a generic message, log the detail —
and that is robustness, not secrecy.
(ADR [0005](../adr/0005-trust-boundary-is-authentication-not-payload-redaction.md))

**Data over code.** Prefer declarative, schema-validated, syncable config to executable config. Data
cannot `rm -rf` you, and it syncs and edits in a GUI for free. Reserve executable code for an
explicit, opt-in plugin layer trusted by provenance. This sidesteps sandboxing entirely.
(ADR [0006](../adr/0006-workspace-config-trends-toward-declarative-data.md))

**Enforce at the mechanism, not by instructing the agent.** A guarantee holds because the transport,
the schema, or the policy makes the alternative impossible — not because a prompt asked for it or a
tool allowlist named it. The `publish-pull-request` Tool refuses a pull request that the connected
account did not open, so that rule holds in the Tool and not only in the instructions. This
heuristic says how to make a guarantee hold. The next heuristic says which guarantees Cogwork makes.
(ADR [0045](../adr/0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md); engine
ADRs [0005](../../packages/engine/docs/adr/0005-mcp-skills-engine-assembles-harness-runner-renders.md)
and [0010](../../packages/engine/docs/adr/0010-codex-cli-is-an-external-harness.md))

**A rule lives in the system that owns the thing.** Cogwork holds no rule about what an agent may
do: no command pattern, no deny list, no sandbox of its own. A person who wants a rule puts it in
the settings of the Harness, in the instructions, or in the system that owns the thing. "Never push
to `main`" is a branch protection rule on GitHub, where it holds for each Harness and for each
person. A copy of such a rule in the engine has gaps, differs for each Harness, and gets a new
exception for each tool. Two things are not such a rule and stay: a check inside a Cogwork Tool,
which is the behaviour of that Tool, and a setting with a default that a person changes, such as
who can start a Run through a Trigger. The test: **does another system already own this thing, and
can the person set the rule there?** Then Cogwork does not copy it. So an MCP server that is on
gives an agent all its tools, with no filter in Cogwork. A Cogwork Tool keeps the Permission mode of
the thread that calls it: that check is the behaviour of the Tool.
(ADRs [0052](../adr/0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md) and
[0054](../adr/0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md))

**A bundle names a secret; the engine holds it.** A Plugin declares which credential it needs and
never carries one, so the engine owns every credential and hands it in at dispatch. This is what
keeps a bundle publishable — a bundle that held a token would itself be a secret file — and it is
the only arrangement where an update that widens access is visible to compare and consent to before
it runs. Settled by reading what the shipped harnesses write to disk: every plugin bundle under
`~/.codex/plugins/`, `~/.cursor/plugins/`, and `~/.claude/plugins/` carries env-var _names_
(`${DD_API_KEY}`) and public OAuth client ids, never values, while the tokens sit in one file per
harness outside every bundle (`~/.codex/auth.json`, `~/.cursor/cli-config.json`). Three independent
implementations, no spec between them — a **convergence**.
(supersedes the open fork this section carried; the lifecycle detail lands with
[#125](https://github.com/taylorfsteele/cogwork/issues/125), update-time consent with
[#135](https://github.com/taylorfsteele/cogwork/issues/135))

**Approval names what it approves.** When you require a human to approve something, what makes the
approval real is that it names the specific thing it is approving — not that a human was sitting at
a keyboard. The reflex to resist is "require an interactive prompt", which is the wrong axis for an
agent that runs with no person. A prompt nobody read approves nothing. A scripted approval that
echoes back the exact change is the real thing.

Proves: PD-02

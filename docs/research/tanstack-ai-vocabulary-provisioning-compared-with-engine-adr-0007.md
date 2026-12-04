### 5.5 Compared with cogwork engine ADR 0007's "skill-provision"

ADR 0007 (`packages/engine/docs/adr/0007-context-assembler-layers-and-playbook-skill-provision.md`)
defines skill-provision as: copy the whole skill directory from `packages/engine/skills/` "onto a
host path under `~/.cogwork/` (not into the driven worktree) so sibling files stay readable
without dirtying git", and says this "mirrors TanStack sandbox's 'skills are files on disk' idea
without using `defineWorkspace` projection on the first-party `chat()` path."

**Verdict: overlapping in intent, materially different in three respects — and directly opposed on
the one that ADR 0007 treats as its rationale.**

_Where they agree._ Both take "a skill is a directory containing `SKILL.md` plus sibling files,"
both make it reachable to the agent by putting it on a filesystem the agent can read, and both
accept that the `SKILL.md` body may separately be injected into the prompt. ADR 0007's citation of
"skills are files on disk" is a fair reading of `gitSkill` + `fileSkill` + `discoverSkillDirs`.

_Where they differ._

1. **Destination — this is the real conflict.** ADR 0007's defining constraint is "**not** into the
   driven worktree… without dirtying git," and its rejected option list contains "**Copy skills
   into the worktree** — rejected: dirties the driven checkout and risks landing in a PR."
   TanStack AI does exactly the rejected thing: every provisioned artifact lands under
   `root` = the checkout (§5.4). TanStack has no host-side location at all — no `~/.tanstack/`, no
   out-of-tree skills dir. So ADR 0007 does not "mirror" TanStack's placement; it deliberately
   **inverts** it. Note the inversion is well-motivated by a difference in situation, not a
   misreading: TanStack's checkout is a throwaway clone inside a disposable sandbox, so untracked
   files in it cost nothing; cogwork drives a real worktree whose diff becomes a PR.

2. **Scope — provisioning-the-noun.** TanStack's `skills` array is broader than a skill directory:
   it also carries MCP servers (`mcpSkill`) and arbitrary files (`fileSkill`), and provisioning as
   a whole also covers `plugins`, `instructions`, and `secrets`. ADR 0007's "skill-provision" names
   only the directory copy, and explicitly routes MCP elsewhere: "MCP skills stay on the capability
   channel (ADR 0005), not as a fourth instruction layer." That is a narrower, more specific use of
   the word than TanStack's.

3. **Mechanism and timing.** TanStack provisioning is two-phase (harness-agnostic
   `bootstrapWorkspace`, then per-harness `projectWorkspace` gated by an on-disk marker), keyed to
   a sandbox's creation, and _portable_ — the same `defineWorkspace` is re-rendered per harness.
   ADR 0007's skill-provision is a single host-side copy on the first-party `chat()` path, with no
   sandbox, no projection step, and no marker; the ADR says so directly ("without using
   `defineWorkspace` projection on the first-party `chat()` path"). The ADR 0010 amendment then
   extends the provisioned path to every harness runner, which is a projection-shaped move made
   without projection machinery.

_Naming implication._ Using "provision" for both is defensible — TanStack's own use is loose enough
to cover "put the agent's environment in place" — but the sentence in ADR 0007 claiming to mirror
TanStack should not be read as claiming placement parity. If cogwork wants to keep the word
"provision" _and_ be precise, the honest framing is: same verb, same noun (`skill`), **opposite
destination**, and a narrower scope. If a distinguishing term is wanted, "host-side skill
provision" states the difference in two extra words and needs no new vocabulary.

# Contracts glossary: Work

Part of the [contracts glossary](./GLOSSARY.md).

**Issue tracker**:
The external system that is authoritative for backlog work — its items, their human-visible roles, and the coordination markers written back onto them. Configured per workspace; GitHub Issues and Linear are the adapters today. Renamed from "work source": once pull requests moved to their own port (the source control provider), what remained was purely the tracker.
_Avoid_: Work source, backlog, control-plane database, internal store
_Note (2026-12-15)_: ADR [0060](../../docs/adr/0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) changes the target. A **Project** has zero or one Issue tracker, and a Project with none is for the chat only. A GitHub tracker reads the issues of each **Repository** of the Project that is not ignored. A Linear tracker binds its teams to the Project. This entry describes the code on `main` and changes with the build.

**Source control provider**:
The port that answers what trusted pull request belongs to each observed work item and what that PR's state is (checks, reviews, mergeable / base divergence, human comments, draft status). It resolves the PR by the item's link key. A coordination comment is not required for observation. A draft pull request remains linked but cannot trigger follow-up. Its narrow writes open a pull request and post the daemon's marked round summary. Coordination stays on the issue tracker; push and rebase stay with the agent. Chosen per workspace independently of the tracker; GitHub is the only provider today, and a GitHub issue tracker doubles as its own provider by default.
_Avoid_: Forge, code host, work source, git client (the HTTP client is a lower-level detail)
_Note (2026-12-15)_: ADR [0060](../../docs/adr/0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) changes the target. A person does not choose it for a Project. Pull requests come from the remote of each **Repository**, and the Project holds only the GitHub Connection. The branch name is the same in each Repository of a thread, so one Work item can have one pull request in each Repository. This entry describes the code on `main` and changes with the build.

**Work item**:
The one thing a Run acts on. An issue tracker supplies it, identified by a branded `WorkItemId` (e.g. a GitHub issue like `#13`, or a Linear identifier like `AUD-1`), or the engine **mints** it from a Trigger event — a Granola note, a Slack message or conversation, a schedule instant, a pull request no issue links, or a fan-out element. An engine-minted item's identity derives from an immutable source identity, never from model output, and no author writes a key; its coordination lives in the Control store (ADR 0033). Each item has a kind, which fixes its Work context.
A tracker item carries a title and, once observed, its roles, claim, and attempts; its pull request is resolved separately by the source control provider, not carried as a tracker property.
_Avoid_: Task, job, ticket (except when naming the tracker's own UI), Trigger event (it names an item; it is not one)

**Remaining-work ticket**:
A Work item that an agent files from a Run on another Work item, for verified work that is too large for that Run's pull request: a redesign, new product direction, or a change that would hide the item's own behaviour change from the reviewer. Work that the item's problem needs, and work that is small, is not remaining work: the Run does it. The ticket states one problem. It names the item that it came from, the evidence, the harm of leaving the work, and why the Run did not do it. It goes to triage like any other new item.
_Avoid_: Follow-up ticket (**Follow-up** names the work on an open pull request), spin-off, child ticket

**Workspace**:
A repo registered with the daemon under a minted `WorkspaceId`: a checkout path bound to an issue tracker and, optionally, a source control provider, plus workflow and operation settings. Checkout path is a re-binding hint, never identity. The unit of isolation and per-repo configuration.
When either Engine port uses GitHub, its `owner/repository` is runtime data derived from the checkout's selected worktree remote (`origin` by default). It is not a second configurable repository.
_Avoid_: Project; not pnpm's or TanStack's "workspace"
_Note (2026-12-10)_: ADR [0049](../../docs/adr/0049-a-project-is-a-folder-with-one-or-more-repositories.md) replaces this term. The target term is **Project**: a folder that a person registers, with one **Repository**, many, or none. This entry describes the code on `main` and changes with the build.
_Note (2026-12-15)_: ADR [0060](../../docs/adr/0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) gives the target terms. A **Project** has a minted `ProjectId`; the path of its **Project folder** finds it again and is never the identity. An add needs only a folder, and it is the trust act. A **Repository** has no minted id: in a Project its identity is its path, and on the host it is `owner/repository`, read from its remote. Cogwork finds the Repositories in the Project folder. An **External folder** is a Repository outside the Project folder that a person added. Two Projects can hold the same Repository, and the nearest Project owns a Work item that names it. A thread with no Project works in a **Scratch folder**.

**Assignee allowlist**:
`issueTracker.assigneeAllowlist` — an optional, non-empty-when-present list of tracker-native identities whose assigned tickets this workspace is _allowed to pick up_. Absent means no gate: every item is eligible, as before. Distinct from the actor identity: this is whose work the daemon may take, not who it acts as. Enforced by the engine's Trigger observation, not here.
Each entry is the tracker's own identity for a person: a GitHub login, or a Linear user id (a UUID, never a username), never a display name. The Workspace editor offers the people of the bound Connection by name and stores their identity. A register or update refuses an entry whose format is wrong for the tracker. A stored entry is not checked again on load, so an old value never fails the workspace: it matches no one, and the editor shows it as unknown so a person can remove it. When the gate is on, an unassigned issue is nobody's, so it is not eligible: assigning it is how a person opts in. A pull request belongs to the Work item its link key names; with no linked Work item, it belongs to its author.
_Avoid_: Assignee filter, owner list (it's an allowlist of several), actor

**Linear teams**:
`issueTracker.teams` — the Linear teams a Linear workspace reads, as a non-empty-when-present list of team keys. Each entry is the team's key (the `PROD` in `PROD-12`), never its name. The engine finds a team by key, so a name finds no team. The Workspace editor lists the teams the bound Connection can see, shows each by name and key, and stores the key. That list needs no configured team. A register or update does not check the key format, because Linear does not document one. A stored entry is not checked again on load, so an old value never fails the workspace: the editor shows it as unknown so a person can remove it.
_Avoid_: Team name, team id (Linear's internal UUID is not what is stored)

**Bot allowlist**:
`sourceControl.botAllowlist` (with the same fallback field on `issueTracker` the source-control target already borrows) — an optional, non-empty-when-present list of bot logins whose PR feedback is trusted to _wake a follow-up_. Absent means the gate is off: no bot ever wakes one, exactly as before.
**A trusted bot wakes a follow-up only when it opens a new thread on a line of the diff.** A bot's narration of the pull request — a summary comment, a review header, an automation note — is not a finding and wakes nothing, and neither is a reply inside a thread somebody else opened. An entry ending in `:any` drops the shape test and takes every comment that bot writes; it is the escape hatch for a bot that only speaks at pull-request level. Human feedback is unaffected: a person's PR-level comment still wakes a follow-up and can still set `/fresh`.
A listed bot's finding is a wake signal only. It can never set `/fresh` and grants no steering: a trusted-bot finding is actionable context, like a failing check, never an instruction. Distinct from the actor identity (who the daemon acts as) and the assignee allowlist (whose tickets it may pick up).
_Avoid_: Bot filter, trusted authors (humans aren't on it), steering (a bot never steers), _bot comment_ as a synonym for _finding_ (most of what a bot writes on a PR is neither)

**Follow-up trigger**:
A source-control **Trigger** entry for failing required checks, a **base divergence**, new human feedback, or a trusted bot's finding. Source revisions make the rule structural: a standing state has no new revision, so it cannot wake follow-up again.
**A trigger must be a condition the agent can clear** — either by working or by answering it once. A condition the agent has no power to clear is pull-request state, not a Trigger. A standing `changes-requested` review therefore wakes nothing on its own; its prose and inline comments remain human-feedback occurrences. See engine ADR 0013.
_Avoid_: Follow-up reason; _wake signal_ as a synonym (that names a trusted bot's finding in particular); review decision (that's a state a trigger is defined against)

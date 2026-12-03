# t3code feature inventory: facts for the decisions, and the limits of this research

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

This file recommends no feature. It gives facts that change the cost or the meaning of a decision.

## Facts that affect the decisions

### 1. Cogwork has no conversation surface today

180 of the 282 rows have "none" in the Cogwork column. All 24 composer rows but two are "none". The
surfaces that Cogwork does have for the same needs are: the Run transcript, the Item tab, the
Attention tab, the Side panel, the Providers settings, the Traits menu, Customize, Plugins,
Connections, and the Workflows editor. **Read in source** (`origin/main` at `079e7b539`).

### 2. The three agents are not equal in t3code

t3code names its Cursor integration **Grok Build**. It uses the Cursor SDK, with the driver id
`cursor` (`docs/user/cursor.md`, `docs/user/providers-grok.md`). Cogwork drives Cursor through ACP
today (`packages/cursor-acp`). The capability objects in the t3code source say:

| Capability | Claude | Codex | Cursor SDK |
|---|---|---|---|
| Approval request for a command or a file change | yes | yes | no |
| Structured question from the agent | yes | yes | no |
| Steer the running turn | yes, after the active tool calls | yes | yes, text only; it interrupts tools |
| Queue, interrupt, resume with no new prompt | yes | yes | yes |
| Native fork of a thread | yes | yes | no (context handoff) |
| Roll back the conversation (for rewind) | yes | yes | yes |
| Proposed plan and todo list | yes | yes | yes |
| Native subagents | yes | yes | yes |
| Approval that starts in a subagent | no | yes | no |
| MCP tools | yes | yes | yes |
| Live tool output | no | yes | yes |

Source: `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`,
`apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`,
`packages/provider-cursor/src/server/adapter.ts`. The map rule is: when t3code has a feature on a
Harness, Cogwork does not remove that feature for that Harness. By that rule, approvals and questions
are a Claude Code and Codex matter. This is an **inference** from the map and the table.

Features that one agent or two agents have in t3code:

- Claude only: decline with feedback (AQ-02), idle compaction and the auto-compact threshold (TC-12),
  Claude in Chrome (PS-10).
- Codex only: a question while the agent works (AQ-06), app access approval (AQ-08), image
  generation and `/feedback` (PS-11), sign-in through ChatGPT with a managed runtime (PS-03).
- Claude and Codex only: suggested next prompt (CO-15), MCP Apps (BR-11), review guides (SC-07),
  reset credits (US-06), OAuth config for MCP servers (MS-01), limit reset time (TC-14).
- Codex, Claude, and OpenCode: `/goal` (TC-11), hidden Skills (MS-03).

### 3. Many features need a process that stays open

The t3code server holds queued messages (TC-02), runs scheduled tasks (AU-01) and workflows (AU-05),
polls a watched pull request each 2 minutes (SC-10), settles threads (TH-19), wakes snoozed threads
(TH-16), continues threads after a restart (TC-09), and cleans worktrees each hour (GI-09). The
t3code docs say that the last window of the desktop app stops its local server, and that a person
uses the background service for work with no window (`docs/user/remote-access.md`). In Cogwork,
Close-to-hide keeps the engine alive, and Quit stops it (`apps/desktop/GLOSSARY-shell.md`). The map
lists "Runs that continue when the app closes" as not yet specified.

### 4. One mechanism is below many agent-side features

t3code puts its own MCP server in each agent session (MS-04). 13 rows name "agents with t3code MCP
tools" in the Agents column: delegated subagents (SA-02), HTML renders (BR-10), browser control
(BR-06), device control (RM-14), secret requests (SE-01), scheduled tasks by the agent (AU-04), pull
request and issue tools (SC-11, IS-07), worktree handoff (GI-12), tools that control the app
(AU-14), themes (ST-08), and work on a linked machine (SA-07, RM-06). A decision for one of these
features is also a decision for the Tool mechanism. The map has two open items on it: the catalog of
Cogwork Tools, and approval for a Cogwork Tool that a CLI calls.

### 5. Three foundations carry groups of features

- **Checkpoints** (DI-08): the diff of one turn (DI-01), the change count (DI-12), and rewind with
  "Revert files too" (DI-09, DI-10). Rewind also needs the provider to roll back its conversation.
  t3code refuses the revert before it changes files when the provider cannot
  (`docs/internals/01_architecture.md`).
- **Portable handoff** (SH-09): a provider change in a thread (MO-02), a fork on a provider with no
  native fork (TH-28), and recovery after a restart. Cogwork made the opposite decision: a Harness
  switch starts a new Session and drops the conversation (`packages/engine/GLOSSARY-runs.md`).
- **Text generation model** (MO-11): thread titles (TH-12), branch names (GI-04), commit and pull
  request text (GI-05, SC-02), and voice cleanup (CO-17). The default is one coding-agent session
  for each request. The faster option calls a model provider API. That option is near the map item
  "chat with a model provider directly", but it is not chat.

### 6. Permission models differ

t3code has four modes for each thread, and the default for a new thread is Full access
(`packages/contracts/src/providerPolicy.ts`, `DEFAULT_RUNTIME_MODE`). The t3code rule is "never
emulate missing permission modes" (`docs/internals/03_providers.md`). Cogwork has two Permission
profiles for each Operation, the profile follows the actions of the Operation, and `ask` compiles to
`deny` because no person is in the session.

### 7. Out-of-scope flags

32 rows have a flag: remote 20, pull request review 8, mobile 4, multi-user 3, model API 1 (some rows
have two). 14 of the 15 remote and device rows have a flag, and 9 of the 16 pull request rows. Six
features that are in scope have a part that is out of scope: webhook automations (AU-02), the MCP
server for cloud assistants (AU-09), prompt links (SH-11), the browser on a remote machine (BR-08),
delegation to a linked machine (SA-07), and mobile notifications (NO-03).

### 8. t3code marks some features as not final

Labs: Workflows (AU-05), guest links (SH-12), linked environments (RM-06), suggested next prompt
(CO-15), group by project (TH-14), fast worktree checkout (GI-08), Simlock hosts (RM-15), agent
feedback (ST-17). Beta: Working section (TH-13), review guides (SC-07). Preview: the Secrets settings
page (SE-02). Private beta: TanStack Source (SC-01). **Read in docs.**

### 9. In three areas Cogwork has more UI than t3code

- MCP servers and Skills: t3code has no settings page (`docs/user/tools.md`). Cogwork has Customize,
  Plugins, and Connections.
- Workflows: t3code has TypeScript files and a small editor for them. Cogwork has a Workflow editor.
- Budget: Cogwork has a daily budget (a count of Runs), concurrency limits, and a switch that pauses
  scheduling. t3code has none that I found.

## Features in the t3code code that the user docs do not describe

32 rows have **[S]** on the feature name: TH-18, TH-21, TH-22, TH-28, TH-32, CO-05, CO-20, CO-23,
TC-07, TC-10, PL-01, PL-02, PL-03, MO-09, GI-12, GI-15, DI-12, TE-05, SC-12, IS-07, AU-03, AU-04,
AU-14, SA-06, ST-09, ST-10, NO-01, NO-02, SH-03, SH-06, SH-07, RM-11. Parts of five more rows are
source only: DI-02 (hide test files), DI-07 (Office, EPUB, notebook, font previews), BR-12
(Mermaid), SA-04 (stop one subagent), ST-20 (speech for threads that are not open).

The largest of these are: plan mode and the proposed plan card (PL-01 to PL-03), fork from a response
(TH-28), system notifications on the desktop (NO-01), 11 UI languages (ST-10), search in project
files (SH-03), and open in an editor (GI-15).

Things in the contracts that a person cannot reach, so they are not in the list ("declared is not
reachable"):

- `thread.tag.set`: only the Orchestrator and its tests use it. Hidden tags keep workflow agent
  threads out of the sidebar (**inference** from `hiddenThreadTagsAtom`).
- `queued-run.reorder`: only an MCP tool handler sends it (`apps/server/src/mcp/toolkits/thread`).
  An agent can change the order of the queue; I found no control for a person.
- `thread.tool-overrides.set`: the client runtime and the MCP service send it. I found no call in
  `apps/web/src`.

## What I could not verify

- **I did not run t3code.** Each behaviour is read in docs or read in source.
- **Plan mode control.** `ProviderInteractionMode` is `default` or `plan`, and `/plan` and
  `/default` are slash commands in `packages/shared/src/composerTrigger.ts`. I did not find the code
  in `apps/web/src` that sets the mode to `plan` for a person. I also found no "implement this plan"
  button: the constant `PLAN_IMPLEMENTATION_PROMPT_PREFIX` has one reader, the prompt history.
- **Depth of the source check.** A script confirmed that each of the 680 path citations in the table rows exists. For
  about 90 rows I found the feature through a UI string or a keyword in the file. For the other
  rows the evidence is the file name and its place in the tree. I did not read each file in full.
- **Three UI labels from the docs** are not in `apps/web/src` as exact text: "New thread in this
  worktree" (GI-03), "Work on PR" (mobile), "Use reset" (US-06; the redeem code exists in
  `apps/web/src/components/usage/UsageLimitsPooled.tsx`).
- **The mobile app** (`apps/mobile`). I did not read it. Mobile behaviour is from the docs.
- **Providers other than Claude, Codex, and Cursor SDK.** Their "Agents" entries are from the docs.
- **Capabilities at run time.** The capability objects are constants. I did not check if an adapter
  changes one for a version of a CLI.
- **The Cogwork column.** It comes from the glossaries, file names, and keyword searches on
  `origin/main`. I did not look at the running app. A "Partial" entry is my judgement of the nearest
  thing, so each one is an **inference**.
- **Docs that I did not read in full:** `docs/internals/` 02, 04 to 09, 11 to 14, 16, 17;
  `docs/operations/`; `docs/user/t3-connect-troubleshooting.md` (headings only).
- **Files that I saw and did not open:** `apps/web/src/components/chat/ThreadRelationshipsControl.tsx`,
  `apps/web/src/components/chat/ChatCanvas.tsx`, `apps/web/src/components/files/EpubNarration.tsx`,
  `apps/web/src/components/chat/ThreadDetailsMachineLoad.tsx`. Each can hold a feature that is not
  in the list.
- **Not in the list on purpose:** the migration of threads from t3code version 1, the open source
  licences page, the GitHub star prompt, the dev-only replay agent and `scenarios:prove`
  (`docs/internals/15_testing.md`; the map already names it), and install channels.

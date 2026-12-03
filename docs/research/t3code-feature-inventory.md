# t3code feature inventory, and what Cogwork has today

Date: 2026-12-03. Resolves [#1515](https://github.com/audio-dog/cogwork/issues/1515). Part of the map
[#1510](https://github.com/audio-dog/cogwork/issues/1510).

**Question:** What is each user-facing feature of t3code, how does it behave, and what does Cogwork
have today for the same need?

**Purpose.** The maintainer decides for each feature: in the spec, later, or never. This document
gives the list. It recommends no feature.

## Answer in short

- t3code has **282 user-facing features** in 23 areas. The eight part files below list them, one
  row for each feature.
- Cogwork has **none** for 180 of them. It has a partial or a different equivalent for the other 102.
  The cause is one fact: Cogwork has no conversation surface today. A Trigger starts a Run, and a
  person reads the Run.
- **32 features** depend on something that the map puts out of scope. Most of them are remote access
  (20) and pull request review in the app (8).
- **32 features** are in the t3code code but not in its user docs. Plan mode is the largest.
- The three agents are not equal in t3code. The Cursor SDK driver declares no approval request and
  no structured question. Claude and Codex declare both.

The [notes file](./t3code-feature-inventory-notes.md) has the facts that affect the decisions, the
source-only features, and what I could not verify.

## Counts and parts

| Area | ID | Features | Cogwork "none" | Out of scope | Part file |
|---|---|---|---|---|---|
| Threads and sidebar | TH | 32 | 20 | 0 | [threads](./t3code-feature-inventory-threads.md) |
| Projects and Workspaces | PJ | 12 | 7 | 0 | [threads](./t3code-feature-inventory-threads.md) |
| Composer | CO | 24 | 22 | 0 | [composer](./t3code-feature-inventory-composer.md) |
| Turn control | TC | 16 | 9 | 0 | [composer](./t3code-feature-inventory-composer.md) |
| Approvals and questions from the agent | AQ | 9 | 6 | 0 | [agent control](./t3code-feature-inventory-agent-control.md) |
| Plan mode and proposed plans | PL | 4 | 3 | 0 | [agent control](./t3code-feature-inventory-agent-control.md) |
| Models, reasoning levels, runtime modes | MO | 11 | 4 | 1 | [agent control](./t3code-feature-inventory-agent-control.md) |
| Provider and Harness setup, sign-in, health | PS | 12 | 7 | 0 | [agent control](./t3code-feature-inventory-agent-control.md) |
| Git, branches, worktrees | GI | 15 | 6 | 0 | [Git and diffs](./t3code-feature-inventory-git-and-diffs.md) |
| Diffs, checkpoints, undo | DI | 12 | 9 | 0 | [Git and diffs](./t3code-feature-inventory-git-and-diffs.md) |
| Terminal | TE | 7 | 5 | 0 | [Git and diffs](./t3code-feature-inventory-git-and-diffs.md) |
| Browser, preview, HTML renders | BR | 12 | 11 | 1 | [browser and hosts](./t3code-feature-inventory-browser-and-hosts.md) |
| Pull requests and source control hosts | SC | 16 | 6 | 9 | [browser and hosts](./t3code-feature-inventory-browser-and-hosts.md) |
| Issue trackers | IS | 7 | 2 | 0 | [browser and hosts](./t3code-feature-inventory-browser-and-hosts.md) |
| Automation | AU | 16 | 7 | 2 | [automation](./t3code-feature-inventory-automation.md) |
| Subagents and delegated tasks | SA | 7 | 4 | 1 | [automation](./t3code-feature-inventory-automation.md) |
| MCP servers and Skills | MS | 6 | 2 | 0 | [automation](./t3code-feature-inventory-automation.md) |
| Secrets | SE | 5 | 3 | 0 | [automation](./t3code-feature-inventory-automation.md) |
| Settings, keybindings, themes, languages | ST | 20 | 14 | 1 | [settings and usage](./t3code-feature-inventory-settings-and-usage.md) |
| Notifications | NO | 3 | 2 | 1 | [settings and usage](./t3code-feature-inventory-settings-and-usage.md) |
| Usage, limits, cost | US | 8 | 6 | 0 | [settings and usage](./t3code-feature-inventory-settings-and-usage.md) |
| Search, snapshots, activity log, handoffs, sharing | SH | 13 | 10 | 2 | [search and remote](./t3code-feature-inventory-search-and-remote.md) |
| Remote access, devices, mobile | RM | 15 | 15 | 14 | [search and remote](./t3code-feature-inventory-search-and-remote.md) |
| **Total** | | **282** | **180** | **32** | |

"Cogwork none" counts the rows where the Cogwork column starts with "none". A placeholder surface
(the Terminal surface, the file surface) is not counted as "none".

## Terms

- **Harness** is the Cogwork term for an external coding-agent CLI that Cogwork drives. t3code says
  **provider**. In the tables, the "Agents" column uses the product names, and the text says
  "provider" only for a t3code thing (a t3code setting, page, or driver).
- **Cursor SDK** in the tables is the t3code provider with the name **Grok Build**. It uses the
  Cursor SDK and the driver id `cursor` (`docs/user/cursor.md`). Cogwork drives Cursor through ACP
  today.
- **Workspace** is the Cogwork term for a registered repository. t3code says **project** for a folder
  on one machine, and **environment** for one server on one machine.
- A t3code **thread** has no Cogwork term today. The nearest Cogwork things are a **Run**, a
  **Session**, and an **Item tab**. The conversation model ticket of the map decides the term.
- A t3code **runtime mode** is the permission policy of a thread. The nearest Cogwork term is
  **Permission profile**.
- "all" in the Agents column means all t3code providers, and at minimum Claude, Codex, and Cursor
  SDK. A dash means that the feature does not depend on the agent.

## Sources

- **t3code:** the vendored copy at `.repos/t3code`, commit `cb0bdcc00b8b` (2026-12-02), MIT licence.
  I read `docs/README.md`, the files in `docs/user/`, and `docs/internals/` 00, 01, 03, 10, 15. I
  then looked for each feature in `apps/web/src`, `apps/server/src`, `apps/desktop/src`,
  `packages/contracts/src`, and the `packages/provider-*`, `packages/source-control-*`, and
  `packages/issue-tracker-*` packages. The commands and events in
  `packages/contracts/src/orchestrationV2.ts`, the command ids in
  `packages/contracts/src/keybindings.ts`, and the MCP tool names in `apps/server/src/mcp/toolkits`
  were the checklists.
- **Cogwork:** `origin/main` at `079e7b539`. I read `GLOSSARY-MAP.md` and the glossaries of
  `packages/contracts`, `packages/engine`, and `apps/desktop`, then the code in
  `apps/desktop/src/renderer`, `packages/engine/src`, `packages/contracts/src`, and `apps/cli/src`.

## How to read a row

| Column | Content |
|---|---|
| ID | Area letters and a number. Use it to name a feature in a decision. |
| Feature | A short name. |
| The person sees and does | The behaviour, from the point of view of a person. |
| Agents | The agents that have the feature in t3code. |
| t3code source | A doc path and one code path. |
| Cogwork today | The equivalent with its path, or "none". "Partial" and "Different" say that the thing is near, not equal. |
| Out of scope | The out-of-scope item of the map that the feature depends on, or a dash. |

**Evidence labels.** When a row has no label: the behaviour is **read in docs** (the doc path), the
code path is **read in source** (the file exists and its name or a search shows the feature), and
the Cogwork column is **read in source** or read in a Cogwork glossary.

- **[S]** — read in source only. The user docs do not describe it.
- **[D]** — read in docs only. I did not find the matching code or text.
- **[I]** — inference.

**Path prefixes.** t3code paths are relative to `.repos/t3code`. Cogwork paths are relative to the
repository root.

| Prefix | Means | Repository |
|---|---|---|
| `user/`, `internals/` | `docs/user/`, `docs/internals/` | t3code |
| `web/` | `apps/web/src/` | t3code |
| `srv/` | `apps/server/src/` | t3code |
| `con/` | `packages/contracts/src/` | t3code |
| `desk/` | `apps/desktop/src/` | t3code |
| `pkg/` | `packages/` | t3code |
| `rend/` | `apps/desktop/src/renderer/src/` | Cogwork |
| `main/` | `apps/desktop/src/main/` | Cogwork |
| `eng/` | `packages/engine/src/` | Cogwork |
| `cli/` | `apps/cli/src/` | Cogwork |

A path with no prefix that starts with `packages/` or `apps/` is a Cogwork path, but `apps/mobile`
is the t3code mobile app.

**Out-of-scope flags.** `remote` is hosting and remote access. `mobile` is the mobile app and the
phone and emulator features. `multi-user` and `PR review` are the map items of the same name.
`model API` is a call to a model provider with no Harness; it is near "chat with a model provider
directly" and "a first-party AI provider", but it is not equal to them.

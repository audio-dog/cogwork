# Feature decisions for the chat spec

Date: 2026-12-10. Resolves [#1523](https://github.com/audio-dog/cogwork/issues/1523). Part of the map
[#1510](https://github.com/audio-dog/cogwork/issues/1510).

**Question:** Which features does the chat spec contain, which come later, and which never?

The maintainer decided each row in a grilling session. An agent found the facts and gave a
recommendation for each row. This branch is not for merge.

## Sources

- **t3code:** the vendored copy at `.repos/t3code`, commit `61ee644f16f3` (2026-12-10).
- **The inventory:** [t3code feature inventory](./t3code-feature-inventory.md), 282 rows, written at
  commit `cb0bdcc00b8b` (2026-12-02). t3code has 1,959 commits after it.
- **The audit:** nine agents compared the inventory with the new source. Their reports are in
  [`feature-inventory-audit/`](./feature-inventory-audit/). Each claim there is read in source or
  read in docs. No agent ran t3code.

## Parts

| Part | Areas |
|---|---|
| [conversation](./feature-decisions-conversation.md) | Threads, Projects, composer, turn control, timeline |
| [agent control](./feature-decisions-agent-control.md) | Approvals, plans, models, Harness setup |
| [surfaces](./feature-decisions-surfaces.md) | Git, diffs, files, terminal, browser, pull requests, issues |
| [other](./feature-decisions-other.md) | Subagents, MCP servers, secrets, automation, settings, notifications, usage, search, remote |

## The answers

- **In:** the chat spec has the feature, with a Scenario. An In row of the automation area goes to the
  Workflows spec.
- **Later:** Cogwork wants it. It is not in the spec, and no design may block it.
- **Never:** Cogwork refuses it. The row gives the reason.
- **Out (map):** the feature depends fully on an item that the map put out of scope: remote access,
  mobile, multi-user, pull request review in the app, or a call to a model provider API. It got no
  new decision. Only a local part got one.
- **#1524 decides:** the row was a limit on the agent. No row has this answer now.
  [Grill: what an agent may do, and what the person sees and controls](https://github.com/audio-dog/cogwork/issues/1524)
  decided the three rows on 2026-12-10: see "Rows that #1524 decided".

## Totals

| Answer | Rows |
|---|---|
| In | 291 |
| Later | 88 |
| Never | 3 |
| Out (map) | 53 |
| #1524 decides | 0 |
| #1535 decides (TH-47, a feature that t3code does not have) | 1 |
| **Total** | **436** |

A script counted the rows of the four part files. A feature that has two answers is two rows. Each
row is one feature.

## Rows that #1524 decided

Changed on 2026-12-10. The decisions and their facts are in the
[resolution](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332) of that
ticket, and in ADR 0054.

| ID | Answer | Decision |
|---|---|---|
| AQ-14 | Never | AM-05. An agent cannot answer the approval request of a second thread. |
| SC-11b | In | AM-06. The merge and review Tools check the host, the write access, and the head. |
| MS-10b | In | AM-02. Only for a thread in Full access that is not in plan mode. |
| MS-11 | Later | AM-12. New row: a switch for an MCP server on one thread. |
| MS-12 | Later | AM-12. New row: a list of the tools of an MCP server. |

That ticket also decided that an agent cannot turn on an offer of the settings file (PJ-09, GI-10),
and that no Tool changes a Permission mode (MO-05, MO-06). These are exceptions to R2.

## Rows that #1709 added

Added on 2026-12-15. The decisions are in the
[resolution](https://github.com/audio-dog/cogwork/issues/1709) of
[Grill: the settings system for the machine and for one Project](https://github.com/audio-dog/cogwork/issues/1709),
and in ADR 0062.

| ID | Answer | Decision |
|---|---|---|
| ST-32 | In | SET-02, SET-12. New row: a person can edit the settings and the keybindings in a file, as in t3code. |
| AU-22 | In | SS-02, SET-22. New row: the days that Cogwork keeps the conversation of the thread of a Run. It goes to the Workflows spec. |
| ST-31 | In | SET-21. No new answer. The Tool has the name `settings`, and "preference" is not a term. |

## Rows that #1710 decided

Changed on 2026-12-16. The decisions are in the
[resolution](https://github.com/audio-dog/cogwork/issues/1710#issuecomment-7784791768) of
[Grill: the settings file in the Project folder](https://github.com/audio-dog/cogwork/issues/1710),
and in ADR 0069. No answer changed.

| ID | Answer | Decision |
|---|---|---|
| PJ-09 | In | PF-01 to PF-08. The file is `.cogwork/settings.json` in the Project folder, the **Project file**. The first build has the fields of `t3.json`. |
| PJ-08 | In | PF-09, PF-10. The Project file offers actions, and a person imports one. The import is a copy, as in t3code. |
| GI-10 | In | PF-11, PF-12. A custom worktree command is on only for its exact text. |
| GI-09 | In | PF-06. A Project overrides the cleanup rules in the app only. |

That ticket also decided that the linked paths of `main` go (PF-07). They have no feature row: a
setup action does that work, as in t3code.

## The rules that the maintainer set

1. **R1. Settings.** When a behaviour is In, its setting is In also, as in t3code. A setting of a Later
   feature is Later.
2. **R2. Tools for the agent.** When a feature for the person is In, the Tool that lets the agent do the
   same thing is In. Reason: the chat agent must be able to help a person make a Workflow, so it must
   be able to control the app.
3. **R3. Labs and beta features of t3code** are Later by default.
4. **R4. Harnesses.** Claude, Codex and Cursor. Each other Harness or provider is Later.
5. **R5. The UI of t3code is the model.** The maintainer likes its UI decisions. Many features work
   because of specific UI and interaction details. Cogwork brings those over. The prototype tickets
   use the t3code UI as the model.
6. **R6. Spending.** Cogwork does not spend tokens or money without a choice of the person.

## Decisions that change the Cogwork model

- **D1. Project.** Cogwork takes the t3code model. A **Project** is a folder that a person registers. It
  holds one **Repository**, many, or none. Project replaces the term Workspace. Reason of the
  maintainer: when Cogwork started, most Harnesses worked on one repository; a folder with several
  repositories is now the usual model.
- **D2. Settings file in the Project folder (PJ-09).** In. Data in the file applies immediately. A value
  in the app has priority. A command in the file is an offer. A person imports an action of the file,
  and the import is a copy. A custom worktree command is off until a person turns it on, and it is off
  again when its text changes. Reason: the cost now is lower than the cost later. Changed on
  2026-12-16 (PF-09 of #1710): before, each command was off again when its text changed.
- **D3. Portable handoff (SH-09).** In. When the Harness of a thread changes, the new session gets a
  selection of the earlier conversation. Fork and side chat on Cursor use it.
- **D4. Fallback model (PJ-17).** In, and the maintainer wants it much. As in t3code, a new thread uses
  it when the provider of the default model has no usage left. More than t3code: a thread with a
  person that stops at a limit offers "Continue on (fallback model)". An automatic change for a
  thread that a Trigger started is off by default, and a person can configure it.
- **D5. Many accounts for one Harness (PS-05).** In. A model selection is "account plus model". Proposed
  term: **Harness instance**.
- **D6. Plan mode.** As t3code has it. No control for a person, and no "Implement" button.

## What the agent inferred, and the maintainer accepted

1. **A1.** A feature that is In is In for each of the three Harnesses on which t3code has it.
2. **A2.** Without the built-in browser, a URL in the terminal, a dev server, a link in a reply, and the
   preview URL of a Project action open the system browser.
3. **A3.** New, clone and publish a Project work with GitHub only.
4. **A4.** Import reads the history of Claude Code and Codex.
5. **A5.** AU-15 for Cogwork: a palette command and a CLI command start an agent that reads the logs of
   Cogwork and drafts a bug report for the Cogwork repository. The person files it.
6. **A6.** In a Project with many Repositories, the issue tracker and the Workflow settings stay on the
   Project. The code host comes from each Repository.
7. **A7.** "Thread" is the working word until
   [Grill: the conversation model](https://github.com/audio-dog/cogwork/issues/1525) decides.
8. **A8.** The Feed, the Attention tab and the Item tab got no decision here.

## Corrections to the inventory

The audit found these rows wrong at the new commit:

- **PL-01, PL-03, CO-10.** t3code has no control that lets a person set plan mode. `/plan` and
  `/default` are not commands.
- **MS-01.** A settings page for MCP servers exists now (MS-07).
- **TC-10.** Retry shows only when the preparation of the workspace failed.
- **TC-07.** The person uses a "Force stop" button; the named command is internal.
- **GI-12.** `merge_back` moves the conversation of a fork to its parent thread.
- **ST-02.** Keybindings are on the machine of the environment, not on the device.
- **ST-19.** There is no Beta page; it redirects to Labs.
- **US-04.** A Codex account that connects through ChatGPT shows no limits.
- **AQ-08.** Claude also shows an MCP elicitation as an approval.

## IDs

Each rule (R1 to R6), each model decision (D1 to D6) and each accepted inference (A1 to A8) has an
ID, so that the spec and a build ticket can cite it.

The decision tables hold the final IDs. An audit report gives proposal IDs, and two reports can give
different IDs to one feature. The tables say where two IDs are one feature (for example "CO-26 is
TH-36").

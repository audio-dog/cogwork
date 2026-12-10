# `chrome-devtools-mcp` and `electron-debug-mcp` for the agent check: comparison result

Date: 2026-12-10. Ticket:
[Compare chrome-devtools-mcp and electron-mcp-server for the agent check](https://github.com/audio-dog/cogwork/issues/1534).

**Question.** Which tool does an agent use to look at and drive the app when it checks a pull
request?

**Answer.** `chrome-devtools-mcp` stays. The two tools ran the same Scenario on the same instance.
`chrome-devtools-mcp` needs 5 calls and `electron-debug-mcp` needs 6. The tool list of
`electron-debug-mcp` is 2.3 times larger, and its snapshot of one view is 15 times larger. What only
`electron-debug-mcp` can do gives little for Cogwork, and its `start_app` tool can start the app on
the Data folder of the person.

**Decision.** The `cogwork-app` MCP server stays on `chrome-devtools-mcp`, with two changes: the
version is pinned, and `--no-page-id-routing` removes the page id from each call. Cogwork does not
add `electron-debug-mcp`.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## What was compared

|                     | `chrome-devtools-mcp`                                | `electron-debug-mcp`                                                              |
| ------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------- |
| Version             | 1.16.0 from npm, published 2026-12-09 **[R]**        | 1.15.3, built from commit `3a981aa` of the repository **[R]**                     |
| Repository          | `ChromeDevTools/chrome-devtools-mcp`                 | `amafjarkasi/electron-mcp-server`                                                 |
| npm maintainers     | 3, one of them the Google release account **[R]**    | 1 **[R]**                                                                         |
| Releases            | 5 in the last 7 weeks, one each 1 to 3 weeks **[R]** | 4 minor versions on 2026-10-24, and 1.15.0 on the next day **[R]**                |
| Commits by an agent | not counted                                          | 82 of 138: `cursoragent` 66, `cursor[bot]` 11, `google-labs-jules[bot]` 5 **[R]** |

The name of the candidate is a trap. The repository is `electron-mcp-server`, and its npm package is
`electron-debug-mcp`. The npm package `electron-mcp-server` is a different program from a different
author (`halilural`, version 1.5.1) **[R]**. `npx electron-mcp-server` does not run the candidate.

## How the comparison ran

- **The instance.** `launch-instance.mjs` started the built desktop app on a new Data folder, with
  the environment of the Scenario fixture (`packages/scenarios/src/cogwork.mjs`): an empty home, the
  fake Harness CLIs, and `COGWORK_HOME`. It added `--remote-debugging-port=9444`. The app of the
  person did not run, and `~/.cogwork` did not change **[R]**.
- **The Scenario.** `packages/scenarios/src/providers-list-fake-clis.scenario.mjs`: open the Account
  menu, open Settings, open Providers, check that the three fake CLIs are "Ready", and take a
  picture.
- **The agent.** The agent of this session made each call, with only the tool definitions as its
  guide. `bridge.mjs` held each MCP server open, and `call.mjs` sent one tool call for each step.
  The bridge recorded each call in `calls.jsonl`.
- **The token counts** use the `o200k_base` encoding (`gpt-tokenizer` 4.1.2). A Claude model counts
  differently. The ratio between the two tools is the result, not the absolute number **[I]**.

## The Scenario

| Run                                                        | Calls | Failed calls | Tokens sent | Tokens received |
| ---------------------------------------------------------- | ----- | ------------ | ----------- | --------------- |
| `chrome-devtools-mcp`, as `.mcp.json` has it today         | 7     | 1            | 138         | 1,889           |
| `chrome-devtools-mcp`, pinned, with `--no-page-id-routing` | 5     | 0            | 75          | 1,796           |
| `electron-debug-mcp`, attached to the same instance        | 6     | 0            | 198         | 6,905           |
| `electron-debug-mcp`, `run_script` with the six steps      | 1     | 0            | 249         | 1,003           |
| `electron-debug-mcp`, on an instance that `start_app` made | 6     | 2            | 221         | 1,071           |

All rows are **[R]**. The pictures of the two tools show the same Providers page:
[`chrome-devtools-mcp`](./agent-check-mcp-comparison/chrome-devtools-mcp-providers.png),
[`electron-debug-mcp`](./agent-check-mcp-comparison/electron-debug-mcp-providers.png).

- **`chrome-devtools-mcp`, today.** `list_pages`, `take_snapshot`, three `click` calls with
  `includeSnapshot: true`, and `take_screenshot`. Each `click` returned the next snapshot, so the
  agent did not ask for one. The agent read the three "Ready" rows in the last snapshot. The failed
  call was `take_screenshot` with a `filePath` in `/tmp`: the server permits only the roots that the
  client gives, and the bridge gave none, so only the OS temp folder was permitted.
- **`chrome-devtools-mcp`, with the two changes.** The same calls without `list_pages` and without a
  page id. This run used the line that `.mcp.json` gets, through `npx`, on port 9444.
- **`electron-debug-mcp`, attached.** `attach`, `snapshot`, two `click_ax` calls, `act_and_verify`,
  and `save_screenshot`. `act_and_verify` clicked Providers and made the check in one call. The
  check has no matcher for a role and a name, so the agent wrote a JavaScript expression for it.
- **`run_script`.** It ran the six steps in 100 ms. The agent must know each name before the call,
  and a Scenario with Playwright is the same thing with a proof (`pnpm scenarios:prove`).
- **`start_app`.** The click that opens the Account menu passed. The next `click_ax` call did not
  find the menu item, and the call after it failed for the same reason. A later call passed.
  `click_ax` reads one accessibility snapshot and does not wait **[S]**.

## The context size

| Server                                                              | Tools | Bytes  | Tokens |
| ------------------------------------------------------------------- | ----- | ------ | ------ |
| `chrome-devtools-mcp`, default                                      | 37    | 35,572 | 7,849  |
| `chrome-devtools-mcp --no-page-id-routing`                          | 37    | 32,627 | 7,159  |
| the same, without the performance, emulation, memory, comment tools | 27    | 24,230 | 5,292  |
| `chrome-devtools-mcp --slim`                                        | 3     | 1,042  | 234    |
| `electron-debug-mcp`                                                | 111   | 71,431 | 16,162 |

All rows are **[R]**. `electron-debug-mcp` also sends 409 tokens of instructions, and it has no
switch that makes its tool list smaller **[S]**.

The snapshot of the home view is 418 tokens from `chrome-devtools-mcp` and 6,242 tokens from
`electron-debug-mcp` **[R]**. The second is a flat list of 130 nodes in indented JSON, with the
ignored nodes and each text two times. With `depth: 6` it is 2,772 tokens.

For the Scenario, the tool list and the calls together are 9,030 tokens with `chrome-devtools-mcp`
and 23,674 tokens with `electron-debug-mcp`. An agent that knows each name does not need the
`snapshot` call, and the total is then 17,423 tokens.

A Harness that loads a tool definition only when the agent needs it removes the cost of the tool
list **[I]**. The technical disposition has the heuristic for that: **Relieve crowding with a
loading mechanism, never a scoping gate.** For that reason the decision does not remove tool
categories from `chrome-devtools-mcp`.

## What only `electron-debug-mcp` can do, and what it gives for Cogwork

- **It starts the app.** `start_app` has no parameter for the environment. The app gets the
  environment of the MCP server **[S]**. Without `COGWORK_HOME` in that environment, the app starts
  on `~/.cogwork`, the Data folder of the person. With it, the Data folder is the same folder for
  each start, and something else must make the fake Harness CLIs. `start_app` uses Electron 29, an
  optional dependency of the package, unless `ELECTRON_PATH` names the Electron 43 of Cogwork
  **[S]**. It adds `--disable-gpu` to each start **[R]**. With `COGWORK_HOME` and `ELECTRON_PATH`
  set, the start on a new Data folder passed, and `stop_app` stopped the app and its daemon **[R]**.
- **It reads the main process.** `main_state` and `evaluate_main` passed with `inspectMain` **[R]**.
  The first `evaluate_main` call failed: `require` is not defined in the main process. The main
  process of Cogwork is a relay between the window and the engine daemon, and the daemon is a
  different process that the tool cannot reach **[S]**.
- **It reads the IPC traffic.** `ipc_tap` and `get_ipc_log` passed **[R]**. A request from the
  window is readable JSON with its tag, for example `ReportProcessHealth`. An answer from the daemon
  is an array of byte values, which an agent cannot read. One `get_ipc_log` call returned 2,163
  tokens.
- **The desktop log gives more.** `<Data folder>/desktop/logs/main.log` holds the output of the main
  process and of the engine daemon **[R]**. An agent reads it as a file, with no MCP server.

## Faults and risks of `electron-debug-mcp`

- `click_ax` does not report a name that matches more than one node. It gives each node a score (an
  equal name, then a name that contains the text), clicks the first node with the best score, and
  reports a success **[S]**. `click_ax` with the name `Claude Code` and no role clicked a text node
  on a page where two buttons and two switches have that text in their name **[R]**. Playwright
  stops on that condition.
- The tool list has tools that an agent check does not need and that can do damage:
  `attach_by_pid` and `find_apps` reach each Electron app of the machine, `get_clipboard` and
  `set_clipboard` reach the clipboard of the person, `evaluate_main` runs code in the main process,
  and `ipc_fuzz_and_verify` sends bad input to each IPC channel **[S]**.
- A search of the source that ran found no network call out of the machine and no install script
  **[S]**. The search is not a full audit, and it is for commit `3a981aa` only.
- A failed check is data and not a tool error: `assert_ui` returned `pass: false` with the text of
  the page **[R]**. That part is good.

## Facts about `chrome-devtools-mcp`

- `.mcp.json` runs `chrome-devtools-mcp@latest`. Version 1.8.0 (2026-08-25) made `pageId` necessary
  on each page tool **[D]**: 35 of the 37 tools need it **[R]**. That change came with no change in
  the repository. The technical disposition has the heuristic: **Explicit over ambient.**
- A stale `uid` gives a clear error: `Element uid "2_1" not found on page 1` **[R]**.
- `wait_for` is a check in one call. It passes when the text is an accessible name or is in the DOM
  text, and it fails at its timeout **[R]**.
- The server sends usage statistics to Google unless `--no-usage-statistics` is set **[D]**. A
  session of the person on this machine has a process for it **[R]**. The decision does not change
  that: it is not a part of the question.
- The package also has a command line program, `chrome-devtools`, with one command for each tool
  **[D]**. An agent with a shell could use it with no tool list in the context. It did not run in
  this comparison.

## Not verified

- Which roots Claude Code, Codex and Cursor give to an MCP server. With roots, `take_screenshot`
  can write in the checkout.
- The count of calls of an agent that does not know the app. The agent of this session read the
  Scenario first.
- `electron-debug-mcp` from npm. The comparison built the repository source, and did not compare it
  with the npm package.
- Windows and Linux.

## What the comparison found for other tickets

- An agent has no command that starts an instance and keeps it open with a debug port. A Scenario
  closes its instance when the test ends, and the fixture gives no port. `launch-instance.mjs` did
  that work here.
- `apps/desktop/AGENTS.md` names `.codex/config.toml` as the place of the `cogwork-app` server for
  Codex. That file is not in the repository **[R]**.
- In an instance with an empty `HOME`, `app.getPath("home")` of Electron returns the home of the
  person **[R]**. `apps/desktop/src/main/data-folder.ts` uses it only when `COGWORK_HOME` is not
  set **[S]**.

## The files

- [`calls.jsonl`](./agent-check-mcp-comparison/calls.jsonl): each call of each run, with its tokens.
  The runs are `cdm` (today), `cdm3` (the two changes), `edm` (attached), and `edm2` (`start_app`).
- [`launch-instance.mjs`](./agent-check-mcp-comparison/launch-instance.mjs) and
  [`instance.mjs`](./agent-check-mcp-comparison/instance.mjs): the instance.
- [`bridge.mjs`](./agent-check-mcp-comparison/bridge.mjs),
  [`call.mjs`](./agent-check-mcp-comparison/call.mjs) and
  [`toolsize.mjs`](./agent-check-mcp-comparison/toolsize.mjs): the MCP client. They ran from a
  scratch folder with `@modelcontextprotocol/sdk` 1.32.2 and `gpt-tokenizer` 4.1.2.
- [`electron-debug-mcp-run-script.json`](./agent-check-mcp-comparison/electron-debug-mcp-run-script.json):
  the six steps for `run_script`.

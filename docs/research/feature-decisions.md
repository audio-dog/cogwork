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

## The rows

The decisions of this ticket are rows of the data files of the decisions: `docs/decisions/rows/1523-*.json` ([Build the data files of the decisions](https://github.com/audio-dog/cogwork/issues/1769); [pull request 1788](https://github.com/audio-dog/cogwork/pull/1788) puts them on `main`). They hold the 436 feature rows, the rules `FS-R1` to `FS-R6`, the model decisions `FS-D1` to `FS-D6`, and the accepted inferences `FS-A1` to `FS-A8`. The data files are the only place that holds the words of a decision (DC-02). A change to a decision is a pull request to the data files. The tables of the four part files and of this index are in the history of this branch.

## The answers

- **In:** the chat spec has the feature, with a Scenario. An In row of the automation area goes to the
  Workflows spec.
- **Later:** Cogwork wants it. It is not in the spec, and no design may block it.
- **Never:** Cogwork refuses it. The row gives the reason.
- **Out (map):** the feature depends fully on an item that the map put out of scope: remote access,
  mobile, multi-user, pull request review in the app, or a call to a model provider API. It got no
  new decision. Only a local part got one.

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

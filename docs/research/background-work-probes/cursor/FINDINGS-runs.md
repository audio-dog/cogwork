# Cursor: how to run, the files, how the runs went, and what the runs left on the machine

PROTOTYPE, not for a pull request. A part of [the Cursor findings](./FINDINGS.md). The labels are the
labels of that file.

## How to run

```sh
cd docs/research/background-work-probes/cursor
npm install --ignore-scripts          # with the Node.js of the repository first on PATH
../../../../node_modules/.bin/node cursor-credential.mjs status
../../../../node_modules/.bin/node real-cursor.mjs 11
../../../../node_modules/.bin/node run-all.mjs --no-q     # each case except Q, four at a time
../../../../node_modules/.bin/node run-all.mjs Q          # Q waits 330 s
```

The environment:

- `PACKAGES_FROM`: folders with `node_modules/@tanstack/*`, with `:` between them. The default is
  the patched packages of this repository. `run-all.mjs` uses `/tmp/cw1718/published` (the
  published packages with no patch) for each `no-patch-*` run. `NO_PATCH_PACKAGES` changes that
  folder.
- `WAKE_VIA=send`: the wake turn through `session.send` with an input id of Cogwork.
- `SDK_SANDBOX=1`: the sandbox of the SDK is on.
- `TOOL_HINT=prompt`: the prompt of `background-tool` names the Tool.
- `SDK_FROM`, `CURSOR_MODEL`, `PERSON_WAIT_MS`: see the header of `real-cursor.mjs`.

## The files

Each file except `out/*.log` and `package-lock.json` is smaller than 20,000 bytes (the commit hook
`file-token-limit`).

The child program and the adapter:

- `cursor-sdk-child.mjs`: the program that loads `@cursor/sdk`, and the edit in memory (the hook).
- `cursor-child-adapter.mjs`: the text adapter. One turn (`chatStream`) is one run of the SDK agent.
- `cursor-child-connection.mjs`: the child of the thread and its JSON-RPC lines.
- `cursor-background-list.mjs`: the list of background work, the facts, `mark`, `listBackground`,
  `stopBackground`, `stopAllBackground`.
- `cursor-steer-delivery.mjs`: the delivery of a steer, and `abandonSteers()` of Stop.
- `cursor-child-tools.mjs`: `ask-person`, and the handler of a call of a custom tool.
- `cursor-message-text.mjs`: the text of a message of `chat()`.

The driver:

- `real-cursor.mjs`: the entry. It picks the case and runs it. `run-all.mjs`: each case.
- `cursor-probe-setup.mjs`: the packages, the folders, the log, the credential, the facts, the
  checks.
- `cursor-probe-thread.mjs`: the layer of Cogwork above the session: the session, the facts of the
  session, the wake (the two ways), Stop, the mark Tool, the report of a case.
- `cursor-probe-commands.mjs`: the commands of the cases, and the checks of their OS processes.
- `cursor-background-command-tool.mjs`: the Cogwork Tool of choice 3 (`background-command`).
- `cursor-cases-background.mjs` (11, 14), `cursor-cases-subagent.mjs` (11b),
  `cursor-cases-stop.mjs` (12, 15), `cursor-cases-wake.mjs` (13), `cursor-cases-process.mjs` (P),
  `cursor-cases-question.mjs` (Q), `cursor-cases-background-tool.mjs` (`background-tool`).

Other files:

- `raw-wire.mjs`: a raw script with no session. Its results are "ran, with no session":
  `raw-shell.log`, `raw-shell-sdk-1.5.5.log`, `raw-subagent.log`.
- `cursor-credential.mjs`: the credential of the probe (a copy from the transport probe).
- `out/<case>.log`: the full output of the last run of each case.

## How the runs went

- No prompt changed because the model did not follow it. In each run of cases 11 to 15 and P, the
  agent started the command in the background and ended its turn.
- Before the split of the files, each case ran alone, and then in one pass. Some cases needed a
  second run or a third run because of errors in the checks of the driver.
- Case `12-real` changed one time. Its first form (a steer during a foreground command, and a Stop
  1.5 s later) depended on the time that the SDK needs for a steer, and that time is not constant.
  The case now uses a Subagent, because the SDK takes a steer only when the Subagent completed.
- After the split of the files and the changes for the new cases, each case except `Q` ran again in
  one pass (`run-all.mjs --no-q`, 31 runs). 30 passed. `11-mcp-sdk-sandbox` failed, as expected: the
  SDK refuses the tool bridge when its sandbox is on. The logs in `out/` are from that pass, apart
  from the logs below.
- `Q.log` is from the run before the split. `Q` did not run again.
- `no-patch-13-via-send.log` and `no-patch-background-tool.log` are from one run after the pass.
- `background-tool` ran 6 times, and each run passed. `background-tool.log` is from the pass.
  `background-tool-native-shell.log` is from one more run, in which the agent used its shell tool
  for the last command. The logs of three runs were replaced or removed.
- The first run of `13-via-send` failed one check of the driver: the check expected the receipt
  `accepted` for a wake during a turn, and the receipt is `queued`. The check changed.

## What the runs left on the machine

The probe does not delete these folders. They are outside the repository.

- **`~/.cursor/projects/private-var-folders-*-T-bg-cursor-*`**: one folder for each run in which the
  agent used its shell tool. The SDK makes it from the path of the work folder, and it writes
  `terminals/<shell id>.txt` there [R] `11-published.log`. On this machine the full prefix is
  `~/.cursor/projects/private-var-folders-kc-bs5plvy17vg95-j55gcvh7ww0000gp-T-bg-cursor-`. The
  folders of the raw script have the prefix `…-T-bg-cursor-raw-`. The SDK writes these files below
  the home folder of the person, not below the `storeDir` that the probe gives.
- **`$TMPDIR/bg-cursor-*`**: the work folder of each run (`bg-cursor-<6 characters>`,
  `bg-cursor-raw-<6 characters>`) and the state folder of each run (`bg-cursor-state-…`,
  `bg-cursor-raw-state-…`). A state folder has the store of the SDK agent, and the two logs of the
  adapter (`probe.log`, `wire.log`). The adapter does not write the API key or a bearer token to
  these logs.

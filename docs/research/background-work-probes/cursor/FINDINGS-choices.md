# Cursor: the three choices for background work

PROTOTYPE, not for a pull request. A part of [the Cursor findings](./FINDINGS.md). The labels are the
labels of that file.

The published `@cursor/sdk` stops each background shell at the end of its run
([the published SDK and the hook](./FINDINGS-sdk-and-events.md)). So Cogwork has three choices. Each
one ran. This part gives the evidence and the cost of each one. It does not recommend one.

## Choice 1: a patch of `@cursor/sdk` (the hook)

- **What ran.** Cases 11, 14, 15 and P, with the three edits in memory [R] `11.log`,
  `11-stop-one.log`, `14.log`, `15.log`, the five `P-*.log`.
- **What it gives.**
  - The background shell of the agent continues after the turn. The agent uses its own shell tool,
    with no instruction.
  - A start event and an exit event with the shell id and the pid, on the connection, between turns.
  - The id that the agent knows matches the item, so the mark Tool works.
  - The stop of one shell, and the stop of each shell.
  - A foreground command that a steer moves to the background continues, and it is in the list [R]
    `14.log`.
  - It works with the sandbox of the SDK on [R] `11-sdk-sandbox.log`.
- **What it costs.**
  - A third patch, and the maintainer prefers no patch. The patch changes minified text: three
    edits, for each of `dist/esm`, `dist/cjs` and `dist/bundled` [S]
    `.repos/t3code/patches/@cursor__sdk@1.5.5.patch`.
  - The edits depend on one SDK version. The text of the t3code patch is for 1.5.5. The probe has
    its own edits for the text of `dist/esm/187.js` of 1.6.0 [R]. A new SDK version can change the
    file name and the minified names [I].
  - The owner of the process must stop each kept shell: `run.cancel()` and the end of the child
    program do not stop it [R] `15.log`, `P-term-nostop.log`.
  - After a SIGKILL of the child program, a kept shell continues with no owner and no event [R]
    `P-kill.log`.
- **What is not known.**
  - If the edits apply to the next SDK versions.
  - The `dist/cjs` and `dist/bundled` builds, Linux and Windows. They did not run.
  - If Cursor will publish these events. The SDK has an internal `backgroundWorkRegistry` that no
    code of the SDK sets [S] `dist/esm/187.js`.

## Choice 2: no background work after a turn on Cursor

- **What ran.** The published SDK with no hook [R] `11-published.log`, `15-published.log`,
  `raw-shell.log`, `raw-shell-sdk-1.5.5.log`.
- **What it gives.**
  - No patch, no list, no wake turn and no mark Tool for Cursor.
  - Stop is `run.cancel()` only: it ends the foreground command and the background shell of the run
    [R] `15-published.log`.
  - The turn holds the thread while the agent waits for a command in the turn.
- **What it costs.**
  - The agent can start a background shell, and the SDK stops that shell at the end of the turn. The
    tool result says `exitCode: 0`. The agent replies with the shell id, as if the shell runs. The
    command does not complete, and no error shows [R] `11-published.log`.
  - In the next turn the agent does not know what occurred: "I do not know that it finished" [R]
    `raw-shell.log`.
  - Cogwork can see the lost shell only in the terminal file of the SDK (`status: aborted`). That
    file is not an API [R] `11-published.log`.
- **What is not known.**
  - If an instruction ("do not use the background mode, wait in the turn") makes the agent wait.
    Not run.
  - The `await` tool of the SDK [S] `options.d.ts` 748. Not run.
  - What a long foreground command does. The shell call of a Subagent had
    `timeoutBehavior: TIMEOUT_BEHAVIOR_BACKGROUND` [R] `raw-subagent.log`. So a command that is
    longer than its time limit can go to the background, and then it stops with the turn [I].

## Choice 3: a Cogwork Tool that starts the background command

- **What ran.** The case `background-tool`, on the published SDK with the hook OFF [R]
  `background-tool.log`, `background-tool-native-shell.log`, and with no TanStack AI patch [R]
  `no-patch-background-tool.log`. It ran 6 times. Three logs stay. The logs of the other three runs were replaced or removed.
- **The Tool.** `background-command` (input `{ command, description? }`) is a custom tool of the
  SDK. The layer of Cogwork starts the command with `child_process.spawn` in the work folder of the
  thread, as the leader of its own process group. It records `background.started { id, kind:
  "command" }` and returns `{ id }` immediately (`cursor-background-command-tool.mjs`).
- **What it gives** [R] `background-tool.log`.
  - No change to `@cursor/sdk`, and no patch of a TanStack AI package.
  - The agent called `mark` with the id of the Tool (`command-1`). After the turn the activity was
    `working`.
  - The command ran after the end of the SDK run (the OS process, by the pid that Cogwork has).
  - The exit came to Cogwork with the real exit code (0) and the output (`done-<tag>`).
  - The report started a wake turn. The agent replied `REPORT-RECEIVED command-1 exit 0 done-<tag>`.
  - Cogwork stopped a second command with SIGTERM to its process group. No OS process stayed, and
    no wake and no turn started for it.
  - The command is a child of the process of Cogwork, not of the child program of the SDK. So the
    end of the child program does not end it [I].
- **Does the agent use the Tool?**
  - With the description of the Tool only, and a prompt that says "It must continue after your turn
    ends": yes, in each of the 6 runs, for the two commands. The prompt did not name the Tool. An
    instruction in the prompt was not necessary (`TOOL_HINT=prompt` did not run).
  - With a prompt that asks for a "BACKGROUND command" (the prompt of case 11): the agent used the
    Tool in 2 of 5 runs, and the background mode of its shell tool in 3 of 5 runs [R]
    `background-tool.log` (the Tool), `background-tool-native-shell.log` and
    `no-patch-background-tool.log` (the shell tool).
- **What the agent does when it uses its shell tool.** The SDK stopped the shell at the end of the
  turn (`status: aborted` in the terminal file). The command did not complete. Cogwork had no item,
  so the activity was `idle`. The agent replied with the shell id, as if the shell runs [R]
  `background-tool-native-shell.log`. This is the cost of choice 2, for each command that the agent
  does not start with the Tool.
- **What it costs, and what it cannot do that the hook can.**
  - The agent decides if it uses the Tool. Cogwork cannot remove only the background mode of the
    shell tool: `shell` is one tool of the SDK [S] `options.d.ts` 748.
  - A foreground command that a steer moves to the background is a command of the shell tool. The
    published SDK stops it at the end of the run [I, from `15-published.log` and row 6 of the event
    table].
  - The agent does not get the output as it gets the output of its shell. The Tool returns the id
    only. The output comes in the report (the probe sends the first 2000 characters), or Cogwork
    must give a Tool that reads it [I].
  - The command does not go through the shell tool of the SDK. So the sandbox of the SDK and its
    rules for a command do not apply. Cogwork must start the command in the sandbox of the Run and
    apply its own permission [I]. In the probe the command ran in the process of the driver, with
    `/bin/sh -c`.
  - Cogwork owns one more process tree for each thread: the stop at a Stop, at the end of the
    thread, and after a crash of Cogwork [I].
- **What is not known.**
  - Other models, and a longer conversation. Each run used the model `default` and a new thread.
  - If a stronger description, or an instruction of the system, makes the agent use the Tool each
    time.
  - The Tool with the sandbox of the SDK on. A custom tool runs there [R] `11-sdk-sandbox.log`, but
    this case did not run with it.
  - If a Subagent of the SDK gets the Tool.

## The same facts in one table

| Question                                  | Choice 1: a patch               | Choice 2: no background work | Choice 3: a Cogwork Tool            |
| ----------------------------------------- | ------------------------------- | ---------------------------- | ----------------------------------- |
| A patch of `@cursor/sdk`                  | Yes                             | No                           | No                                  |
| A command continues after the turn        | Yes [R]                         | No [R]                       | Yes, if the agent uses the Tool [R] |
| The agent needs to choose a Tool          | No                              | No                           | Yes                                 |
| A shell of the shell tool after the turn  | It continues [R]                | It stops, with no error [R]  | It stops, with no error [R]         |
| The exit code and the output              | The hook, the terminal file [R] | Not applicable               | Cogwork has them [R]                |
| The stop of one item                      | `shell.abort()` [R]             | Not applicable               | A signal to the process group [R]   |
| A steer moves a command to the background | It continues [R]                | It stops with the turn [I]   | It stops with the turn [I]          |
| Work after a SIGKILL of the child program | It continues, no event [R]      | None                         | It continues, Cogwork owns it [I]   |

# The environment and the API key of the child process

Part of [the SDK in a child process that the sandbox starts](./cursor-sdk-live-turn-child-process.md),
which is a part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The case numbers
are those of [what ran](./cursor-sdk-live-turn-child-process-proof.md).

## The working folder and the environment

The ticket asks for the working folder and the environment that the shell of the agent gets. The
working folder and the environment of the child were the same in each of the 46 runs that have a
report. The environment of the shell of the agent was the same in each of the 44 runs with no sandbox
of the SDK [R].

| Process                | Working folder            | Environment variables                                                                                                             |
| ---------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| The driver             | The folder of the probe   | 70 to 73. Two are for the driver only: `PROBE_HOST_ONLY`, and `CURSOR_API_KEY` with a value that is not a key.                    |
| The child              | The folder of the sandbox | 9: `HOME`, `LANG`, `PATH`, `TMPDIR`, `USER`, and `PWD`, `SHLVL`, `_`, `__CF_USER_TEXT_ENCODING`. No variable of the driver only.  |
| The shell of the agent | The folder of the sandbox | 44: the 9 of the child, and 35 more. No variable of the driver only, no `CURSOR_API_KEY`, and no value that contains the API key. |

- **The sandbox sets the environment of the child.** The provider gives a command a short list of
  variables (`PATH`, `HOME`, `LANG`, `LC_ALL`, `TMPDIR`, `TEMP`, `TMP`) and the names of `passEnv`
  [S, `@tanstack/ai-sandbox-local-process`]. The other four of the child come from `sh` and from
  macOS.
- **The program gives the working folder to the SDK explicitly** (`local.cwd`), from its own working
  folder (**Explicit over ambient**).
- **The 35 more variables have two sources.**
  - The SDK sets some for the command: `CURSOR_AGENT`, `CURSOR_CONVERSATION_ID`, `CURSOR_REQUEST_ID`,
    `CURSOR_RIPGREP_PATH`, `AGENT_TRANSCRIPTS`, `__CURSOR_SANDBOX_ENV_RESTORE`, `FORCE_COLOR`,
    `NO_COLOR`, `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_0`, `GIT_CONFIG_VALUE_0`,
    `NODE_DISABLE_COMPILE_CACHE` [I, from the names].
  - The shell of the person sets others. The SDK starts `/bin/zsh` [R, the process list], and that
    shell reads the start files of the person: `NVM_DIR`, `PYENV_ROOT`, `PNPM_HOME`, `SSL_CERT_FILE`,
    `ZSH` and `LS_COLORS` are each set in `~/.zshrc` of this machine [S]. The source of each other
    name was not examined.
- **So the sandbox does not decide the full environment of the command of the agent.** A variable that
  the engine does not pass to the child does not reach the shell of the agent from the engine. A
  variable that `~/.zshrc` exports does. This agrees with the decision that Cogwork has no restriction
  layer of its own, and that an agent in Full access can do what the person can
  ([the permission modes](https://github.com/audio-dog/cogwork/issues/1689)). The build must not
  describe the environment of the child as the environment of the agent.
- **With the sandbox of the SDK on, the shell of the agent has 87 variables** [R, case 12]. The 43
  more are proxy settings (`HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `SOCKS_PROXY`,
  `GIT_SSH_COMMAND`), cache folders (`NPM_CONFIG_CACHE`, `PNPM_STORE_PATH`, `CARGO_TARGET_DIR`), and
  marks of the SDK (`CURSOR_SANDBOX`, `CURSOR_ORIG_UID`). The working folder is the same.

## The API key

The driver reads the credential and gives the key to the adapter as a value. The adapter puts it in
the params of `open`, which is one line on the stdin of the child. The program gives it to
`Agent.create` as the `apiKey` option. This is what t3code does: its `open` frame carries the
`AgentOptions` [S, `CursorAgentSdkWorkerProtocol.ts`].

In each real run [R]:

- The key was not in a value of the environment of the child, and not in its arguments.
- The environment of the child had no variable with `cursor` in its name. The driver had
  `CURSOR_API_KEY` set to a value that is not a key, and the run passed: the SDK used the option.
- The environment of the shell of the agent had no `CURSOR_API_KEY`, and no value that contains the
  key.

In 8 measured runs, no file of the store of the SDK, of the logs of the probe, or of the working
folder contained the key [R]. The log of the lines replaces the key and the `mcpServers` entry before
it writes a line.

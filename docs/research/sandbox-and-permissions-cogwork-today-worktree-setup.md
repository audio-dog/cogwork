# Sandbox and permissions today: the Worktree setup sandbox

Part of [sandbox-and-permissions-cogwork-today.md](./sandbox-and-permissions-cogwork-today.md).
Date: 2026-12-09. Commit: `18e512be7`.

**Labels.** Each row is **read in source** at the `path:line` it gives, unless the row says **ran**,
**read in docs**, or **inference**. `SB` is `apps/cli/src/platform-setup-sandbox.ts`. `FS` is
`apps/cli/src/platform-worktree-fs.ts`.

## 1. What runs in it, and when

| Fact | Source |
| --- | --- |
| Worktree setup has two kinds of step: a linked path (a symlink into the Worktree) and a setup command of the Workspace. | `packages/engine/src/worktree.ts:128-145` |
| Each linked path runs `/bin/sh -c 'mkdir -p -- "$1" && rm -f -- "$2" && ln -s -- "$3" "$2"'` in the sandbox. | `FS:25`, `:128-137` |
| Each setup command runs `/bin/sh -c <command>` in the sandbox, with the Worktree as the working directory. | `FS:152` |
| Each step has a deadline of 30 minutes. A failed step is not retried (exit failure). | `FS:17`, `:111-125`; test `apps/cli/src/platform-setup-command.test.ts:12` |
| Setup runs when the engine prepares a Worktree, and when a Run calls the `worktree-setup` Tool. One setup runs at a time for each Run Worktree. | `packages/engine/src/worktree.ts:148`, `:315`, `:333`; `packages/engine/src/workflow-run-engine-tools.ts:70-71`, `:178` |
| The Tool description tells the agent that setup runs "outside the Run's sandbox. It runs in the engine's setup sandbox". | `packages/engine/src/worktree-setup-tool.ts:22-23` |
| The daemon and the CLI command for Worktrees use the Seatbelt layer. A test fixture and a sensor script use an unconfined layer or the same layer. | `apps/cli/src/platform.ts:393-399`; `apps/cli/src/rpc.ts:376`; `apps/cli/src/worktree-commands.ts:58`; `apps/cli/src/platform-fixtures.ts:177` |

## 2. The full Seatbelt profile

The profile that `seatbeltArguments` makes (`SB:66-82`). The test has the same text
(`apps/cli/src/platform-setup-sandbox.test.ts:100-108`).

```scheme
(version 1)
(allow default)
(deny file-write*)
(allow file-write* (literal "/dev/null") (literal "/dev/tty") (literal "/dev/stdout") (literal "/dev/stderr") (regex #"^/dev/fd/[0-9]+$") (regex #"^/private/tmp/pnpm-[a-z-]+-[0-9]+(/|$)") (subpath (param "WORKTREE")) (subpath (param "TEMPORARY")))
(deny file-write* (subpath (param "WORKTREE_GIT")))
(deny file-link)
(deny job-creation)
(deny lsopen)
(deny appleevent-send)
(deny user-preference-write)
(deny system-fcntl (fcntl-command 80 110))
(deny file-ioctl (ioctl-command 2147578994))
(deny network-outbound (remote unix-socket (subpath (param "DAEMON_SOCKETS"))))
```

Parameters: `WORKTREE` is the real path of the Worktree. `TEMPORARY` is the temporary folder of the
step. `WORKTREE_GIT` is `<Worktree>/.git`. `DAEMON_SOCKETS` is the real path of the folder of the
daemon socket (`SB:76-80`, `:159-162`).

The command is `/usr/bin/sandbox-exec -p <profile> -D… -- <argv>` (`SB:117-121`, `:175-179`).

## 3. Each allow and each deny

| Rule | Effect | Reason that the code or the commit gives | Source |
| --- | --- | --- | --- |
| `(allow default)` | File read, process start, and network stay allowed. | No comment. | `SB:71` |
| `(deny file-write*)` | No file write, except the allow rule below. | Commit `a0ef7a7d8`: "A planted symlink or an edited setup script could then write anywhere the user can." | `SB:72` |
| Allow 5 devices | `/dev/null`, `/dev/tty`, `/dev/stdout`, `/dev/stderr`, `/dev/fd/<n>` | Commit `d682825db` removed `/dev/dtracehelper` and the devices of other terminals. | `SB:30-36` |
| Allow `WORKTREE` | Writes in the Worktree. | — | `SB:67-68` |
| Allow `TEMPORARY` | Writes in the temporary folder of the step. | Commit `90174cb79`: "Each setup step gets its own TMPDIR, removed after the step; the /private/tmp and engine TMPDIR grants are gone." | `SB:67-68`, `:163-174` |
| Allow pnpm lock folders | Writes in `/private/tmp/pnpm-<name>-<uid>`. | Comment: "pnpm 12 takes its store and install locks in `/private/tmp/pnpm-<name>-<uid>` and ignores TMPDIR, so every install fails without this grant. The directories hold lock files and no code." | `SB:38-40` |
| Deny `WORKTREE_GIT` | No write to `<Worktree>/.git`. | Commit `a0ef7a7d8`: "writes only to the worktree (not its .git entry)". | `SB:49` |
| `(deny file-link)` | No hard link. | Commit `d682825db`: "Deny hard links, launchd jobs, Launch Services, Apple Events, preference writes…" | `SB:50` |
| `(deny job-creation)` | No launchd job. | Same commit. | `SB:51` |
| `(deny lsopen)` | No Launch Services open. | Same commit. | `SB:52` |
| `(deny appleevent-send)` | No Apple Event. | Same commit. | `SB:53` |
| `(deny user-preference-write)` | No preference write. | Same commit. | `SB:54` |
| Deny `fcntl` 80 and 110 | No "make compressed" and no "transfer extents". | Comment: "The fcntl commands change a file through a read-only descriptor, which file-write* does not cover." | `SB:42-43`, `:46-47`, `:55` |
| Deny `ioctl` 2147578994 | No terminal input injection. | Constant name `terminalInputInjection`. | `SB:44`, `:56` |
| Deny Unix sockets below `DAEMON_SOCKETS` | No connection to the daemon control socket. | Commit `90174cb79`: "so a setup step cannot call daemon RPCs." | `SB:57` |
| Order of the rules | Each deny is after each allow. | Comment: "Seatbelt applies the last matching rule, so each deny stays after every allow." | `SB:46` |

## 4. Each special case

| Special case | Fact | Source |
| --- | --- | --- |
| pnpm 12 lock folders | One regex grant. Added on 2026-12-07 after "Worktree setup parked every cogwork and colony item that it prepared". | `SB:38-40`; **ran** `git log -1 --format=%b 7cbcb2fa9` (Refs #1605, #1607, #1524) |
| Shared pnpm store | No grant at this commit. Commit `d682825db` removed the pnpm home, cache, and state grants: "`~/Library/pnpm` holds the pnpm and node shims on the user's PATH and the store shared with every other project, so a setup step could plant code that later runs without a sandbox. pnpm 12 keeps its store in the worktree when the shared store is not writable." | **ran** `git log -1 --format=%b d682825db` |
| Daemon socket | The folder of the socket is resolved through missing parts. A resolve error other than `NotFound` fails the step. | `SB:107-115`, `:159-162`; **ran** `git log -1 --format=%b 52bdb4784` |
| `TMPDIR` | A new folder with prefix `cogwork-setup-` for each step. The step gets `TMPDIR` set to it. | `SB:163-179` |
| Removal of the `TMPDIR` | `/bin/rm -rf` runs below the same profile. Comment: "The step can still be running detached and swapping symlinks into its TMPDIR, so the removal runs under the same profile: an unconfined recursive delete would follow them." | `SB:123-143` |
| Only the system `sandbox-exec` | Comment: "Only the system copy: a sandbox-exec found on PATH could be a binary the agent planted." | `SB:27-28` |
| A host with no `sandbox-exec` | Setup fails and runs nothing: "Worktree setup runs only in the macOS sandbox". | `SB:153-158`; test `apps/cli/src/platform-setup-sandbox.test.ts:183` |
| Daemon inside another sandbox | `sandbox-exec` exits with code 71 and one exact line. Cogwork maps it to a message that tells the person to start the daemon outside that sandbox. | `SB:84-97`; `FS:14` |
| Environment | The step gets the full daemon environment (`extendEnv: true`). Only `TMPDIR` changes. | `SB:175-179` |
| Debris removal | Cogwork removes a debris path only when its real parent is in the Worktree root. | `FS:138-151` |

## 5. The threat that the code and the commits state

| Threat | Text | Source |
| --- | --- | --- |
| The agent controls the Worktree content that setup runs. | "Worktree setup ran linked paths in the daemon process and setup commands as plain shell children, on worktree content the agent controls. A planted symlink or an edited setup script could then write anywhere the user can." | **ran** `git log -1 --format=%b a0ef7a7d8` (Refs #1578) |
| Code that a setup step plants and that runs later with no sandbox. | "a setup step could plant code that later runs without a sandbox" | **ran** `git log -1 --format=%b d682825db` |
| A setup step calls daemon RPCs. | "so a setup step cannot call daemon RPCs" | **ran** `git log -1 --format=%b 90174cb79` (Refs #1605) |
| A detached process changes symlinks in the `TMPDIR`. | See the removal row above. | `SB:123-124` |
| A planted `sandbox-exec` on `PATH`. | See the row above. | `SB:27` |

## 6. What the profile does not restrict

| Item | Fact | Label |
| --- | --- | --- |
| File read | Allowed for each path that the user can read (`(allow default)`, and no read deny). | **read in source** `SB:69-75` |
| Network | Allowed, except Unix sockets below the daemon socket folder. | **read in source** `SB:57`, `:71` |
| Environment variables | Not filtered. | **read in source** `SB:175-179` |
| Git metadata of a linked Worktree | The Git folder of a linked Worktree is outside the Worktree, so a setup step cannot write it. | **inference** from `SB:72-73` and `packages/engine/src/external-harness-runtime-launch.ts:124-149` |
| Linux and Windows | Setup does not run. | **read in source** `SB:153-158` |

## 7. Relation to the sandbox of the Run

**Read in source.** The Operating Instructions tell the agent: "The sandbox denies writes to the
package manager's store, so `pnpm install` fails inside the Run", and that the `worktree-setup` Tool
runs setup "outside the sandbox"
(`packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md:70`). The setup sandbox also
denies writes to the shared pnpm store (section 4). No Cogwork setting in the Claude Code settings or
in the Codex arguments names the pnpm store: the deny in a Run comes from the native sandbox of the
Harness, which allows writes only to the checkout and the `--add-dir` paths (**inference** from
`packages/claude-code/src/harness-native-arguments.ts:40-62` and
`packages/engine/src/external-harness-runtime-launch.ts:151-169`).

Size (**ran** `wc -l`): `SB` 184 lines, `FS` 165 lines, `platform-setup-sandbox.test.ts` 296 lines,
`platform-worktree-fs.test.ts` 439 lines, `platform-setup-command.test.ts` 29 lines. History
(**ran** `git log --format='%h %ad %s' --date=short -- apps/cli/src/platform-setup-sandbox.ts`): five
commits from 2026-12-05 to 2026-12-07.

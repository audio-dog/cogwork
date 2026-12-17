# Probes for the Cogwork Tool endpoint

PROTOTYPE code for
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).
It is on a research branch and it is never merged. The result note is
[`../cogwork-tool-endpoint.md`](../cogwork-tool-endpoint.md).

A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor. A
**Cogwork Tool** is a function in the daemon that an agent calls. The **Tool host** is the one
module that runs each call (ADR 0058).

## Layout

| Folder      | Content                                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| `endpoint/` | The endpoint: the Cogwork Tool value, the Tool host, the one file that names `effect/ai`, the probe Tools, and the process. |
| `client/`   | A small MCP client, and the checks that need no Harness.                                                                    |
| `claude/`   | The driver of Claude Code, the output of each case, and `FINDINGS.md`.                                                      |
| `codex/`    | The driver of Codex, the output of each case, and `FINDINGS.md`.                                                            |
| `cursor/`   | The driver of Cursor, the output of each case, and `FINDINGS.md`.                                                           |
| `all/`      | The driver that runs the three Harnesses against one endpoint at the same time.                                             |

| File                       | Content                                                                      |
| -------------------------- | ---------------------------------------------------------------------------- |
| `endpoint/cogwork-tool.ts` | A Cogwork Tool as an Effect value, the Tool failure, and the calling thread. |
| `endpoint/tool-host.ts`    | The Tool host: tokens, the Tool list of a thread, a call, and the call id.   |
| `endpoint/mcp-endpoint.ts` | **The adapter file.** The only file that names `effect/ai`.                  |
| `endpoint/probe-tools.ts`  | The Tools of the probe.                                                      |
| `endpoint/daemon.ts`       | The process: one HTTP server on `127.0.0.1` with `/mcp` and `/control`.      |

## How to run

Use the Node.js of the repository: `<repository>/node_modules/.bin/node` (26.13). It runs a `.ts`
file with no build step.

```sh
cd docs/research/cogwork-tool-endpoint-probes
COGWORK_PROBE_PORT=47730 ../../../node_modules/.bin/node endpoint/daemon.ts   # prints LISTENING <origin>
../../../node_modules/.bin/node client/scripted-checks.mjs http://127.0.0.1:47730
../../../node_modules/.bin/tsc -p tsconfig.json                              # the type check
```

The three Harnesses against one daemon at the same time. `CURSOR_ROUTE=T` gives the Cursor agent
custom tools in the place of an `mcpServers` entry:

```sh
CURSOR_ROUTE=T ../../../node_modules/.bin/node all/run-together.mjs      # all/out/together.log
```

With no `COGWORK_PROBE_PORT`, the daemon takes a free port. The MCP endpoint is `<origin>/mcp`.

## The `/control` route

`/control` is for a driver only. It has the place of the calls that the owner of a Harness process
makes inside the daemon. `client/mcp-client.mjs` has a function for each one.

| Request body                                           | Result                                                   |
| ------------------------------------------------------ | -------------------------------------------------------- |
| `{ op: "issue", thread, harness, process, tools: [] }` | `{ token }`: a new token for a Harness process           |
| `{ op: "revoke", token }`                              | `{}`                                                     |
| `{ op: "records" }`                                    | `{ records }`: each call that the Tool host got          |
| `{ op: "state" }`                                      | `{ marks, started, questions }`                          |
| `{ op: "answer", id, answer }`                         | `{ answered }`: the answer of the person to `ask-person` |

A record has `thread`, `harness`, `process`, `tool`, `input`, `meta` (the `_meta` of the
`tools/call` request), `callId`, `protocolVersion`, `client`, `handling` (`ran`, `repeated`,
`wrong-input`, `not-listed`), `ok`, `at` and `millis`.

## The Tools of the probe

| Tool                | Shape                                                                                                 | Read-only | Destructive | Open-world |
| ------------------- | ----------------------------------------------------------------------------------------------------- | --------- | ----------- | ---------- |
| `thread-read`       | Only reads. Names the calling thread. `thread: "missing"` fails with `not-found`.                     | yes       | no          | no         |
| `thread-attachment` | Only reads. The result has an image: the left half is blue, the right half is yellow.                 | yes       | no          | no         |
| `thread-mark`       | Sets a state. A second call with the same mark changes nothing.                                       | no        | no          | no         |
| `thread-start`      | Starts a thing. Each call that runs starts one more. The Tool host runs it one time for each call id. | no        | no          | no         |
| `result`            | In the list of a thread that owes a result only.                                                      | no        | no          | no         |
| `ask-person`        | Waits until `/control` gets `answer`. In the list of a Codex thread and a Cursor thread only.         | no        | no          | no         |
| `wait-seconds`      | Waits `seconds` (0 to 900), then returns.                                                             | yes       | no          | no         |
| `fail-with-retry`   | Always fails: reason `rate-limited`, with `retryAfterSeconds: 120`. Takes no input.                   | yes       | no          | no         |
| `outside-write`     | Stands for a write to an outside system.                                                              | no        | yes         | yes        |

A Tool is in the list of a thread only when the `issue` request names it.

## Rules for each driver

1. **The entry.** The adapter writes one MCP server entry with the name `cogwork`: the address
   `<origin>/mcp` and the header `Authorization: Bearer <token>`. It gives no other Tool of Cogwork,
   and it opens no tool bridge of `@tanstack/ai-sandbox`.
2. **The token.** The driver asks `/control` for one token when it starts a Harness process, and it
   revokes the token when that process ends. A token is in memory only: do not write it to a file
   or to a log.
3. **Labels.** Each claim in `FINDINGS.md` has one label: **[R]** ran, **[S]** read in source,
   **[D]** read in docs, **[I]** inference. For [R], name the log file. For [S], give the file and
   the line.
4. **Logs.** `out/<case>.log` is the full output of the last run of a case. It has the wire
   messages that prove the claim, and no token.
5. **No patch.** A driver must not change `node_modules` or a patch file. If a case needs a change
   to a package, stop that case and report the seam that failed.
6. **Small usage.** Use the smallest model of the Harness that passes the case.
7. **Language.** Write `FINDINGS.md` in ASD-STE100 Simplified Technical English with the terms of
   the glossaries. Write `@tanstack/ai-harness` in full for the package.

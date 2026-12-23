# 0041 — Node built-ins that Effect requires live in one edge module

- **Status:** accepted
- **Date:** 2026-12-01
- **Amends:** ADR [0038](./0038-oxlint-and-oxfmt-replace-biome-and-official-rules-win.md) decision 7

## Context

ADR 0038 decision 7 and the Suppressions section of `CODING_STANDARDS.md` forbid a lint
suppression. The `effecttsgo/node-builtin-import` rule reports an import of a Node built-in that has
an Effect replacement: `fs`, `path`, `child_process`, `http`, `https`, `console`, `timers`, `stream`,
and `crypto`. The rule has no options and no allowlist.

Some Effect constructors require one of these built-ins:

- `NodeHttpServer.layer` and `NodeHttpServer.make` take a `node:http` server factory.
- `NodeStream.fromReadable` and `NodeSink.fromWritable` take a Node stream.

A file that calls these constructors must import the built-in, and so must suppress the rule. Before
this decision, nine files had the suppression, and some of them did not need it.

## Decision

1. **A built-in that has an Effect replacement is replaced.** Use the `Path` service, `FileSystem`,
   `Effect.yieldNow`, and the other Effect services.
2. **A built-in that an Effect API requires lives in one edge module for each built-in in each
   package.** The module is named `node-<builtin>.ts`. It is the only file in the package that imports
   the built-in, and the only file with the `nodeBuiltinImport` suppression comment. It exports
   functions that hide the built-in, so that its callers see only Effect types.
3. **A guard test pins the list.** `configs/lint/tests/node-builtin-edges.test.mjs` runs in
   `test:rules`. It fails when a tracked file other than an edge module has an `@effect-diagnostics`
   comment for `nodeBuiltinImport` or `*`, at any severity. It also fails when an edge module is not
   named for the one built-in that it imports.

The only edge module is:

- `apps/cli/src/node-http.ts` — `loopbackServerLayer` and `loopbackServer`, which give the
  `node:http` server factory to `NodeHttpServer.layer` and `NodeHttpServer.make`, and
  `oauthCallbackServerLayer`, which also closes the connections that remain open 1 second after
  the server closes.

The process profile transport in `apps/cli/src/process-profile-ipc.ts` opens fd 3 and fd 4 with
`node:net`, which the rule does not report. Do not open them with `node:fs`: a read of a pipe then
waits on a worker thread, and the daemon cannot exit until a request comes.

## Considered Options

- **Keep the suppression in each file that needs it.** Rejected: nothing stops a new suppression, and
  a reviewer cannot see the full list.
- **Turn the rule off for some globs in `oxlint.config.ts`.** Rejected: ADR 0038 forbids a narrower
  rule condition, and a glob hides every built-in in those files, not only the one that Effect
  requires.
- **Write our own rule with an allowlist.** Rejected: ADR 0038 decision 5 prefers the official rule.
  The guard test gives the same protection with less code.

## Consequences

- A new edge module, or a new suppression, changes the guard test. A reviewer sees each change to
  the list.
- `node:os`, `node:url`, and `node:net` are not reported by the rule, so they need no edge module.

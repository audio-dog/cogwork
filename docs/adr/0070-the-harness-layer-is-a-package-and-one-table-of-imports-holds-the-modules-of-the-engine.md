# 0070 — The Harness layer is a package, and one table of imports holds the modules of the engine

- **Status:** accepted
- **Date:** 2026-12-16
- **Decided in:** [#1532](https://github.com/audio-dog/cogwork/issues/1532), with the maintainer. The
  resolution comment on that ticket has the table of decisions (CS-01 to CS-32, DL-01 to DL-17) and
  each fact with its source.
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md),
  [0056](./0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md),
  [0058](./0058-the-daemon-serves-the-cogwork-tools-from-one-mcp-endpoint.md),
  [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md), 0068 and 0069.
- **Amends:** ADR [0038](./0038-oxlint-and-oxfmt-replace-biome-and-official-rules-win.md) (the
  `import` plugin comes on for one rule), ADR 0061 (the place of the Harness interaction module and
  of its process record), ADR 0056 (the place of the Thread store), and ADR
  [0015](./0015-one-control-store-with-engine-owned-migrations.md) (the Data folder gets the process
  record). ADRs 0068 and 0069 get the place of their new parts. Each one has a dated note.
- **Not verified:** each check ran only on a small probe folder.
  [#1751](https://github.com/audio-dog/cogwork/issues/1751) builds the checks on the real
  configuration. The rule "the adapter contract does not require a child process" is an inference.
- **Amended by:** ADR
  [0072](./0072-each-harness-adapter-passes-one-test-set-and-a-recording-is-the-proof-of-a-live-run.md)
  (2026-12-18). One more package, `harness-testing`, holds the cases of the Harness test set, the
  replay, the command that records and the fake Harness CLIs. It imports `harness` and `contracts`,
  and each adapter package and `scenarios` use it for tests only. The recordings of a Harness are
  files in its adapter package.

## Context

`packages/engine/src` holds 498 files and 100,815 lines, and 384 of its entries are in one flat
folder (ran). A name prefix is the only grouping, and a prefix does not give the system: the `run-`
files are three systems, and the `workflow-` files are five. No two files import the values of each
other in a cycle. But when the 231 source files are sorted into 36 systems, 27 of those systems are
one group in which each system reaches each other system. Nothing checks an import between two
systems.

The three Harness packages import the engine: they take the Run budget, the Credential store and
the subagent runner (ran). ADRs 0053 and 0061 make one shared layer, the **Harness interaction**
module, for the chat and for the AFK system, and the rule is that this layer knows no Run, no Claim,
no result and no queue. Today nothing but a review holds such a rule.

The rework writes the chat new and deletes most of the Workflow machinery (ADR 0048). New code needs
a place from its first commit, and the code that stays must not move two times.

The references, read in source. t3code (`61ee644f`) and opencode sort the server by domain folder,
with flat files and one module for each service. t3code makes a package only for a seam with many
adapters (`provider-core`, and one package for each provider) and for code that has more than one
consumer. Neither one checks an import between the folders of its server: t3code has 91 pairs of
folders that import each other, and opencode has 38. The layout is a **convergence**. The pairs are
evidence against a layout that has no check.

These rules exist on `main` and stay: a file has 20,000 bytes at most, a file name is kebab-case, an
`index.ts` that only exports again is permitted only as the entry of a package, no `types.ts`, and
one service module exports the shape, the tag, `make` and `layer`.

## Decision

### The packages

```text
packages/
  contracts/       the wire schemas, the RPC contract, the Setting definitions, the fold of a thread
  harness/         new: the Harness interaction module, and the contract that an adapter implements
  harness-claude/  new: replaces claude-code
  harness-codex/   new: replaces codex-cli
  harness-cursor/  new: replaces cursor-acp
  engine/          src/<module>/<file>.ts
  ui/  process-diagnostics/  scenarios/
apps/
  cli/             the `cogwork` command and the daemon host
  desktop/         renderer/src/features/<feature>/
```

- **`harness` holds the shared layer:** the Harness interaction module, the contract that an
  adapter implements, the capabilities that an adapter declares, the function that calculates the
  activity, and the record of the processes that the module started. Of the workspace packages, it
  imports only `contracts`. So it cannot import the code of a Run, of a Claim, of a result or of the
  queue, which is all in the engine.
- **The selection of a portable handoff is a pure function in `harness`,** and its delivery is one
  call of the adapter contract (ADR
  [0068](./0068-a-portable-handoff-gives-a-session-the-part-of-the-conversation-that-it-did-not-see.md)).
  The rule that selects a Session when the Harness of a thread changes is there too.
- **An adapter package imports only `harness` and `contracts`.** What an adapter takes from the
  engine today comes to it as data through the contract. Each adapter package is made new, and the
  old package goes when its Harness moves.
- **The adapter contract does not require a child process.** The owned runtime comes back later as
  one more adapter.
- **The engine stays one package.** A layer of it becomes a package when one of three things is
  true: a second consumer outside the engine needs it, the time of the engine tests is a problem
  again after the deletions, or a rule exists that lint cannot hold.
- **`apps/cli` is the host.** It holds the entry, the platform layers, the Node edge modules, the
  RPC transport and the commands. An implementation there that uses only Effect services moves to
  its engine module: the `Git` implementation, the worktree code, and the Credential store file.
- **The renderer of the desktop app has one folder for each feature,** and a route composes
  features. It is built new from the layout catalog of
  [#1535](https://github.com/audio-dog/cogwork/issues/1535), and an old flat file goes with its
  replacement.

### The modules of the engine

A module is one folder: `src/<module>/<file>.ts`. A module folder is flat, and it has no `index.ts`.
A file name says its kind, and a test is next to its source.

The modules are in five layers, and an import goes down only.

| Layer   | Modules                                                                                                                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| top     | `cogwork-tools`, `performance`, `daemon`                                                                                                                                                                |
| vendors | `github`, `linear`, `slack`, `granola`                                                                                                                                                                  |
| AFK     | `triggers`, `work-item-state`, `coordination`, `scheduler`, `runs`, `workflows`, `stacks`, `start-over`                                                                                                 |
| chat    | `chat-queue`                                                                                                                                                                                            |
| base    | `sqlite`, `control-store`, `thread-store`, `threads`, `events`, `settings`, `projects`, `harness-accounts`, `git`, `connections`, `plugins`, `mcp`, `issue-tracker`, `source-control`, `request-budget` |

One table of modules is the authority for this list. It gives, for each module, the modules that it
can import. A build ticket that adds or divides a module changes the table in the same pull request.

- **A vendor module implements ports.** No lower module imports it, and the composition root
  connects the two. This removes the cycles of today between the tracker port, Connections, and the
  GitHub and Linear code.
- **Three places stay apart:** `harness` holds a session and its activity, `chat-queue` holds the
  queue of a chat thread, and `runs` holds the life of a Run.
- **`coordination` does not import `runs`.** A Claim names its holder as data (ADR 0055). The link
  from a Work item to a thread is one record in `threads`, and no module reads it to decide.
- **Three modules decide when a Run starts:** `work-item-state`, `scheduler` and `coordination`.
  Each other AFK module only observes or records (ADR 0059).
- **`cogwork-tools` holds the Tool host and the one file that names `effect/ai`** (ADR 0058).
- **`thread-store` has its own `SqlClient` and `threads.db`.** `sqlite` holds one schema convergence
  for the Control store, the Thread store and the telemetry store. `harness` gets the Thread store
  as a service.
- **`harness-accounts` holds the record of each Harness account and the checks of an account** (ADR
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)).
  The check itself is a call of the adapter contract.
- **The process record is one file at the root of the Data folder.** The next boot needs it, so it
  is a record and not cache.
- **The Skills that Cogwork ships are files in the engine package,** in place of the
  Operating-instructions packages.

### The checks

Each check is an official rule or tool (ADR 0038, decision 5).

- **Between packages:** the `exports` field, the declared dependencies, and `turbo boundaries` in
  CI.
- **Inside a package:** `oxlint.config.ts` makes one `no-restricted-imports` rule for each module
  from the table of modules. What the table does not allow is refused.
- **`import/no-cycle` is on.**
- **The table applies to source files.** A test file and a fixtures file are free inside their
  package. A source file never imports a fixtures file.
- **Knip runs in CI** for unused files, exports and dependencies. The entry of the engine exports
  only what a host needs.

### The order of the move

- **The root of `src/` is the list of what is left.** A file in a module folder never imports a file
  at the root.
- **Code that stays moves when new code first needs it,** in a pull request that only moves files.
  Code that stays and that no new code needs moves last.
- **The build ticket that replaces a system deletes all that goes with it** in the same change. The
  list for each file is [the rework deletion list](../spec/rework-deletion-list.md).

## Considered Options

- **Four engine packages: a base, the chat, the Workflows, and the Tools with the daemon.** Not
  taken now. The package graph would hold the direction, each package would hide its private files,
  and Turborepo would cache the tests of each one. But the base has no single purpose and a wide
  interface, each package must export its test support, and a wrong line between packages costs
  more than a wrong line between folders while the rework still moves those lines. No reference does
  it. The table of modules is the dependency list of such a package, so the later step is a move.
- **The shared layer as a module folder of the engine.** Rejected. A lint pattern can be wrong, and
  an import of a package that is not a dependency cannot compile. The first draft of
  [#1526](https://github.com/audio-dog/cogwork/issues/1526) mixed the two systems, so a review alone
  did not hold this rule.
- **Folders with no check, as in t3code and opencode.** Rejected. Their folders import each other
  in pairs, and the engine of today shows the same result.
- **A lint rule of our own that resolves each import.** Rejected. A probe showed that a rule of our
  plugin can read the file path and the import, but ADR 0038 prefers the official rule, and the
  official rule does the job on a flat module folder.
- **dependency-cruiser or eslint-plugin-boundaries.** Not taken. Each one is a second lint tool
  beside Oxlint.
- **An `index.ts` as the public interface of a module.** Rejected. It hides where code is, and it
  makes import cycles. The cost is in the Consequences.
- **All code that stays moves last,** as the ticket first said. Rejected. New code needs the `Git`
  service and the Control store on its first day, so the rule "a module file never imports a root
  file" would need a list of exceptions.

## Consequences

- **The package graph does not hold all of the rule for the shared layer.** `contracts` holds the
  wire schemas of a Run and of a Claim, and `harness` imports `contracts`. So `harness` can still
  name the type of a Run. A review holds that part. If a review fails, `contracts` gets a second
  entry that exports only the schemas of the shared layer, and the Harness packages import only that
  entry.
- **A module has no private file.** Each file of a module is open to the modules that can import
  it. A module that needs private files is a reason to make it a package.
- **A file move changes a service tag.** A tag has the form
  `@cogwork/<package>/<module-path>/<ClassName>`, and the engine has 88 of them.
- **The rule reads the text of an import, not the resolved path.** So an import between modules has
  the form `../<module>/<file>`, and a module folder has no deeper folder.
- **`import/no-cycle` does not report a cycle of type-only imports.** The engine has such cycles
  today, and this decision does not require a change to them.
- **`turbo boundaries` is experimental,** and it reports 37 issues in `configs/` today. #1751
  corrects them.
- **The written rules change with #1751:** the rule against barrel files (a module folder is now the
  rule), and the two agent patterns that name a module path.
- **Test support stays in the package.** The `testing` folder and the fixtures files import across
  modules with no rule.

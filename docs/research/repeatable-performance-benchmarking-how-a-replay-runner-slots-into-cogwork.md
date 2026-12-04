## 4. How a replay runner slots into cogwork

The engine's seam is already the right shape:

- **A harness runner is a small interface** whose load-bearing member is
  `run: (request) => Stream.Stream<AgUiEvent, HarnessError, HarnessRunnerEnv>`
  (`packages/engine/src/harness.ts:223-235`). Runners register as a plain array —
  `harnessRunners = [cursorRunner(...), codexRunner(...), providerRunner(...)]`
  (`apps/cli/src/rpc.ts:82-86`) — provided to `Harness.layer`
  (`packages/engine/src/harness.ts:455`). A `replayRunner` is a fourth element.
- **The recording already exists.** Every harness event of every run is persisted:
  `RunRecorder.record` encodes the event to JSON and appends
  `{ seq, type, name, data, atMillis }` (`packages/engine/src/run-recorder.ts:68-93`;
  `packages/contracts/src/run.ts:64-71`) via one SQLite insert
  (`apps/cli/src/ledger.ts:439-455`) into `run_events`
  (`packages/engine/src/control-store-schema.ts:134-144`, primary key `(run_id, seq)`, indexed
  `at`). `atMillis` per event means recorded pacing is available: replay at recorded speed by
  sleeping the inter-event deltas, or divide the deltas for multiplied speed. One retention
  caveat: rows older than 30 days are deleted at boot
  (`packages/engine/src/control-store.ts:100,586-589`), so a stream worth keeping as a fixture
  must be exported out of the store (a checked-in NDJSON file of decoded `AgUiEvent`s is the
  natural fixture format).
- **The decode-and-refeed seam is proven.** `RunRecorder.replay` already reads a settled run's
  rows and decodes each back into the very `AgUiEvent` a live subscriber saw — its own comment:
  "A settled run reads back through the same seam it was written through"
  (`packages/engine/src/run-recorder.ts:96-106`) — and the daemon uses it to serve history to
  every watch (`packages/engine/src/daemon.ts:159`). A replay runner is that same decode,
  pointed at the _front_ of the pipeline instead of the back: emit the decoded events as its
  `run` stream, and everything downstream — executor fold (`Stream.runFoldEffect`,
  `packages/engine/src/executor.ts:781`), recorder, ledger insert, event bus, NDJSON socket,
  Electron IPC, renderer fold — is the real code under real load.
- **Prior art for the runner itself is in the tests.** `executor.test.ts` builds complete
  `HarnessRunner`s from canned event arrays: `testRunnerDefaults` supplies capabilities,
  catalog, readiness, and preflight (`packages/engine/src/executor.test.ts:574-611`), and the
  simplest runner is `run: () => Stream.fromArray(events)` (`executor.test.ts:614-624`;
  `harness.test.ts:281` and following do the same with `Stream.empty` / `Stream.fail`). A
  production replay runner is this test double plus: a fixture loader (NDJSON file or a source
  `run_id` in a copied control store), pacing (`Stream.mapEffect` with a scaled
  `Effect.sleep` on the recorded deltas, or unpaced for saturation tests), and a fan-out knob
  (N concurrent replays to simulate 6–8 agents — the scheduler and executor already fork one
  fiber per run).
- **The headless composition exists too.** `engineTestLayer` wires bus + ledger + recorder +
  session store with a pluggable ledger core
  (`packages/engine/src/testing/engine-test-layer.ts:16-27`), and the daemon takes the SQLite
  ledger as an injected layer (`packages/engine/src/daemon.ts:315`,
  `apps/cli/src/rpc.ts:301`) — so a bench entry point can run daemon-side replay with the real
  SQLite ledger, no Electron, and measure engine-side stages in isolation from the renderer
  when wanted.
- **What to measure during replay** is the observability doc's subject: spans already name
  every service method, `Metric.timer` histograms are the missing piece, and counters make the
  machine-independent gate (events, inserts, frames, folds per replayed fixture) — see
  `docs/research/effect-observability-for-performance.md`.

Two honest caveats for option (a) in this codebase. First, replay exercises the pipeline but
not the agent subprocesses themselves — spawn cost, sandbox, git worktree churn, and the
provider runner's per-file `git diff` subprocesses (bottleneck survey §1) are outside a
replayed stream and need either component benches or a recorded file-event fixture of their
own. Second, k6's maintenance warning applies: a recorded fixture couples to the `AgUiEvent`
schema; the forward-compat guard in `RunRecorder.replay` (drop what no longer decodes) makes
stale fixtures fail soft, so fixtures should assert their decoded event count to fail loud
instead.

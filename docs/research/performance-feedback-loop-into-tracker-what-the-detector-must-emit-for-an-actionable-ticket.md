## 4. What the detector must emit for an actionable ticket

### Thresholds vs baselines

Sentry's metric alerts name the three options: fixed thresholds ("when you have a clear idea of
what constitutes good or bad performance"), percent-change against a comparison window, and
anomaly detection against a learned baseline
([metric alert config](https://docs.sentry.io/product/alerts/create-alerts/metric-alert-config/)).
For a single-user local daemon, start with **fixed thresholds on a small enumerated set of
signals** — "Enumerate before you model"
(`docs/agents/technical-disposition.md:129-136`) — and let a baseline (e.g. trailing 7-day
median stored beside the Control store) replace a threshold only where a fixed number keeps
being wrong. The detector must be deterministic code: "could two runs on the same input
disagree, and would that disagreement be a bug?" (`docs/agents/technical-disposition.md:186`).

The raw signals largely exist: the engine already meters runs in flight, budget used,
budget-exhausted ticks, and job outcomes (`packages/engine/src/scheduler.ts:30-41`), and the CLI
wires Effect metrics/traces/logs to OTLP when `OTEL_EXPORTER_OTLP_ENDPOINT` is set
(`apps/cli/src/telemetry.ts:22-48`). What is missing is any *local consumer* of these metrics —
today they only leave the process.

### The ticket body

Triage verifies claims by reproducing them (`triage-agent/INSTRUCTIONS.md:72`); a performance
claim is only verifiable if the ticket pins down what was measured. Emit:

- **Fingerprint marker** (machine line, see §3) plus a human `Signal:` line naming metric,
  subsystem, and direction.
- **The numbers**: observed value, threshold or baseline it broke, window, unit, and how many
  consecutive windows fired. Sentry's parameterization lesson inverted: values leave the
  *fingerprint* but must be *in the body*.
- **Reproduction context**: runs in flight and budget used at detection time (the scheduler
  gauges), workspace count, app version / commit sha, machine load (CPU count, load average,
  free memory). audiodog's equivalent is the alarm ARN + state reason
  (`alarm-to-issue-pipe-spec.md:188-194`).
- **The offending snapshot on disk, by path.** Because "cogwork runs single-user and local.
  One machine" (`docs/agents/product.md:63-65`), the triage and implement agents run on the same
  machine that detected the regression — a CPU profile or span dump written under `~/.cogwork/`
  (e.g. `perf/<fingerprint>/<timestamp>.cpuprofile`) is directly readable by the agent, no
  upload store needed. The body carries the path; the file carries the weight. (This is the one
  part that breaks if the daemon ever goes remote — an accepted cost under "take the shape that
  survives the turn you can see coming," since the *ticket contract* survives even when the
  attachment mechanism must change.)
- **What it should NOT contain**: a diagnosis, file paths into the source, or a prescribed fix —
  brief durability rules (`AGENT-BRIEF.md:9-17`), and diagnosis is triage's job.

Acceptance criterion for the eventual brief writes itself from the same data: "the signal
returns under X over window W." That is also the close condition — which is why machine perf
tickets should be linked `Refs #n`, with closure owned by the detector observing recovery
(audiodog's VERIFY, `agent-dev-loop-spec.md:219`; the `Refs` seam already in
`implement-agent/INSTRUCTIONS.md:122`).

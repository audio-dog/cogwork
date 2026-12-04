## 5. Dispositional constraints that shape the feature

- **This _is_ the proactive layer's shape.** "The general loop is sense → classify → schedule →
  act → record" and nothing may assume sense means polling a tracker
  (`docs/agents/product.md:28-30`); the north star is minting a ticket from real-world context
  and carrying it to a PR unattended (`docs/agents/product.md:32-34`). A performance sensor is
  the cheapest first non-tracker sensor. The gate that comes with it: "gated on precision rather
  than recall: a wrong ticket costs more trust than a missed one"
  (`docs/agents/product.md:89-91`). Bias every threshold toward silence.
- **Deterministic detector, model-free filing.** "Models are for intelligence; the engine is for
  everything else" and "utility calls skip the harness"
  (`docs/agents/technical-disposition.md:181-187,201-204`). The model enters at triage, where
  synthesis is actually needed.
- **Enforce at the mechanism.** Dedup, rate caps, and the one-ticket-per-fingerprint invariant
  are filer code, not prompt instructions (`docs/agents/technical-disposition.md:249-254`).
- **Bound the resource, not the axis** (`docs/agents/technical-disposition.md:297-300`): cap
  filings per day and open machine tickets per fingerprint; do not cap how many _signals_ the
  detector may watch.
- **Autonomous with override.** The loop's posture is inform-and-offer-override, and quality
  problems are solved by better self-halt judgment, not new human gates
  (`docs/agents/technical-disposition.md:287-293`, ADR 0007). Filing at `needs-triage` keeps the
  existing confidence gate as the only gate.
- **Tracker stays authoritative.** Dedup state read from the tracker, not a parallel store
  (`docs/agents/technical-disposition.md:227-233`, ADR 0003).
- **The open cost/latency-vs-correctness fork** (`docs/agents/technical-disposition.md:324-328`)
  cuts at this feature twice: an unattended pipeline where nobody is waiting weakens the urgency
  of latency regressions (priority default `medium` is probably right), and the detector's own
  overhead must not become the regression it reports.
- **No speculative machinery.** First slice: a handful of engine-side signals with fixed
  thresholds, one filer, one origin label. Baselines, renderer/desktop signals, and profile
  attachment schemes wait for the first ticket the thin version files badly.

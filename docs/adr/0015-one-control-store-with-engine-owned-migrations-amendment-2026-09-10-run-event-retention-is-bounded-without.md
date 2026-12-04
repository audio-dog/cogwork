## Amendment (2026-09-10) — run-event retention is bounded without breaking owned transcripts

The required run-event retention existed as a 30-day event cutoff. It deleted individual events from
every Run. That was unsafe for an owned-transcript Session, whose conversation exists only in those
events, and it did not stop a recent event flood from filling the store.

**Retention runs once at boot and removes whole Runs of events.** A Run is eligible only when it is
terminal, has an end time, and belongs to an opaque-handle Session. An eligible Run is pruned when it
ended more than 30 days ago. The remaining eligible event data has a 256 MiB soft budget, measured as
the encoded `data` bytes. If it exceeds that budget, the oldest whole Runs are pruned until it fits.
Running Runs and every owned-transcript Run are exempt. Tracker state is not available at store boot
and does not create another exemption.

**Pruning removes history, not the Run.** The Run row, immutable Run Plan, and Session remain. The Run
reports zero retained events and records `eventsPrunedAtMillis`, so a history reader can distinguish
removed history from a Run that never recorded an event. No folded transcript or other second copy is
created.

**New stores use incremental auto-vacuum.** Boot enables it before creating a new Control store and
requests bounded incremental reclamation after pruning. Existing stores keep their current auto-vacuum mode:
deleted pages can be reused, but boot never runs a blocking full `VACUUM` to retrofit them.

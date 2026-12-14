# Prior art: A service level objective on wait time, with an alert

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

**What it is.** A service level indicator (SLI) is a measurement of what the user gets. A service level objective (SLO) is a target for that measurement in a time window. An alert on the SLO tells a person when the service uses its error budget too fast. For queues and pipelines the usual indicator is freshness: how old the oldest item that is not processed is, or the proportion of items processed in a time limit.

**Facts**

- Monitoring must answer two questions: "what's broken, and why?" The first is the symptom. The second is a cause. `read in docs` https://sre.google/sre-book/monitoring-distributed-systems/
- Black-box monitoring "is symptom-oriented and represents active—not predicted—problems". White-box monitoring uses the internals of the system (logs, instrumentation) and can find "imminent problems, failures masked by retries". `read in docs` https://sre.google/sre-book/monitoring-distributed-systems/
- "it's better to spend much more effort on catching symptoms than causes". `read in docs` https://sre.google/sre-book/monitoring-distributed-systems/
- Data processing pipelines "tend to care about throughput and end-to-end latency ... How long does it take the data to progress from ingestion to completion?" `read in docs` https://sre.google/sre-book/service-level-objectives/
- Freshness SLI for a pipeline: "The proportion of the data that was updated more recently than some time threshold." The pipeline records a watermark with the time of the update. `read in docs` https://sre.google/workbook/implementing-slos/
- Most pipeline freshness SLOs have one of these forms: "X% of data processed in Y", "The oldest data is no older than Y", "The pipeline job has completed successfully within Y". `read in docs` https://sre.google/workbook/data-processing/
- Measure end to end. An SLO for each stage "doesn't capture your customer's experience or the end-to-end health of your system". Each stage can report that all is well while the data is lost between two stages. `read in docs` https://sre.google/workbook/data-processing/
- "Alerting on the symptom (versus the cause) reduces monitoring gaps." `read in docs` https://sre.google/workbook/data-processing/
- Burn rate "is how fast, relative to the SLO, the service consumes the error budget". A burn rate of 1 uses all the budget in the SLO window. `read in docs` https://sre.google/workbook/alerting-on-slos/
- Recommended start values: page at 2% of the budget in 1 hour (burn rate 14.4) and at 5% in 6 hours; open a ticket at 10% in 3 days. The alert with multiple windows and multiple burn rates also checks a short window (for example 5 minutes), so the alert stops soon after the fault stops. `read in docs` https://sre.google/workbook/alerting-on-slos/
- An alert strategy has four properties: precision, recall, detection time, and reset time. `read in docs` https://sre.google/workbook/alerting-on-slos/

**How a person finds a stuck unit of work**

- The alert fires and tells the person that items wait too long. The pipeline documents should have a system diagram that shows the status of each stage, and a view of "how many work units are failing, stuck, or slow". `read in docs` https://sre.google/workbook/data-processing/
- "It's also useful to be able to trace a unit of work through the system while analyzing its counters and statistics." `read in docs` https://sre.google/workbook/data-processing/
- Monitoring "should be quick to identify the reason(s) why a pipeline is delayed". The SLO alert does not do this; white-box data does. `read in docs` https://sre.google/workbook/data-processing/ and https://sre.google/sre-book/monitoring-distributed-systems/

**Limits**

- The alert shows the symptom. It does not show the cause. A person needs white-box data to find the cause. `read in docs` https://sre.google/sre-book/monitoring-distributed-systems/
- For a service with a low rate of requests, one failed request can be a very high burn rate (the book example: 10 requests each hour, one failure, a 1,000x burn rate for a 99.9% SLO). The alert pages too much, or the person learns "too late". `read in docs` https://sre.google/workbook/alerting-on-slos/
- Artificial traffic (probes) helps a low-traffic service, but "if an issue affects real users but doesn't affect artificial traffic, the successful artificial requests hide the real user signal". `read in docs` https://sre.google/workbook/alerting-on-slos/
- A coverage indicator that the pipeline exports "may miss records that our pipeline did not know about due to misconfiguration". `read in docs` https://sre.google/workbook/implementing-slos/
- Black-box monitoring is "fairly useless" for a problem that has not started. `read in docs` https://sre.google/sre-book/monitoring-distributed-systems/
- The indicator finds only the waits that its definition includes. If it measures the time to the start of a Run, it does not see work that is not complete after the Run. `inference`
- If the code that calculates the indicator runs in the same loop that stopped, the indicator stops also. An independent measurement is necessary. `inference`

**Map to the classes** (`inference`)

| Class | Result | Reason                                                                                                                                                              |
| ----- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1    | finds  | An item that waits longer than the target is counted for any cause, known or unknown; the alert does not name the defect.                                           |
| C2    | finds  | An end-to-end indicator sees the wait when each system reports that all is well.                                                                                    |
| C3    | finds  | A Park is a wait until a person acts, if the indicator counts a parked item as not complete.                                                                        |
| C4    | finds  | Only an indicator that measures the age of the oldest item whose Trigger condition is still true sees this; an indicator that stops at the start of a Run does not. |
| C5    | finds  | The item waits, so the indicator counts it; the alert does not name the branch.                                                                                     |
| C6    | finds  | The item waits, so the indicator counts it; the alert does not name the base branch.                                                                                |
| C7    | finds  | An item behind an orphan lease becomes old and goes above the limit.                                                                                                |
| C8    | finds  | An indicator that reads the provider state directly sees a true condition with no Run, and does not use the processed record.                                       |
| C9    | finds  | The age of the oldest item increases while the poll does not run, if a process other than the poll measures it.                                                     |

## 1. What established practice says, and why

### Chromium: lab benchmarking over recorded-and-replayed real content

Chromium's performance framework, Telemetry, structures every benchmark as real application
scenarios ("stories" — scrolling, clicking, executing JavaScript) replayed against **recorded**
web content, and states the rationale in one line: "Use Web Page Replay to get repeatable test
results" (Telemetry README,
<https://chromium.googlesource.com/catapult/+/HEAD/telemetry/README.md>). Web Page Replay
(WprGo) is "a performance testing tool written in Golang for recording and replaying web pages
… currently used in Telemetry for Chrome benchmarking purposes"
(<https://github.com/catapult-project/catapult/blob/main/web_page_replay_go/README.md>); the
same directory ships a `deterministic.js` injected at replay time to pin the remaining sources
of nondeterminism. The shape is exactly candidate (a): record real traffic once, then replay it
through the full real system in a controlled lab, so successive runs differ only by the code
under test.

### V8: why not synthetic benchmarks

V8 retired its own Octane suite because synthetic workloads stop being representative and start
being optimization targets. The retirement post's key statements: benchmarks like Octane
"are insufficient methods of measuring real-world speed and create incentives … to
over-optimize narrow use cases and under-optimize generic cases", Octane "doesn't match the
idioms and patterns employed by most modern frameworks", and Octane-derived heuristics "led to
performance degradations in modern frameworks such as Ember"
(<https://v8.dev/blog/retiring-octane>). What replaced it is measurement against real web pages
and real workloads. Applied here: a hand-written synthetic event generator (uniform event sizes,
uniform pacing) is the Octane trap; replaying *recorded* streams keeps the workload shaped like
the defect actually encountered — token-sized text deltas, monotonically growing diffs, bursts.

### k6: recorded sessions as the source of realistic load

Grafana k6's authoring guide recommends recordings precisely where flows are too complex to
script faithfully: "Testers commonly use recordings to avoid writing complex tests from scratch
… such as end-to-end (E2E) tests with dozens or hundreds of requests", and its realism guidance
is to capture natural behavior, not synthetic sweeps ("Browse as a user would… Focus on the most
common use cases")
(<https://grafana.com/docs/k6/latest/using-k6/test-authoring/create-tests-from-recordings/>).
It also names the cost: recorded tests "are difficult to maintain" as the system changes — a
real con for option (a), mitigated in cogwork's case because the recording is already produced
as a side effect of every run and re-recording is free.

### The consensus against option (c) as the measurement layer

None of the sources above measures in production traffic to attribute a delta to a change; all
of them move the workload into a controlled, repeatable lab first. Real-user measurement exists
in the industry (RUM, field data) but as *detection and validation* — finding regressions and
confirming that lab wins reached users — not as the before/after instrument, because the
workload is different on every sample and the environment is uncontrolled. For cogwork the
noise floor is worse than a web page's: each live run's event stream depends on an LLM's output,
so before and after are never the same workload at all, and each sample costs tokens.

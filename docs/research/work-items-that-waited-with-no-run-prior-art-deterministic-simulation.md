# Prior art: Deterministic simulation tests with injected faults (FoundationDB, TigerBeetle VOPR, Antithesis)

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

**What it is.** The real code runs in a simulated environment in which a seed controls all sources of nondeterminism: time, network, disk, scheduling, and random numbers. The simulation injects faults and runs random workloads, and checks assertions and properties. A failure has a seed, so a person can run exactly the same sequence again.

**Facts**

- FoundationDB: "the real database software is run, together with randomized synthetic workloads and fault injection, in a deterministic discrete-event simulation." `read in docs` (paper, SIGMOD 2021) https://www.foundationdb.org/files/fdb-paper.pdf
- FoundationDB needs from the code: "All database code is deterministic; accordingly multithreaded concurrency is avoided". "all sources of nondeterminism and communication are abstracted, including network, disk, time, and pseudo random number generator." The production implementation is "a simple shim to the relevant system calls". `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- FoundationDB simulates a full cluster "within a single-threaded process". `read in docs` https://apple.github.io/foundationdb/testing.html
- FoundationDB fault kinds: "machine, rack, and data-center level fail-stop failures and reboots, a variety of network faults, partitions, and latency problems, disk behavior (e.g. the corruption of unsynchronized writes when machines reboot), and randomizes event times". `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- FoundationDB "buggification": the code gives the simulation points where it can inject "unusual (but not contract-breaking) behavior", for example an error from an operation that usually succeeds, or a delay. `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- FoundationDB test oracles: assertions in the workloads and in the code, and a recovery check: return the modeled environment "to a state in which recovery should be possible and verifying that the cluster eventually recovers". `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- FoundationDB coverage macros (`TEST(condition)`) report how many simulation runs reached a condition. `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- A discrete-event simulation "can run arbitrarily faster than real-time" because it moves the clock to the next event. `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- TigerBeetle VOPR: "all non-deterministic parts of the system are stubbed out. This includes the clock, network, and disk operations." A seed and the Git commit reproduce a failure. The VOPR can "drop and reorder packets, partition the network, or corrupt reads and writes". `read in docs` https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/internals/vopr.md
- TigerBeetle keeps its assertions on in production. The simulator adds checkers, for example that the data files of replicas are identical. `read in docs` https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/internals/vopr.md
- TigerBeetle safety mode injects faults at random on each tick. It "does not check all liveness properties", because each partition heals at some time and each replica restarts at some time, so a stuck condition can clear by chance and stay "undetected". `read in docs` (blog by the authors) https://tigerbeetle.com/blog/2023-07-06-simulation-testing-for-liveness/
- TigerBeetle liveness mode: select a quorum of replicas (the core), restart the core replicas that are down, heal the partitions between them, disable storage faults on them, and make the failures of the other replicas permanent. Then run and check that the core converges. If not, the run fails with "no state convergence". `read in source` https://github.com/tigerbeetle/tigerbeetle/blob/main/src/vopr.zig
- Antithesis runs the full system (the software, its dependencies, the client, and the checkers) in containers in a deterministic environment and injects faults. It does "a form of property-based testing". `read in docs` https://antithesis.com/docs/introduction/how_antithesis_works/
- Antithesis fault types: network (baseline latency, partitions, clogs), node (throttling, pause, termination), thread pausing, clock skips (wall clock only; the monotonic clock does not move), CPU modulation. Thread pausing needs instrumentation of the code. `read in docs` https://antithesis.com/docs/reference/fault_types/
- Antithesis assertion types: `always`, `alwaysOrUnreachable`, `reachable`, `unreachable`, `sometimes`. One failing encounter disproves an `always` assertion. One passing encounter proves a `sometimes` assertion, and a `sometimes` assertion is "listed as failing by default until proven". `read in docs` https://antithesis.com/docs/product/writing_tests/assertions/
- Antithesis liveness: a test calls `ANTITHESIS_STOP_FAULTS <seconds>` to stop the faults and restore the network and the killed containers, then polls and asserts a liveness property (the example in the document: "queued work eventually drains"). The `eventually` and `finally` test commands give a pause at the end of a timeline. `read in docs` https://antithesis.com/docs/product/writing_tests/pausing_faults/

**How a person finds a stuck unit of work**

- This method finds a stuck unit before release. It does not examine a production system. `inference`
- A failed liveness check gives a seed (and for TigerBeetle the commit) that replays the same run. TigerBeetle logs a cause such as "no liveness, core replicas cannot view-change". `read in source` https://github.com/tigerbeetle/tigerbeetle/blob/main/src/vopr.zig
- Antithesis shows each property (the `message` of the assertions) as passed or failed in a report, and each bug is "perfectly reproducible". `read in docs` https://antithesis.com/docs/product/writing_tests/assertions/ and https://antithesis.com/docs/introduction/how_antithesis_works/

**Limits**

- FoundationDB: "Simulation is not able to reliably detect performance issues". It is "unable to test third-party libraries or dependencies, or even first-party code not implemented in Flow". `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- FoundationDB: defects in a dependency such as the file system or the operating system, "or misunderstandings of their contract", cause defects that the simulation does not find. `read in docs` (paper) https://www.foundationdb.org/files/fdb-paper.pdf
- Antithesis: the test environment has "no internet access". A dependency is a real service in a container or a mock, and a service that cannot be put in a container (the example: AWS S3) must be a mock. `read in docs` https://antithesis.com/docs/reference/dependencies/
- Antithesis: an `always` assertion "cannot be proved with perfect certainty by any number of passing encounters". `read in docs` https://antithesis.com/docs/product/writing_tests/assertions/
- A fault kind that is not in the model does not occur in the test. A real external system (a provider API, an agent CLI, a model) behaves only as its mock does. `inference`
- The method needs a property to check. If no one writes "each matched item gets a Run or a Park in a time limit", the simulation does not fail on that. `inference`

**Map to the classes** (`inference`)

| Class | Result       | Reason                                                                                                                                                       |
| ----- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1    | prevents     | A defect in simulated engine code fails an assertion or a liveness check before release, if a property includes that behaviour.                              |
| C2    | prevents     | If the simulation runs the two systems together, a liveness property across them fails when one stops admission in the other.                                |
| C3    | cannot touch | The real sandbox, the installer, and the agent CLI are outside the simulation, so the test sees only the faults that their model includes.                   |
| C4    | cannot touch | The output of the agent comes from a model outside the simulation, and no property can make a decision that the engine does not record.                      |
| C5    | prevents     | If git operations are behind an interface or run in the test environment, random concurrent Runs and process stops reach the branch conflict before release. |
| C6    | prevents     | A simulated provider can change the base branch at a random time, and a liveness check fails if the item then stays with no Run and no Park.                 |
| C7    | prevents     | Process termination is a standard fault, and a liveness check after the faults stop fails if a lease stays with no holder.                                   |
| C8    | prevents     | A workload that makes the same check fail again on the same commit breaks the property "condition true, then a Run or a Park".                               |
| C9    | cannot touch | The cause is not known, so no one can say that the model includes it; a liveness check finds it only if the cause is engine code under a modeled fault.      |

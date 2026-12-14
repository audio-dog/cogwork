# Prior art: Durable execution (Temporal and Restate)

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

**What it is.** A durable execution system records each step of a function in a history (Temporal: Event History; Restate: journal). If the process stops, a different process replays the history and continues from the last recorded step. The server holds the timers, the retries, and the state of each execution, so each started execution has a record that a person can query.

**Facts: Temporal**

- A Workflow Execution "is fully recoverable after a failure". A Replay is the method by which it "resumes making progress". `read in docs` https://docs.temporal.io/workflow-execution
- Schedule-To-Start Timeout: the maximum time that an Activity Task can be in a Task Queue before a Worker starts it. The default is infinity. It does not cause a retry. Temporal recommends that you monitor the `temporal_activity_schedule_to_start_latency` metric instead. `read in docs` https://docs.temporal.io/encyclopedia/detecting-activity-failures
- Start-To-Close Timeout: the maximum time for one Activity Task Execution (one attempt). An Activity must set Start-To-Close or Schedule-To-Close, or the server rejects it. `read in docs` https://docs.temporal.io/encyclopedia/detecting-activity-failures
- "The Temporal Server doesn't detect failures when a Worker loses communication with the Server or crashes. Therefore, the Temporal Server relies on the Start-To-Close Timeout to force Activity retries." `read in docs` https://docs.temporal.io/encyclopedia/detecting-activity-failures
- Schedule-To-Close Timeout: the maximum time for the full Activity Execution with all retries. The default is infinity. `read in docs` https://docs.temporal.io/encyclopedia/detecting-activity-failures
- An Activity Heartbeat is a ping from the Worker. The Heartbeat Timeout is the maximum time between Heartbeats. A value of `0s` (also the value when not set) disables it. `read in docs` https://docs.temporal.io/encyclopedia/detecting-activity-failures
- When a timeout fires, the server does not stop the Activity code on the Worker. The attempt continues, the server discards a late result, and "The next attempt can run at the same time". Activities must be idempotent. `read in docs` https://docs.temporal.io/encyclopedia/detecting-activity-failures
- Workflow Execution Timeout: default infinity. Workflow Run Timeout: default equal to the Workflow Execution Timeout. Temporal does "not recommend setting Workflow Timeouts" in general. `read in docs` https://docs.temporal.io/encyclopedia/detecting-workflow-failures
- Workflow Task Timeout: default 10 seconds, maximum 120 seconds. Its purpose is "to recognize whether a Worker has gone down so that the Workflow Execution can be recovered on a different Worker". `read in docs` https://docs.temporal.io/encyclopedia/detecting-workflow-failures
- Sticky Execution is the default. The server sends Workflow Tasks to the Worker that has the Workflow in its cache. If that Worker does not start the task in 5 seconds (default), the server puts the task back in the original Task Queue. `read in docs` https://docs.temporal.io/sticky-execution
- Default Retry Policy for an Activity: initial interval 1 s, backoff coefficient 2.0, maximum interval 100 × the initial interval, maximum attempts unlimited, no non-retryable errors. A Workflow Execution has no Retry Policy by default. `read in docs` https://docs.temporal.io/encyclopedia/retry-policies
- An Application Failure with `non_retryable` set to `true` stops the retries. The Retry Policy can also list error types that are not retried. `read in docs` https://docs.temporal.io/references/failures
- An error in Workflow code that is not a Temporal Failure fails the Workflow Task. The server retries the Workflow Task and the Workflow Execution stays open. `read in docs` https://docs.temporal.io/references/failures and https://docs.temporal.io/references/workflow-task-errors
- A Signal is an asynchronous write to a running Workflow. The sender gets no result. A handler can block until the Workflow is in a given state (Wait Condition). `read in docs` https://docs.temporal.io/encyclopedia/workflow-message-passing and https://docs.temporal.io/handling-messages

**Facts: Restate**

- Restate records each step in a journal. After a crash it "replays the journal, skipping completed steps and resuming from exactly where it left off". `read in docs` https://docs.restate.dev/foundations/key-concepts
- Invocation status values: `scheduled`, `pending`, `ready`, `running`, `backing-off`, `suspended` (waits for external input such as an awakeable or a sleep), `paused` (stopped until a person resumes it), `completed`. `read in docs` https://docs.restate.dev/services/introspection
- Retries use exponential backoff. The server default is `initial-interval = "50ms"`, `max-attempts = 70`, `max-interval = "60s"`, `on-max-attempts = "pause"`. When the attempts are used, Restate pauses the invocation (a person must resume it) or kills it. `read in docs` https://docs.restate.dev/services/configuration
- The documents do not agree on the default. One page says "By default, Restate does infinite retries". The guide says that an unset retry policy retries with no limit, and that the default policy retries "a limited number of times" and then pauses. `read in docs` https://docs.restate.dev/develop/ts/error-handling and https://docs.restate.dev/guides/error-handling
- A terminal error stops the retries and goes to the caller. `read in docs` https://docs.restate.dev/develop/ts/error-handling
- Inactivity timeout (default 1 minute): the maximum time that Restate waits for a new journal entry before it "considers it stalled" and tells the service to suspend. Abort timeout (default 10 minutes): after that, Restate aborts the execution. `read in docs` https://docs.restate.dev/services/configuration
- An awakeable has a unique ID. An external system resolves or rejects it one time. The handler suspends until then. Signals, awakeables, and workflow promises "survive retries and process restarts". The page names "human approvals" as a use of signals, and its awakeable example sends the ID to a human review. `read in docs` https://docs.restate.dev/develop/ts/external-events
- "For long waits, combine the primitive with a durable timer to implement a timeout." There is no timeout if the code does not add one. `read in docs` https://docs.restate.dev/develop/ts/external-events

Continued in [durable execution: how a person finds stuck work](./work-items-that-waited-with-no-run-prior-art-durable-execution-stuck-work.md).

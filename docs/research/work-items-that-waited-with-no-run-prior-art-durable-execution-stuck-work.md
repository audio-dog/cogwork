# Prior art: durable execution, how a person finds stuck work

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

The facts are in [durable execution](./work-items-that-waited-with-no-run-prior-art-durable-execution.md).

**How a person finds a stuck unit of work**

- Temporal Web UI: the Workflow page shows the History, the Workers that poll the Task Queue ("If no Workers are polling, an error displays"), the Pending Activities, and a Call stack tab that shows "each location where Workflow code is waiting". `read in docs` https://docs.temporal.io/web-ui
- Temporal Task Failures view: a saved view of Workflows with a Workflow Task failure. A Workflow gets a flag (`TemporalReportedProblems` search attribute) after 5 consecutive task failures or timeouts (default). The flag clears on the next good task. An operator must enable it in the dynamic configuration. `read in docs` https://docs.temporal.io/web-ui and https://docs.temporal.io/encyclopedia/detecting-workflow-failures
- A Workflow with a task failure that the code does not handle "will continue to run, but will not complete. Detecting Workflows in this state is a common troubleshooting issue." `read in docs` https://docs.temporal.io/encyclopedia/detecting-workflow-failures
- Temporal List Filter (visibility query): for example `ExecutionStatus = 'Running'` with `StartTime` or `ExecutionTime` limits. `read in docs` https://docs.temporal.io/list-filter
- Temporal CLI: `temporal workflow describe`, `temporal workflow stack` (the `__stack_trace` query), `temporal workflow show`, `temporal workflow trace`. `read in docs` https://docs.temporal.io/cli/workflow
- The API type `PendingActivityInfo` has `state`, `attempt`, `maximum_attempts`, `last_failure`, `last_heartbeat_time`, `last_worker_identity`, and `next_attempt_schedule_time`. `read in source` https://github.com/temporalio/api/blob/master/temporal/api/workflow/v1/message.proto
- `temporal task-queue describe` shows `ApproximateBacklogCount`, `ApproximateBacklogAge` (age of the oldest task in the backlog), `TasksAddRate`, `TasksDispatchRate`, and `BacklogIncreaseRate`. `read in docs` https://docs.temporal.io/cli/task-queue
- Temporal metrics: `temporal_activity_schedule_to_start_latency` and `temporal_workflow_task_schedule_to_start_latency` (SDK); `no_poller_tasks` (server; tasks added to a Task Queue that has no recent poller); `temporal_cloud_v1_approximate_backlog_count` and `temporal_cloud_v1_approximate_backlog_age` (Cloud). `read in docs` https://docs.temporal.io/references/sdk-metrics , https://docs.temporal.io/references/cluster-metrics , https://docs.temporal.io/cloud/metrics/openmetrics/metrics-reference
- Restate CLI: `restate invocations list --order asc --status pending,backing-off,suspended` lists "the oldest invocations that are not making progress". `read in docs` https://docs.restate.dev/services/introspection
- Restate SQL: `select * from sys_invocation where modified_at <= now() - interval '1' hour`. The `sys_invocation` table has `status`, `modified_at`, `retry_count`, `next_retry_at`, `last_failure`, `last_failure_error_code`, and `suspended_waiting_future_json`. `read in docs` https://docs.restate.dev/services/introspection and https://docs.restate.dev/references/sql-introspection
- Restate cancel (`restate invocations cancel <id>`): the handler gets a terminal error at the next await point and can run compensation. The deployment must be reachable. Kill (`restate invocations kill <id>`): stops the call tree "without executing compensation logic". Also: `pause`, `resume` (optional on a different deployment), `restart-as-new`, `purge`. `read in docs` https://docs.restate.dev/services/invocation/managing-invocations

**Limits**

- The default timeouts are infinity (Temporal Schedule-To-Start, Schedule-To-Close, Workflow Execution). An execution can stay open with no time limit and no alert. `read in docs` https://docs.temporal.io/encyclopedia/detecting-activity-failures and https://docs.temporal.io/encyclopedia/detecting-workflow-failures
- The Temporal backlog count is approximate. It can count too many tasks, and it can reset to zero when the Task Queue is idle for approximately 5 minutes. `read in docs` https://docs.temporal.io/cloud/metrics/openmetrics/metrics-reference
- The Temporal Call stack works "only if a Worker is running and available". `read in docs` https://docs.temporal.io/web-ui
- An Activity for an unregistered type "keeps getting retried ... until the Activity's `scheduleToClose` timeout expires, or forever if you haven't set one". `read in docs` https://docs.temporal.io/troubleshooting/execution-failures
- In Restate, the `status` column of `sys_invocation` shows an invocation that retries as `ready`. A person must use the CLI or the `sys_vqueues` table to see `backing-off`. `read in docs` https://docs.restate.dev/services/introspection
- Restate removes a completed invocation from `sys_invocation` after the retention time (default 24 hours). `read in docs` https://docs.restate.dev/services/introspection and https://docs.restate.dev/services/configuration
- Restate cancellation "may not take effect" in rare cases, and a kill can leave the service in an inconsistent state. `read in docs` https://docs.restate.dev/services/invocation/managing-invocations
- The system has a record only for an execution that started. Work that no one started has no history, no pending activity, and no backlog entry. `inference`
- The system records an activity that returns as completed. It does not examine if the result did the work. `inference`
- An execution that waits for a Signal or an awakeable with no timer is open and correct for the system. It is visible only if a person queries for old open executions. `inference`

**Map to the classes** (`inference`)

| Class | Result       | Reason                                                                                                                                                               |
| ----- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1    | finds        | A defect that fails a step shows as a task that retries (Temporal Task Failures view) or as a `backing-off` or `paused` invocation with `last_failure` (Restate).    |
| C2    | cannot touch | The system records only executions that started, so a Work item that admission did not start has no execution to examine.                                            |
| C3    | finds        | A failed step keeps its attempt count and last failure, and it ends in a clear state: retries used, a non-retryable error, or a paused invocation.                   |
| C4    | cannot touch | A step that returns with no error is recorded as completed; only code that makes the request a durable wait (Signal, awakeable) keeps the execution open.            |
| C5    | cannot touch | The state of a git branch and a worktree is outside the history of the execution.                                                                                    |
| C6    | cannot touch | A change of the base branch is an external event that the execution does not see unless a different program sends it as a Signal.                                    |
| C7    | prevents     | No worker holds a task without a time limit: the Start-To-Close, Heartbeat, and Workflow Task timeouts return the task to the queue when the worker stops.           |
| C8    | cannot touch | The decision to start an execution for an event is made before the system gets the work.                                                                             |
| C9    | finds        | If each poll runs as a step with a Start-To-Close or Heartbeat timeout, a poll that hangs becomes a recorded timeout; a poll that is not scheduled leaves no record. |

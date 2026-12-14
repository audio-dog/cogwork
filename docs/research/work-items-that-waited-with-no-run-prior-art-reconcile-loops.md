# Prior art: Reconcile loops that read the current state on each pass (Kubernetes controllers)

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

**What it is.** A Kubernetes controller is a control loop that does not stop. It reads the desired state (`spec`) and the current state, then it makes or requests changes to move the current state nearer to the desired state. It writes what it sees back to the object (`status`), and other loops read that data. Watches and queues only make this loop faster.

**Facts**

- The simplest controller is `for { desired := getDesiredState(); current := getCurrentState(); makeChanges(desired, current) }`. "Watches, etc, are all merely optimizations of this logic." `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-api-machinery/controllers.md
- The system behaviour is "level-based rather than edge-based". The system drives to the most recent `spec` and does not need to see each intermediate value. This gives "robust behavior in the presence of missed intermediate state changes". `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md
- Guideline "Level driven, not edge driven": a controller can be off for an unknown time. If a marker is `true`, the controller cannot assume that it saw the change from `false` to `true`. It must not rely on a change unless it also records in the object status "the information it last made the decision on". `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-api-machinery/controllers.md
- An informer cache is eventually consistent with the API server, "unless prevented by persistent communication problems". Some intermediate states can be absent from the cache. `read in source` https://github.com/kubernetes/client-go/blob/master/tools/cache/shared_informer.go
- A resync delivers an update notification for each object in the local cache of the informer. It "does not add any interactions with the authoritative storage". A resync period of zero means no resync. The actual period can be longer than the nominal period. `read in source` https://github.com/kubernetes/client-go/blob/master/tools/cache/shared_informer.go
- If a controller skips the requeue when the resource version did not change, it can "fail, not requeue, and then never retry that item again". `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-api-machinery/controllers.md
- The work queue is "Fair" and "Stingy": one item is not processed two times at the same time, and an item that is added many times before processing is processed one time. An item that is added again during processing is processed again. `read in source` https://github.com/kubernetes/client-go/blob/master/util/workqueue/doc.go
- The default controller rate limiter is the maximum of two limiters: an exponential limiter for each item (5 ms base, 1000 s maximum) and a token bucket for all items (10 per second, burst 100). `read in source` https://github.com/kubernetes/client-go/blob/master/util/workqueue/default_rate_limiters.go
- The controller pattern is: on an error, call `AddRateLimited` (requeue with backoff); on success, call `Forget` (reset the failure count). `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-api-machinery/controllers.md
- The work queue records these metrics: depth, adds, latency ("how long an item stays in a workqueue"), work duration, unfinished work seconds, and longest running processor. `read in source` https://github.com/kubernetes/client-go/blob/master/util/workqueue/metrics.go
- A condition has `type`, `status` (`True`, `False`, `Unknown`), `observedGeneration`, `lastTransitionTime`, `reason`, and `message`. `reason` is required. It is a one-word CamelCase category of the cause. `message` is a sentence for a person. `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md
- A controller should write its conditions the first time it visits a resource, also when the status is `Unknown`. A condition that is absent has the same meaning as `Unknown`. `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md
- If `metadata.generation` is 12 and the `observedGeneration` of a condition is 9, the condition is out of date. `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md
- Conditions are "observations and not, themselves, state machines". The `phase` field pattern is deprecated. `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md
- An Event is "informative, best-effort, supplemental data" with "a limited retention time". `read in docs` https://kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/
- The default value of the kube-apiserver flag `--event-ttl` is `1h0m0s`. `read in docs` https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/
- Owner references tell the control plane which objects depend on other objects. Kubernetes deletes the dependents of a deleted owner by default (background cascading deletion). `read in docs` https://kubernetes.io/docs/concepts/architecture/garbage-collection/
- The garbage collector reports a warning Event with the reason `OwnerRefInvalidNamespace` for an invalid owner reference. `read in docs` https://kubernetes.io/docs/concepts/architecture/garbage-collection/
- A `Lease` (`coordination.k8s.io`) has `holderIdentity`, `leaseDurationSeconds`, `acquireTime`, `renewTime`, and `leaseTransitions`. `leaseDurationSeconds` is the time that candidates must wait to force acquire the lease, measured from the last `renewTime` that they saw. `read in source` https://github.com/kubernetes/api/blob/master/coordination/v1/types.go
- When the holder stops, the lease is not released. A candidate must "wait a full LeaseDuration without observing a change to the record before it can attempt to take over". Core clients use these defaults: `LeaseDuration` 15 s, `RenewDeadline` 10 s, `RetryPeriod` 2 s. `read in source` https://github.com/kubernetes/client-go/blob/master/tools/leaderelection/leaderelection.go
- The candidate uses its local clock and looks only for a change in the record. It does not trust the timestamps in the record. `read in source` https://github.com/kubernetes/client-go/blob/master/tools/leaderelection/leaderelection.go
- By default the kube-controller-manager waits for the lease to expire at a leader change. An alpha feature gate (`ControllerManagerReleaseLeaderElectionLockOnExit`, v1.36) makes it release the lock on exit. `read in docs` https://kubernetes.io/docs/concepts/architecture/leases/
- Each kubelet heartbeat is an update of `spec.renewTime` on a Lease. If a node becomes unreachable, the node controller sets the `Ready` condition to `Unknown`. By default it waits 5 minutes before the first eviction request. `read in docs` https://kubernetes.io/docs/concepts/architecture/leases/ and https://kubernetes.io/docs/concepts/architecture/nodes/
- The kubelet restarts a failed container with exponential backoff (10 s, 20 s, 40 s, to a maximum of 300 s). It resets the backoff after 10 minutes of good operation. `read in docs` https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/

**How a person finds a stuck unit of work**

- `kubectl describe pods <name>` shows the current state and the recent events. For a Pod that stays `Pending`, "There should be messages from the scheduler about why it can not schedule your pod". `read in docs` https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/
- The `PodScheduled` condition has the reason `Unschedulable` when the scheduler cannot schedule the Pod now. `read in source` https://github.com/kubernetes/api/blob/master/core/v1/types.go
- `CrashLoopBackOff` shows in the `Status` column of `kubectl get` when a container fails and restarts in a loop. `read in docs` https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
- A Deployment that makes no progress for `progressDeadlineSeconds` (default 600) gets the condition `Progressing` with `status: "False"` and `reason: ProgressDeadlineExceeded`. `read in docs` https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
- `reason` is for one-line output such as `kubectl get`. `message` is for detailed output such as `kubectl describe`. `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md
- `kubectl get events -A --field-selector=reason=OwnerRefInvalidNamespace` lists the events with one reason (the example in the document). `read in docs` https://kubernetes.io/docs/concepts/architecture/garbage-collection/

**Limits**

- "Kubernetes takes no action on a stalled Deployment other than to report a status condition". The condition makes the stall visible. It does not repair the stall. `read in docs` https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
- The leader election library "does not guarantee that only one client is acting as a leader (a.k.a. fencing)". `read in source` https://github.com/kubernetes/client-go/blob/master/tools/leaderelection/leaderelection.go
- Events are best-effort and expire (1 hour by default). A person who looks later does not see them. `read in docs` https://kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/
- "Historical information status (e.g., last transition time, failure counts) is only provided with reasonable effort, and is not guaranteed to not be lost." `read in docs` https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md
- A resync does not read the API server again. It cannot repair a cache that is wrong. `read in source` https://github.com/kubernetes/client-go/blob/master/tools/cache/shared_informer.go
- A condition shows only what a controller wrote. If the controller does not run, the status stays as it was. A stale `observedGeneration`, or a second loop (as the node controller does for the kubelet), is necessary to see that. `inference`
- A loop that reads the current state repeats a defect in its decision logic on each pass. `inference`

**Map to the classes** (`inference`)

| Class | Result   | Reason                                                                                                                                                 |
| ----- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1    | finds    | A status condition with a `reason`, and a stale `observedGeneration`, show an object that the loop does not move; the loop does not remove the defect. |
| C2    | finds    | Each pass calculates admission again from the current state, and a blocked object can carry a condition such as `Unschedulable` that names the cause.  |
| C3    | finds    | A failure becomes a condition with `reason` and `message`, an Event, and a retry with backoff that a person sees (`CrashLoopBackOff`).                 |
| C4    | finds    | The next pass sees that the Trigger condition is still true after the Run, but the loop does not read the message of the agent.                        |
| C5    | finds    | A pass that reads the actual branch and worktree state can compare it with the desired state and report the difference.                                |
| C6    | prevents | The loop reads the current base branch on each pass, so a change event that it did not see has no effect.                                              |
| C7    | prevents | A lease has a duration and a renew time, and a different holder takes it when the first holder does not renew; there is no fencing.                    |
| C8    | prevents | The loop acts on the level (the condition is true now) and not on the edge, so an equal event key does not stop a new pass.                            |
| C9    | finds    | Queue latency metrics and a lease `renewTime` show a loop that is slow or stopped, but only if a different process reads them.                         |

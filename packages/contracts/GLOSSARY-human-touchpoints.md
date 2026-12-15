# Contracts glossary: Human touchpoints

Part of the [contracts glossary](./GLOSSARY.md).

**Human touchpoint**:
A point where a Workflow reaches the person instead of a shared system: the Cogwork action entries _Notify me_, _Wait for my approval_, and _Hand to me_, and the parks the engine makes by itself. An author routes to them like any output action, and every client shows them on the **Board**. Human gates are the author's choice; the engine adds no approval gate of its own.
_Avoid_: Human-in-the-loop step, checkpoint, gate (the engine has no approval guard)
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes the three action entries. _Notify me_ becomes the Tool that tells the person, _Hand to me_ becomes an agent question in the thread, and _Wait for my approval_ goes: the Permission mode of the agent step decides which actions ask the person (ADR 0052). This entry describes the code on `main` and changes with the build.

**Park**:
The engine holding a Work item for the person, with a **park reason**, until a person acts: approves, rejects, chooses an answer, or hands it back. A `stacked-on-closed` park is different: the engine derives it from the closed pull request, so a hand back or a later Claim does not clear it. The person opens that pull request again or uses **Start over**. Any client may send those commands as the Principal; each names what it acts on — a plan digest, a parked attempt — and refuses when that is no longer current. A Workflow Run never gets them as Tools.
_Avoid_: Needs-human (the fixed pipeline's narrower set), blocked (open dependencies), pause, hold
_Note (2026-12-15)_: ADR [0059](../../docs/adr/0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md) gives this term one meaning: a Run ended, and work is left, so Cogwork starts no new Run for this item and this Workflow by itself. Only a Run that started makes a Park, so each Park has a thread that the person can open. A Park ends when the person says "Try again", when new input arrives, or when the work is no longer necessary. A problem with a thing that Runs share, such as a Harness that is signed out, is not a Park. A Run that waits for the person is not a Park. This entry describes the code on `main` and changes with the build.
_Note (2026-12-15)_: ADR [0065](../../docs/adr/0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md) adds: a Park is calculated, and it is not a record. It has two actions, "Try again" and "Dismiss". After a Stop of the person, new input starts no Run until the person uses one of them.

**Park reason**:
Why a Work item is parked, as a tagged set: `stuck`, `exhausted`, `hop-cap`, `missing-operation` (a hand-off to an Operation the current published revision lacks), `write-failed`, `draft-outcome-unknown` (a Slack draft might exist, so Cogwork will not try it again), `no-workspace-recognized`, `worktree-blocked` (the engine cannot prepare the Run's worktree until a person acts: a Git operation is in progress, the branch diverged from its remote, the path is not a registered worktree, or the branch name is unsafe; it carries the branch, the path, and any unmerged paths), `awaiting-approval`, `handed-to-you` (the _Hand to me_ action), `cancelled` (a person cancelled the Run; it carries the person's note, if any), and `stacked-on-closed` (the pull request that the item is **stacked on** closed without a merge; it carries that pull request's number and has no park command). A preparation failure that cannot be retried parks at its first attempt: as `worktree-blocked` for a worktree, otherwise as `exhausted`. `stuck`, `exhausted`, `worktree-blocked`, and `hop-cap` are failures; `awaiting-approval`, `draft-outcome-unknown`, `no-workspace-recognized`, `handed-to-you`, `cancelled`, and `stacked-on-closed` are not, and move no failure counter.
_Avoid_: Needs-human reason (its two values become labels a Workflow adds), halt reason, error
_Note (2026-12-15)_: ADR [0059](../../docs/adr/0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md) removes the reasons for a problem of the environment. Such a problem is a state of the shared thing: it holds the Runs that need the thing, and it parks nothing. [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides the reasons that stay.
_Note (2026-12-15)_: ADR [0065](../../docs/adr/0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md) decides the reasons that stay. The reason of a Park is the end of its Run (not done, failed with a cause, or cancelled), or the limit of Runs for one Work item.

**Start over**:
The command a person uses to make Cogwork forget a Work item, as if it had never seen it: it stops any active Run and deletes the item's coordination records, Workflow action plans, Run history, worktree, local branch, the remote branch Cogwork pushed, the open pull request Cogwork opened, and Cogwork's park notices. The engine also drops what it holds in memory about the item. It keeps the item's labels and Workflow output, so the item's Triggers admit it again as new work. It applies only to tracker items (engine ADR 0018).
_Avoid_: Reset, re-observe, forget, hand back (that keeps the history and moves a barrier)

**Approval**:
A person's consent to one frozen action plan, named by the plan's digest. _Wait for my approval_ on any matched Transition holds the element's whole plan behind it. The person approves (the plan runs verbatim), edits agent-input text and approves the new digest, rejects (as _Stop_), or hands back with a note; a new source revision withdraws the plan and admits the item again.
_Avoid_: Approve (the fixed pipeline's triage button, which **Choose an answer** replaces), review (a pull request review is an output action), confirmation
_Note (2026-12-10)_: ADR [0053](../../docs/adr/0053-the-end-of-a-turn-is-not-the-end-of-the-work.md) adds a different term, **approval request**: an agent asks the person to permit one action during a turn. It is not this term. This entry describes the code on `main` and changes with the build.
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes this term with the Action plan, and **Choose an answer** with the `handed-to-you` park. Cogwork adds no approval of its own.

**Choose an answer**:
The command a person uses on a `handed-to-you` park: they choose the parked element's answers and write any empty agent input the matched Transitions need, and the engine builds and runs the plan as if the agent had answered. It names the parked attempt and refuses when that attempt is not current.
_Avoid_: Approve (that names a plan, not an answer), reclassify

**Notification**:
The record _Notify me_ makes of one element — its summary, the item, the matched answers, and the artifacts its plan created — kept on the Board until dismissed. It does not park the item, and it lives in the disposable Run ledger. The desktop may also raise it as an OS notification; the daemon never does.
_Avoid_: Alert, park, Daemon event (the client feed)

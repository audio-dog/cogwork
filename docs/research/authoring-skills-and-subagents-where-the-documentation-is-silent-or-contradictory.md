## Where the documentation is silent or contradictory

| Question                                                                         | Status                                                                                                                                             |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Max number of resume rounds for one subagent                                     | **Silent.** Only `maxTurns` (agentic turns per run) and concurrency/depth/spend caps are documented                                                |
| Whether a subagent can block waiting for a `SendMessage` reply                   | **Silent.** Delivery is described as enqueued and drained at the receiver's next tool round; no request/response primitive is documented           |
| Whether `main` is a valid `SendMessage` target when the sibling roster is absent | **Silent.** Docs give the roster's appearance conditions, not the target's validity                                                                |
| Whether preloaded `skills` content survives subagent auto-compaction             | **Silent.** Compaction is documented for subagents; skill re-attachment budgets are documented only for the main conversation                      |
| Skill vs subagent precedence ordering                                            | **Contradictory-looking but real:** subagents are project > personal; skills are personal > project. Both are stated explicitly on their own pages |
| Answering as a specific human from a persona corpus                              | **Silent.** No first-party guidance exists                                                                                                         |

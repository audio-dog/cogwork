# The Harness test set: the t3code scenarios

A part of [the Harness test set](./harness-test-set.md). The index has the rules of the set, the sources, and how to read a row.

## Appendix C: The t3code scenarios that are not a case

t3code has 57 scenarios with a recording for Claude, Codex or Cursor. 54 are in the `Sources` cell of an in-set row. The 3 scenarios of this table are not a case.

| Scenario                      | Claude | Codex | Cursor | Feature      | Answer | Reason                                                                                                                                                                           |
| ----------------------------- | ------ | ----- | ------ | ------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| thread_merge_back_siblings    | rec    | rec   | —      | TH-43        | Later  | TH-43 ("Merge a fork back into its parent") is Later. Two native forks of one turn give their part back to the first conversation.                                               |
| queued_cancelled_while_active | —      | rec   | —      | TC-05, TC-17 | In     | A test of the module `chat-queue`: the queue cancels a message that an agent queued while a turn runs. No Harness reports anything for it, and the folder has no recording file. |
| codex_model_reroute           | —      | rec   | —      | none         | —      | No feature row. Codex names the model that did the work of a turn when it changed the model. The nearest rows are US-01 and MO-10.                                               |

Notes:

- `rec`: the folder of the scenario has a recording for the Harness.
- t3code has two more scenarios for a generic ACP provider that are about background work: `stop_background_work_after_failed_turn` and `stop_background_work_after_release`. They have no recording for the three Harnesses.
- The other providers of t3code are not here.

## Appendix C, second table: where each t3code scenario is

The recordings of each scenario, and its row. The text of an in-set row from t3code comes from the name, the prompt and the steps of the scenario. The recordings were not read.

| Scenario                                            | Claude | Codex | Cursor | Row        |
| --------------------------------------------------- | ------ | ----- | ------ | ---------- |
| claude_auto_mode                                    | rec    | —     | —      | HT-4-10    |
| claude_auto_mode_unavailable                        | rec    | —     | —      | HT-13-22   |
| claude_background_monitor_wake                      | rec    | —     | —      | HT-5-03    |
| claude_background_subagent_after_root               | rec    | —     | —      | HT-5-02    |
| claude_background_subagent_lifecycle                | rec    | —     | —      | HT-5-02    |
| claude_background_task_after_root                   | rec    | —     | —      | HT-5-01    |
| claude_background_task_interrupt                    | rec    | —     | —      | HT-3-01    |
| claude_background_task_wake                         | rec    | —     | —      | HT-5-09    |
| claude_background_wake_before_queued_prompt         | rec    | —     | —      | HT-5-19    |
| claude_background_wake_before_queued_prompt_no_echo | rec    | —     | —      | HT-13-18   |
| claude_compact_after_peer_turn                      | rec    | —     | —      | HT-7-19    |
| claude_compact_after_peer_turn_no_echo              | rec    | —     | —      | HT-13-19   |
| claude_compact_after_resume_wake                    | rec    | —     | —      | HT-13-20   |
| claude_idle_resume                                  | rec    | —     | —      | HT-7-01    |
| claude_local_bash_task                              | rec    | —     | —      | HT-13-21   |
| claude_mcp_tool_presentation                        | rec    | —     | —      | HT-1-05    |
| claude_nested_background_subagent_wake              | rec    | —     | —      | HT-5-18    |
| claude_nested_subagent_model                        | rec    | —     | —      | HT-5-17    |
| claude_result_is_error                              | rec    | —     | —      | HT-10-15   |
| claude_subagent_resume_after_restart                | rec    | —     | —      | HT-6-10    |
| codex_model_reroute                                 | —      | rec   | —      | Appendix C |
| command_output_streaming                            | rec    | rec   | —      | HT-1-03    |
| delegated_task_status                               | —      | rec   | —      | HT-8-25    |
| message_steering                                    | rec    | rec   | rec    | HT-2-01    |
| multi_turn                                          | rec    | rec   | rec    | HT-6-01    |
| multi_turn_restart                                  | rec    | —     | —      | HT-7-01    |
| plan_questions                                      | —      | rec   | —      | HT-4-05    |
| proposed_plan                                       | —      | rec   | rec    | HT-12-01   |
| provider_thread_resume                              | —      | rec   | rec    | HT-7-01    |
| queued_cancelled_while_active                       | —      | rec   | —      | Appendix C |
| queued_turn                                         | rec    | rec   | rec    | HT-2-06    |
| simple                                              | rec    | rec   | rec    | HT-1-02    |
| skill_invocation                                    | —      | —     | rec    | HT-11-01   |
| subagent                                            | rec    | rec   | rec    | HT-5-15    |
| subagent_continue                                   | —      | rec   | —      | HT-5-16    |
| subagent_v2                                         | —      | rec   | —      | HT-5-15    |
| subagent_v2_approval                                | —      | rec   | —      | HT-4-09    |
| subagent_v2_nested                                  | —      | rec   | —      | HT-5-17    |
| subagent_v2_nested_approval                         | —      | rec   | —      | HT-4-09    |
| thread_fork_native                                  | rec    | —     | —      | HT-7-02    |
| thread_fork_native_fork_local_rollback              | rec    | —     | —      | HT-7-17    |
| thread_fork_native_prior_turn                       | rec    | rec   | —      | HT-7-02    |
| thread_merge_back_siblings                          | rec    | rec   | —      | Appendix C |
| thread_rollback                                     | rec    | rec   | —      | HT-7-04    |
| thread_rollback_after_restart                       | —      | rec   | —      | HT-7-08    |
| thread_rollback_to_stopped_turn                     | —      | rec   | —      | HT-7-18    |
| todo_list                                           | —      | rec   | rec    | HT-1-04    |
| tool_call_denied_write                              | rec    | —     | —      | HT-4-02    |
| tool_call_read_only                                 | rec    | —     | rec    | HT-4-10    |
| tool_call_read_only_on_request                      | rec    | rec   | —      | HT-4-01    |
| tool_call_restricted_granular                       | rec    | rec   | —      | HT-4-10    |
| tool_call_workspace_never                           | rec    | rec   | —      | HT-4-10    |
| turn_interrupt                                      | rec    | rec   | —      | HT-3-05    |
| turn_interrupt_mid_tool                             | rec    | rec   | rec    | HT-3-05    |
| turn_interrupt_restart                              | rec    | —     | —      | HT-3-05    |
| usage_limit                                         | rec    | —     | —      | HT-10-08   |
| web_search                                          | rec    | rec   | —      | HT-1-05    |

Notes:

- Not in `index.ts` of the fixtures, and used by a test of their own: `claude_subagent_resume_after_restart`, `delegated_task_status`, `thread_fork_native`, `thread_fork_native_fork_local_rollback`, `thread_fork_native_prior_turn`, `thread_merge_back_siblings`. `provider_thread_resume` is in `index.ts` only for a different provider; a recovery test uses its Codex and Cursor recordings.

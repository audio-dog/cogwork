# The Harness test set: tests of a module, and measurements

A part of [the Harness test set](./harness-test-set.md). The index has the rules of the set, the sources, and how to read a row.

## Appendix A: Tests of a module, not in the set

A case here needs no Harness: a scripted adapter, a scripted MCP client, or pure logic can run it.

| Source id | Test                                                                                                                                                       | Module             |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| BW-11     | The mark `needs-person` gives the activity _waiting for a person_. Ran on Claude Code only.                                                                | `harness` ?        |
| BW-23     | The end of a wake turn does not release a queue that is held.                                                                                              | `chat-queue` ?     |
| BW-26     | The record of a wake turn says that no person started it (the input id that the module made).                                                              | `harness`          |
| BW-43     | Only `session.cancel`, with no other step: the session runs the steer as a new turn. The case fails when the defect returns.                               | `harness` ?        |
| CT-07     | A call of a Tool that the thread does not list gets a Tool failure, and the Tool does not run.                                                             | `cogwork-tools`    |
| CT-24     | A result has text parts and image parts only, and the Tool list has no `outputSchema`.                                                                     | `cogwork-tools`    |
| CT-25     | Wrong input gives the same result on each protocol version from `2024-11-05`.                                                                              | `cogwork-tools`    |
| CT-41     | A second call with the same id gets the first result, and the Tool runs one time. A scripted client sends the second.                                      | `cogwork-tools` ?  |
| CT-42     | Two calls with the same id at the same time run the Tool one time.                                                                                         | `cogwork-tools`    |
| CR-2      | The line counts of each file in the turn diff are equal to the counts of the patch text.                                                                   | `git` ?            |
| CR-3      | A file that a shell command made, and that is not tracked, is in the turn diff.                                                                            | `git` ?            |
| CR-4      | `HEAD` and the branch do not move, and nothing is staged.                                                                                                  | `git` ?            |
| CR-5      | A turn with no tool call has an empty turn diff, and its two checkpoints have the same tree.                                                               | `git` ?            |
| CR-12     | A rewind while a turn runs: Cogwork refuses it before it calls the Harness. Not run.                                                                       | `harness` ?        |
| CR-21     | A rewind with no call of the Harness starts a new Session. Its first prompt is the portable handoff, then "User message:", then the message.               | `harness`          |
| CR-22     | The portable handoff holds no fact of a removed turn, and it is in the budget.                                                                             | `harness`          |
| CR-23     | A second rewind to the same point gives a portable handoff with the same bytes.                                                                            | `harness`          |
| CR-25     | After a rewind that started a new Session, Cogwork does not resume the earlier Session. Not run.                                                           | `harness` ?        |
| CR-27     | After a rewind, the transcript has only the kept messages, and the fold of the events from cursor 0 is equal to the transcript.                            | `thread-store`     |
| CR-28     | A client that continues from its last cursor gets the rewind as one event, and its fold is equal to the transcript.                                        | `thread-store`     |
| CR-29     | The rewind deletes no row and changes no row. The cursor only increases.                                                                                   | `thread-store`     |
| CR-30     | The next turn gives the adapter only the kept messages and the new message.                                                                                | `thread-store`     |
| CR-31     | After a daemon restart, between the rewind and the next turn and after the next turn, the two equalities hold.                                             | `thread-store`     |
| CR-32     | A stop of the daemon between the two writes of the rewind: at the next open, the fold is equal to the transcript. It ran and failed with `session.revert`. | `thread-store`     |
| CR-33     | A rewind before the first message gives an empty transcript.                                                                                               | `thread-store`     |
| CR-34     | A rewind while a turn runs, with a queued message, or with an open request, is refused.                                                                    | `thread-store`     |
| Handoff 9 | A return to an earlier Session gets only the later turns in its portable handoff.                                                                          | `harness` ?        |
| Limit 12  | A window for one model family applies only to that family.                                                                                                 | `harness`          |
| HI-mod 15 | An archived thread does not continue.                                                                                                                      | `harness` ?        |
| HI-mod 16 | Three continuations in a row, less than 5 minutes apart: the thread stops.                                                                                 | `harness` ?        |
| Account 3 | An entry of the sign-in that is a link stops the start with an error.                                                                                      | `harness-accounts` |

Notes:

- `BW-11`, `BW-23`, `BW-43`, `CT-41`, `CR-2` to `CR-5`, `Handoff 9`, `HI-mod 15`, `HI-mod 16`: a prototype ran each one with a real Harness. Each is here because the check is on logic of Cogwork, and the Harness adds nothing that a different in-set case does not have.
- `CR-2` to `CR-5`: the source says "for each Harness". See HT-9-01.
- `Limit 12`: the function is pure, but the family of each model comes from the adapter of the Harness.
- The tests of the queue are tests of `chat-queue`: `BW-23` here, and the t3code scenario `queued_cancelled_while_active` in Appendix C. The one queue case of the set is HT-2-06.

## Appendix B: Measurements

A row here is a rate, or a number, with no pass and no fail.

| Source id   | What is measured                                                                                              | The rates seen                                                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skill 1     | The agent loads a Skill of Cogwork with no line in the instructions.                                          | Claude Code 1 of 1, later 4 of 4. Codex 3 of 5, later 5 of 7. Cursor not run, later 8 of 8.                                                                                                                                 |
| CT-21       | After a result with `isError: true`, the agent corrects the call in the same turn.                            | Claude Code 3 of 3. With a prompt that gave no sign of the correct value, the agent asked the person in 1 of 2 runs. Codex and Cursor: ran, with no rate.                                                                   |
| CR-26       | After a rewind through a portable handoff on Cursor, the agent obeys a standing instruction of the kept part. | 12 of 12 replies. A stricter sentence stopped `composer-2.5` in 1 of 3 runs, and `gpt-5.4-mini` in 1 of 1.                                                                                                                  |
| HI-mod 18 ? | The memory of each live process and its children.                                                             | Codex: 293 MB for the process and 326 MB for its children at the start; 195 MB and 166 MB after a turn of 32 seconds. The children include the MCP servers of the person. Claude Code: passed, with no number in the table. |

Notes:

- `HI-mod 18` is a number of the Harness, not a rate of the model.
- Each real case of the portable handoff prototype and of the checkpoint prototype ran one time, or a small number of times. The sources say: "One run is not a rate."

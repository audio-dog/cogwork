# Cursor: what case 14 needs from a handoff

A part of [Cursor: the turn diff (case 6) and the rewind of the conversation (case 14)](FINDINGS.md).

## What case 14 needs from a handoff

For [Prototype the portable handoff](https://github.com/audio-dog/cogwork/issues/1744).

**The items of the selection**

1. The covered part is the kept part only: each item of each turn up to the turn that the rewind
   keeps (PH-10). No item of a removed turn can be in the items, in the references of the items that
   stayed out, or in a result of `thread-read` for this Session.
2. The kinds that the case used, and that were sufficient: the message of the person; a command with
   its exit code and the end of its output; the reply of the agent; the files that the turn changed,
   as paths. The edit tool call did not go, and the agent knew the file.
3. The list of changed files comes from the turn diff of the checkpoints (GC-43). Thus the selection
   function needs the stored file list of each turn as an input.
4. The selection reads the timeline of the thread, where a message of the person is stored without
   the handoff text. If it does not, the second rewind puts a handoff inside a handoff.
5. The function must be pure. For a rewind, the list "the items that the Session has" (PH-25) is
   empty, because each rewind starts a new Session. The same point gives the same text.

**The header for a rewind (different from a Harness change)**

6. The cause is a rewind, with the thread and the last turn that stays.
7. The later turns were removed, the person does not see them, and the agent must not guess what
   they held. With this sentence, each run gave UNKNOWN for the removed facts. The question also
   said "say UNKNOWN", and no run was without the sentence: its effect alone is not known.
8. The counts are the counts of the kept part only.
9. The sentence about instructions. The agent keeps a standing instruction of the kept part, and no
   sentence of the probe stopped that reliably. Write what is true for a rewind: the history is not
   a new request, a task of the history must not run again, and a standing instruction of the person
   still applies.
10. The sentence about tool calls and reasoning (not replayed), as for a Harness change.
11. The header names `thread-read` only when the Session can call it (PH-92), and only when an item
    stayed out.

**The files**

12. [I] The sentence of PH-41 ("the files in the working folder are as the earlier agent left them")
    is not correct after a rewind that restored the files. No run used that sentence after a rewind:
    the runs used the first two sentences below. The handoff needs the result of the file restore as
    an input, with three values:
    - restored: "The files are as they were at the end of turn N. Each change of a removed turn was
      undone."
    - not restored (Local mode, a refused restore, or the choice of the person): "The files were not
      taken back. They can hold changes of the removed turns, which this history does not explain.
      Read the state of the folder with git."
    - no checkpoint (a folder that is not a Repository): say that the state of the files is not
      known.
13. When a rewind skipped a Repository (GC-54), the header must name it.
14. The order of GC-52 (the conversation first, then the files) fits: Cogwork builds the handoff at
    the next message (PH-44), after the restore ended.

**The delivery and the record**

15. The text before the first message works on Cursor: one `agent.send(text)` with the handoff,
    then `User message:`, then the message (PH-40).
16. The timeline line is "Recovered context", at the start of the first turn after the rewind, with
    the two models and no counts (PH-61, PH-A2). After a rewind, the two models are of the same
    Harness, and they can be the same model.
17. The event of PH-50 needs the cause "rewind", the two Sessions, the covered part, and the result
    of the file restore.
18. The Session record of the old Session needs a mark "ended by a rewind" (PH-51 has a mark only
    for a lost native conversation). Cogwork must not resume that Session (PH-11), and it can delete
    the SDK agent.

**The size**

19. One kept turn with one command was 1,576 bytes: about 394 tokens by the estimate. The measure
    is not of the handoff alone: the first model call had 385 more input tokens for 1,447 more
    characters of prompt. [I] At that rate the handoff is about 420 tokens, which is more than the
    estimate of PH-32. The budget of 16,000 tokens was not a limit in this case.

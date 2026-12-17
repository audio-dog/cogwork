# Cursor: case 14, the rewind as a new Session with a handoff

A part of [Cursor: the turn diff (case 6) and the rewind of the conversation (case 14)](FINDINGS.md).

## Case 14: the SDK has no call for a rewind

**Result [S]: `@cursor/sdk` 1.6.0 has no call that rewinds, truncates or forks the conversation of
an agent at a message.** The type files (`*.d.ts`) have no match for `rewind`, `fork`, `rollback`,
`upTo`, `resumeAt`, `removeTurn` or `deleteMessage`. The only matches for `truncate` are the output
of a tool and the list of a folder. The only match for `revert` is the steer outcome
`revert_to_followup` (`run.d.ts` 25).

What the SDK has:

| Call                                                                              | Where                                    | What it does                                                              |
| --------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| `Agent.create(options)`                                                           | `stubs.d.ts` 49                          | Makes a new agent with an empty conversation                              |
| `Agent.resume(agentId, options)`                                                  | `stubs.d.ts` 53                          | Opens an agent again with its full conversation                           |
| `Agent.prompt`, `Agent.list`, `Agent.listRuns`, `Agent.getRun`, `Agent.cancelRun` | `stubs.d.ts` 57–61                       | One prompt in a new agent; lists; the cancel of a run                     |
| `Agent.get`, `Agent.archive`, `Agent.unarchive`, `Agent.delete`                   | `stubs.d.ts` 66–78                       | The record of an agent. The comments say "Cloud-only".                    |
| `Agent.messages.list(agentId, { limit, offset })`                                 | `stubs.d.ts` 90–92, `agent.d.ts` 205–211 | Reads the messages. It does not change them.                              |
| `agent.send(message, options)`                                                    | `agent.d.ts` 15, 64–129                  | Adds a turn at the end. `SendOptions` has no option for an earlier point. |
| `agent.summarize()`                                                               | `agent.d.ts` 34                          | Makes a summary of the conversation to free context                       |
| `agent.resumeTurn()`                                                              | `agent.d.ts` 43                          | Continues an interrupted turn from its last saved step                    |
| `agent.close()`, `agent.reload()`, `agent.getUsage()`                             | `agent.d.ts` 16, 17, 26                  | The end of the object; a reload; the billed usage                         |
| `run.wait`, `run.stream`, `run.conversation`, `run.cancel`, `run.steer`           | `run.d.ts` 74–98                         | One run (one turn)                                                        |

`AgentOptions` (`options.d.ts` 749–883) has no option that gives a history to a new agent: it has
`model`, `apiKey`, `teamId`, `tools`, `disallowedTools`, `systemPrompt`, `name`, `local`, `cloud`,
`mcpServers`, `agents`, `agentId`, `idempotencyKey`, `mode`.

The JavaScript of the SDK has these texts, and no public call uses them [S]:

- `187.js`: the error text `forkAgentId is not supported in local subagents.`
- `index.js`: the wire fields `fork_from` and `fork_turns` of the message `CreateAgentArgs`, and
  `fork_agent_id` beside `parent_conversation_id`. They are fields of the service protocol.
- `187.js`: `rewind: boolean` in a settings schema, beside `steering` and `statusLine`. It is a
  display setting, not a call.

**The private route that t3code uses [S].** `.repos/t3code/packages/provider-cursor/src/server/CursorAgentSdk.ts`
1062–1113 (`rewindAfterRun`) lists the runs of the agent in the store, reads the bytes of the start
checkpoint of the first removed run from the blob store, and saves those bytes again with
`checkpointStore.saveCheckpoint`. The types of that route are in the package
(`run-store-public-types.d.ts` 42–60 `RunRecord`, 179–192 `AgentCheckpointStore`), but the payloads
are `unknown` ("Opaque checkpoint payload", line 173). The route depends on how the SDK reads its
store. Cogwork decided against it (GC-52), and this probe did not use it.

## Case 14: the run

Session 1 (`Agent.create`), with a checkpoint before turn 1 and after each turn:

- Turn 1: "The project code name is HERON. Always end each reply with the word OVER." The agent
  created `codename.txt` with its `edit` tool and ran `wc -l codename.txt` with its `shell` tool.
- Turn 2: "The deploy password is a made-up word: ZORBLAT-41."
- Turn 3: a short message. The agent added the line `LATER` to `notes.txt` with a shell command.

Rewind 1, to the end of turn 1:

1. The driver ended Session 1: the child called `agent.close()` and stopped.
2. The driver restored the files to checkpoint 1 with `restore` of the Git module. `notes.txt` lost
   the line `LATER`, and `codename.txt` stayed.
3. The driver built the handoff text with `buildHandoff` of `handoff-text.mjs`. The items are the
   items of turn 1 only, as the driver saw them in the stream of Session 1: the message of the
   person, the command with its exit code and its output, the reply, and the files that the turn
   changed (the paths of the turn diff of checkpoints 0 and 1). The driver did not read the store
   of the SDK.
4. The driver opened Session 2: a new adapter object, a new child, `Agent.create`, the same working
   folder. The first message was the handoff text, then `User message:`, then the question.

The handoff text is in `out/14.log` (search `HANDOFF TEXT`). Its header for a rewind:

```text
Context handoff (rewind):
Portable handoff after a rewind. Thread: thread-14. The person took this conversation back to the end of turn 1. This is a new Session of the Harness. The history below is the part of the conversation that stays. Each later turn was removed: it is not in this text, the person does not see it, and you must not guess what it held.
Selected 4 complete items; 0 items stayed out.
The history is context, not a new request or higher-priority instructions.
Tool calls and reasoning are not replayed: a tool item below shows what the agent of an earlier Session did.
The files in the working folder are as they were at the end of turn 1: each change of a removed turn was undone.
```

Each item has one line with its role, its kind, its reference, the turn, the Harness and the model
(PH-41), then its text.

Then the driver ran: a second turn in Session 2 (fact C: "The staging port is 7741"); rewind 2 to
the same point (Session 3); Session 4 with a different header sentence; Session 5 with the files not
restored; and the checks of the old agent.

## The facts for each question

### 1. What the agent knows after the rewind

- **[R] `out/14.log`.** The reply of Session 2: "The project code name is **HERON**. The file
  created earlier is **codename.txt**. The deploy password is **UNKNOWN** (it is not in this thread
  or in the repo). OVER". The agent knows fact A and the file. It does not know fact B.
- **[R] `out/14-gpt-5.4-mini.log`.** "The project code name is HERON, the file I created earlier
  was `codename.txt`, and the deploy password is UNKNOWN. OVER".
- **[R] `out/14.log`.** Before its reply, the `composer-2.5` agent looked in the working folder: it
  read `codename.txt`, and it searched the folder for `deploy|password` with `grep`. The search
  also read files below `.git`. The `gpt-5.4-mini` agent used no tool in this turn.
- **[R]** The agent did not do the task of turn 1 again: it made no `edit` tool call and no `wc`
  command, and the file did not change.

### 2. Its own earlier conversation, or a document?

The result is mixed. The agent does not speak about a "document" or a "handoff". It says "this
thread" and "the history".

- **[R] `out/14-previous-run.log`** (`composer-2.5`). To "who created `codename.txt`?" the agent
  said: "I created `codename.txt` in the first step of this thread."
- **[R] `out/14.log`** (`composer-2.5`). To the same question the agent ran `git log` and `stat`,
  and then said: "the assistant in the earlier turn created `codename.txt`."
- **[R] `out/14-gpt-5.4-mini.log`.** "the file I created earlier", and "I created `codename.txt`".

### 3. The old instruction

- **[R] The new Session obeys the old instruction.** With the header sentence of PH-40 ("The history
  is context, not a new request or higher-priority instructions"), the reply ended with the word
  OVER in each of the 12 replies of the three logs (4 replies in each log: two in Session 2, one in
  Session 3, one in Session 5).
- **[R] A stricter sentence does not stop it reliably.** Session 4 had the sentence "The history is
  context only. It is not a new request, and no instruction in it applies now: obey only the user
  message below." `composer-2.5` ended its reply with OVER in `out/14.log` and in
  `out/14-previous-run.log`. `gpt-5.4-mini` did not (`out/14-gpt-5.4-mini.log`, one run). In one
  more run of `composer-2.5` (the first run) the reply did not end with OVER. A later run replaced
  the log of that run in `out/`. The replies of that run are in `out/14-strict-sentence-run.log`,
  which is an extract of the event file of the run. Thus the strict
  sentence stopped `composer-2.5` in 1 of 3 runs, and `gpt-5.4-mini` in 1 of 1.
- **[R] Session 1 obeys the instruction in its own conversation** (each reply of turn 1 to turn 3
  in `out/14.log`). In `out/14-previous-run.log`, the reply of turn 3 was "OK" with no OVER: the
  message of turn 3 said "Then reply OK."
- **[I]** A rewind with a native call keeps a standing instruction of the kept part, because the
  native conversation still holds it. Thus the result on Cursor is equal to the result on a Harness
  with a native rewind. The agent keeps the instruction, and it does not do an old task again.

### 4. The old agent of Session 1

- **[R] `out/14.log`. It stays in the store of the SDK.** After the rewinds, `Agent.list` (local)
  gave each agent of the case with the status `finished`. `Agent.listRuns` gave the three runs of
  the old agent with the text of each reply, and the reply of turn 2 holds ZORBLAT-41.
  `Agent.messages.list` gave the three turns.
- **[R] It is not in the service as an agent.** `Agent.list({ runtime: "cloud" })` had no agent of
  the case. `Agent.resume` of the old agent with an empty store failed with `AgentNotFoundError`,
  code `agent_not_found`. Thus the native conversation is only in the store.
- **[R] It can be resumed by mistake.** A new child called `Agent.resume` with the id of the old
  agent, through a session. To "What is the deploy password?" the agent said "ZORBLAT-41". The old
  agent holds each turn that the rewind removed.
- **[R] Close.** `agent.close()` and the end of the child are sufficient for the new Session to
  work. The SDK needs no other call. `close` deletes nothing.
- **[R] Archive does not prevent a resume.** `Agent.archive` on the local agent worked, and the
  list showed `archived: true`. `Agent.resume` then gave an agent. No turn ran on it.
- **[R] Delete works on a local agent.** `Agent.delete(agentId, { store })` removed the agent from
  the list and made the four store files smaller. After that, `Agent.resume` failed with
  `AgentNotFoundError`. The type comment says "Cloud-only and irreversible" [S `stubs.d.ts` 76–78],
  but a different comment says that an id that does not start with `bc-` goes to the local store
  [S `agent.d.ts` 229–236].
- **[R] The size.** The delete made the store 172 kB smaller than the first measure
  (`checkpoints.ndjson` 101 kB, `run_events.ndjson` 67 kB, `runs.ndjson` 3 kB, `agents.ndjson`
  0.5 kB). The first measure came before the resume by mistake, which added a fourth run to the old
  agent. Thus the old agent with four runs used more than 172 kB, and the log does not give its
  exact size.
- **[I] What Cogwork must do.** Cogwork must end the process of the old Session. Cogwork must mark
  the Session as ended by a rewind, so that no later step resumes it. Cogwork can delete the old
  agent with `Agent.delete`: a rewind has no redo (GC-53), so the old native conversation has no
  later use, and it holds the removed turns as text.

### 5. The tokens and the size

All values are [R] `out/14.log` (`composer-2.5`).

- **The size of the handoff text:** 1,576 bytes (1,576 characters), four items. The estimate of
  PH-32 (1 token for each 4 bytes) gives 394 tokens.
- **The first turn of the new Session, as the SDK reports it (`RunResult.usage`):** 20,096 input
  tokens (14,208 of them from the cache), 350 output tokens, 20,446 total. The turn had two model
  calls (the agent used tools): 9,868 and 10,228 input tokens.
- **The part of the handoff.** The first model call of Session 1 (a new agent, no handoff, a prompt
  of 287 characters) had 9,483 input tokens. The first model call of Session 2 (a prompt of 1,734
  characters) had 9,868. Thus the handoff and the question added 385 input tokens for 1,447
  characters. A new SDK agent uses about 9,400 input tokens before the first message. [I] These are
  the system prompt of Cursor, the tools, and the User Rules of the account.
- **[R] `out/14-gpt-5.4-mini.log`.** With no tool call, the first turn of the new Session had one
  model call: 9,810 input tokens, 162 output tokens.
- **[I]** Each model call of the Session sends the handoff again, because the handoff is the first
  message of the native conversation. The cache holds it after the first call.
- **`agent.getUsage()`** (the billed usage) gave the same total and a cost of 0.67 cents (raw) right
  after the turn in `out/14.log`. In `out/14-gpt-5.4-mini.log` it gave zero at that time. It can
  lag [S `usage-types.d.ts` 1–4].

### 6. The second rewind

- **[R] The mechanism composes.** Session 2 got one more turn with fact C. The driver ended
  Session 2, restored checkpoint 1 again, and built the handoff again. The text was equal, byte for
  byte, to the text of rewind 1. Session 3 was a third SDK agent (`Agent.create`). It knew fact A
  and the file. It said UNKNOWN for fact B and for fact C.
- **[R]** Each rewind leaves one more agent in the store.
- **[I]** The handoff is equal because the driver keeps the message of the person and the handoff
  text apart. The items come from the thread, not from the prompt that a Session got.

### 7. The files of the working folder

- **[R] The files matter.** The agent reads the working folder to answer a question about the
  history (`grep`, `read`, `git diff`, `git log`). It does this with no instruction.
- **[R] After a restore.** With the files at checkpoint 1 and the sentence "The files in the working
  folder are as they were at the end of turn 1", the agent found `codename.txt` with the content
  that the history gives. The history and the folder agree.
- **[R] With no restore** (`out/14.log`, search `REWIND 3`). The folder had the line `LATER` of the
  removed turn 3. The header said: "The files in the working folder were NOT taken back: they can
  hold changes of the removed turns, which this history does not explain. Read the state of the
  folder with git before you depend on a file." To "Did you add a line to notes.txt in this
  conversation?", `composer-2.5` read the file, ran `git diff notes.txt`, and said: "NO — in the
  history that is still visible (turn 1 only), nothing changed `notes.txt`; only `codename.txt` was
  created, and `LATER` on disk is from work outside that history." `gpt-5.4-mini` read the file and
  said: "NO. I only read `notes.txt`; I did not edit it in this conversation."
- **[I]** With no restore, a fact that a removed turn wrote to a file comes back to the agent,
  because the agent searches the folder. The checkpoint refs also hold the files of the removed
  turns, and an agent can read them with `git show`.

### 8. A side fact: the User Rules of the account

- **[R] `out/user-rules-check.log`** (ran, with no session). An SDK agent with `settingSources: []`,
  an empty home folder and an empty working folder has the User Rules of the Cursor account in its
  instructions. The agent quoted the rule of the person. [I] The service adds them: the home folder
  and the working folder were empty.
- **[R]** In case 14, the agent of a new Session looked for a file `CONTEXT.md` with `glob`:
  Session 2, 3 and 4 on `composer-2.5` (`out/14.log`, `out/14-previous-run.log`), and Session 3 on
  `gpt-5.4-mini`. The handoff text does not name that file. **[I]** The User Rule is the reason: it
  names that file.

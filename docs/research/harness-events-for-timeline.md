# The Harness events that the timeline needs

Date: 2026-12-16. Resolves [#1713](https://github.com/audio-dog/cogwork/issues/1713). Part of the map
[#1510](https://github.com/audio-dog/cogwork/issues/1510). This branch is not for merge.

**Question:** For each timeline feature that is in the chat spec, which event of each Harness carries
the data, and does the translator of TanStack AI make that event?

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. A label in this
file is the label of the part that has the detail. No real model call was made for this note: an
**[R]** is a run of an earlier note, a log of an earlier probe, the schema that the installed Codex
CLI wrote, or the probe of this note.

**System:** each finding and each row is **shared**. The chat and the AFK system use the same Harness
adapters, the same log and the same fold (SS-58). What a person sees for an event is chat only.

## Terms

- A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor.
- A **thread** is one conversation. A **turn** is one message to the agent and the work until the
  agent stops. A **steer** is a message that a person sends while a turn runs.
- A **Subagent** is an agent that the Harness starts for a part of the work.
- A **tool** is a tool of the Harness. A **Cogwork Tool** is a tool that Cogwork gives the agent.
- An **AG-UI chunk** is one event of the stream that TanStack AI uses (`TEXT_MESSAGE_CONTENT`,
  `TOOL_CALL_START`, ...). A **`CUSTOM` chunk** is an AG-UI chunk with a free name and value, for a
  fact that AG-UI has no chunk for.
- A **Harness adapter** is the code of Cogwork that reads the native events of one Harness and emits
  AG-UI chunks. The **translator** is the function of TanStack AI that does a part of that work.
- The **fold** makes the timeline from the log: `StreamProcessor` of `@tanstack/ai` reads the AG-UI
  chunks, and a **Cogwork reducer** reads the other events (SS-52).
- The **session layer** is the session of `@tanstack/ai-harness`. It adds the `harness.*` events.

## The parts

| Part                                                                              | Content                                                                                              |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [The layer that each Harness shares](./harness-events-for-timeline-shared.md)     | The `harness.*` events, what the fold does with a chunk, and the probe of this note                  |
| [Claude](./harness-events-for-timeline-claude.md)                                 | The 40 frame types of the Claude Agent SDK, `translateSdkStream`, one row for each feature           |
| [Codex](./harness-events-for-timeline-codex.md)                                   | The items and notifications of `codex app-server`, `translateThreadEvents`, one row for each feature |
| [Cursor](./harness-events-for-timeline-cursor.md)                                 | The 19 update types of `@cursor/sdk`, the probe adapter, one row for each feature                    |
| [`processor-probe.mjs`](./harness-events-for-timeline-probes/processor-probe.mjs) | The fold of `SUBAGENT_*`, `ACTIVITY_SNAPSHOT` and `CUSTOM` chunks [R]                                |

Each Harness part has the full row for each feature: the native event with its fields, the file and
line, the result of the translator, what Cogwork must add, and the label of each claim. Each Harness
part lists its own files.

The result of this note is in four files:

- [The findings](./harness-events-for-timeline-findings.md): HE-01 to HE-20.
- [The table](./harness-events-for-timeline-table.md): one row for each feature, with the session
  layer and the three Harnesses.
- [The events that Cogwork must add, and the options](./harness-events-for-timeline-events-to-add.md):
  the list for the Cogwork reducer.
- [The Git features, the earlier records, and what is open](./harness-events-for-timeline-follow-up.md).

## The answer

The translators of TanStack AI give the reply text and the basic tool call. For most other rows, the
Harness adapter of Cogwork must read the native event itself.

| Harness | "The translator"                                                    | What it serves                                                                                                                                                                         |
| ------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude  | `translateSdkStream` of `@tanstack/ai-claude-code` 1.2.0            | It reads 5 of the 40 frame types, each one in part, and it drops each frame of a Subagent [S]. It serves fully: text deltas, reasoning deltas, the plan tool call, a Cogwork Tool call |
| Codex   | `translateThreadEvents` of `@tanstack/ai-codex` 1.3.0, behind a map | It reads the events of `codex exec`, which have less data than the app-server. It serves 5 of the 22 rows. 17 rows need the adapter to read the app-server notifications itself [S]    |
| Cursor  | None. TanStack AI has no translator for `@cursor/sdk` [S]           | The probe adapter of the transport decision is the only translation code. It translates 3 of the 19 update types                                                                       |

The session layer gives more than the map assumed: the start of a turn, its end, the end reason, the
duration, and the state and the point of a steer need no event from a Harness [S], [R for the steer].

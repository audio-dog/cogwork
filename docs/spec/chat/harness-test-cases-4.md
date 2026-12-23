# The cases of the Harness test set: the form of the set

The [first file](harness-test-cases.md) of the area lists the files.

The list of the cases came from prototypes, and some later decisions change what a case can check. Each row
here is about one such case, or about the form of each case.

## The title of a case

<!-- decisions:rows AS-7701 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7701** (assumption, open, shared, proof: module-test) MA-813 puts the ID of a row into the title of the case that proves it. HC-1 to HC-36 have the proof `harness-case`, and no row says which title has them. The spec assumes that the title of a case starts with its ID from the list (TS-10), and then has in brackets its row and the row of the capability that it proves: `HT-2-01 [HT-201, HC-1] The steer joins the turn`. A capability with more than one case is in the title of each of them, so its first case that lands proves the row. The check of TS-04 reads the capability from the data of the case and not from its title. The other choice: one more case for each capability. · Reason: TS-10 and MA-813 give the two IDs. TS-04 asks that each declared capability has a case.
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Structured output

<!-- decisions:rows AS-7702, HC-30, HT-101 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7702** (assumption, open, shared, proof: structure-check) TO-52 and RD-1601 remove the value `structuredOutput` from the contract of an adapter. HC-30 and HT-101 keep it as a capability with a case. The spec assumes that TO-52 and RD-1601 apply: no adapter declares structured output, no ticket builds the case HT-1-01, and an agent gives the result of a Run with the Tool `result` (TO-50). A short text that Cogwork asks of a Harness, such as a title, can use the schema option of that Harness inside its adapter (MA-718, MA-733), and this is no capability. The other choice: the capability stays in the contract, and Codex runs the case. · Reason: TO-52 is a decision of the maintainer. HC-30 and HT-101 come from a list that merged the cases of the prototypes and the capability profile of `main`, and their reason says "Not decided".
- **HC-30** (decision, shared, proof: harness-case) Structured output: a capability that each Harness adapter declares as data (HI-12). Claude Code: Not in the sources. Codex: Yes. Cursor: Not in the sources. Decision: the capability profile of `main`. Cases of the Harness test set that prove it: HT-1-01. Ran on Codex only. · Reason: Not decided: TO-52 (2026-12-14) and RD-1601 remove the value `structuredOutput` from the contract of an adapter, and TO-50 gives the result of a Run with the `result` Tool. The list of 2026-12-18 keeps the capability. An adapter declares the capability only when its case passed on the real Harness (TS-05). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/harness-test-set/docs/research/harness-test-set-capabilities.md)
- **HT-101** (decision, AFK, proof: harness-case) HT-1-01: Send a message with an output schema. The events `structured-output.start` and `structured-output.complete` come with the object. The case applies to an adapter that declares structured output. System: AFK. Capability that the case proves: Structured output (HC-30). Features: AU-17. State on the real Harness, from the prototypes: Claude Code: not run; Codex: ran and passed; Cursor: not run. The Recording holds no call to the Cogwork Tool endpoint. Only a live run proves: nothing more: the replay of the Recording proves the case. Older ids: `Codex 16`. · Reason: Not decided: TO-52 (2026-12-14) and RD-1601 remove the value `structuredOutput` from the contract of an adapter, and TO-50 gives the result of a Run with the `result` Tool. The list of 2026-12-18 keeps the case. If no adapter declares the capability, no Harness runs this case. Structured output is the result of a thread (AU-17). The list of what the two systems share gives the result to the AFK system (SL-27). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/harness-test-set/docs/research/harness-test-set-turn-steer-stop.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A request that no turn can show

<!-- decisions:rows AS-7703, HT-408 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7703** (assumption, open, shared, proof: harness-case) HT-408 says that an adapter declines an approval request at once when no live turn can show it, and its reason says that the case may not exist in the rework. PO-05 says that a request that comes when no turn runs is a request like each other: it shows, and the thread waits for the person. The spec assumes that PO-05 applies. No adapter declines a request of a thread by itself for this reason, no ticket builds the case HT-4-08, and HT-4-07 proves the behaviour. PO-A6 stays, and it is a different case: when a Harness cannot keep a request open and no turn runs, the module `harness` declines the request, and the timeline shows a row that says so. A test of the module proves it (AS-6105), because no Harness of the first build has this limit (HC-11). The other choice: HT-4-08 stays as a case for a process that has no thread, such as the one that writes a title. · Reason: PO-05: a request that Cogwork declines with no sign is a failure that the person cannot see. The case came from a prototype in which only a `chat()` call could show a request.
- **HT-408** (decision, shared, proof: harness-case) HT-4-08: An approval request comes when no live turn can show it. The adapter answers `decline` at once, and the action is not done. System: shared. Capability that the case proves: Approval request (HC-6). Features: AQ-01 (doubtful: the nearest feature). State on the real Harness, from the prototypes: Claude Code: not run; Codex: ran and passed; Cursor: not run. The Recording holds no call to the Cogwork Tool endpoint. Only a live run proves: nothing more: the replay of the Recording proves the case. Older ids: `Codex 18`. · Reason: The case comes from `chat()` with no live turn. In the rework each turn is live, so the case may not exist. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/harness-test-set/docs/research/harness-test-set-requests.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The daemon stops

<!-- decisions:rows AS-7704 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7704** (assumption, open, shared, proof: harness-case) HT-822, HT-823 and HT-824 say what the prototype showed with the Tool endpoint in a process of its own. In the build, a stop of the daemon also stops each Harness process, and a new process gets a new token (PO-42, PO-50). The spec assumes this form of the three cases. HT-8-22: the daemon stops while the handler of a Tool runs. The Harness process stops with the daemon, so nothing in Cogwork can read the error of the call: the case does not check that error, its limit of 1 second, or that the Harness process lives. The case starts the daemon again and checks two facts: the turn continues in a new process and ends, and the record of the Tool host has no second call with the call id of the call that was open. HT-8-23 (not on Cursor, AS-7710): after the start of the daemon, a request with the token from before the stop gets the HTTP status 401, and no Tool runs. HT-8-24: after the start of the daemon, the next turn runs in a new process that resumes the Session, on each Harness, and a call of a Cogwork Tool in it runs. `setMcpServers` is not the way back on Claude Code. The other choice: the case runner gives the Tool endpoint a process of its own, as the prototype did. · Reason: The reason of the three rows says "Not decided" and names what the build can check. PO-42 and PO-50 are the decisions on the process. MA-1028: a call that was open at the stop is lost, and the continuation message continues the turn (PO-44).
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Time, and the processes of the commands

<!-- decisions:rows AS-7705, AS-7706 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7705** (assumption, open, shared, proof: module-test) MV-06 says that a case runs on the live clock, and that a test of a time limit of an adapter is a module test on the test clock. HT-1002 (a check of an account has a deadline) and the Cursor part of HT-1009 (no output for 5 minutes is not a failure) are cases about a time limit, and a replay does not wait for the times (TS-20). The spec assumes two parts for each. The case stays in the set: in HT-10-02 the case gives the adapter a deadline of 1 second, the Recording has no answer to the check, and the result is "not known"; in HT-10-09 the case checks that the turn completes. A module test on the test clock proves the real times: the deadlines of MA-103, and 5 minutes with no output on Cursor. The other choice: each case waits for the real time. · Reason: MV-06 is the later decision (2026-12-21). A case that waits for the real times makes each pull request wait.
- **AS-7706** (assumption, open, shared, proof: module-test) HT-301, HT-305, HT-506, HT-604, HT-605, HT-606 and HT-607 check that no OS process of a command stays, and they say that the case also runs on each pull request because the fake is a real process. In a replay the fake does no action (FK-20), so it starts no command, and no such process exists. The spec assumes that in a replay these cases check only the Harness process itself (its end and its signal), the stop calls that the adapter sends, and the state of the thread. The check of the processes of the commands is for the live run. A module test of `harness` proves the stop of PO-41 on each pull request: a scripted adapter starts a real child process that starts one more, the test ends the first one with `SIGKILL`, and no process stays. A second module test proves the end of HT-6-07 on each pull request: the scripted adapter starts a child process that does not end at the end of its input, and this child starts one more process. The test ends the process that holds the module with `SIGKILL`, and starts the module again on the same Data folder. The module finds the child in the process record (PO-35), stops it and each process below it, and no process stays. The other choice: the fake starts a real command for each item of background work. · Reason: FK-20 and MA-125 make the same difference for files. HT-606 ran and failed on each Harness, so its behaviour is work of Cogwork and needs a test that runs on each pull request. A Harness ends its commands at the end of its input (PO-41), so only a process that does not end by itself shows if the start of the daemon stops it.
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The compaction on Cursor

<!-- decisions:rows AS-7707 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7707** (assumption, open, shared, proof: harness-case) HI-55, HC-21 and HT-719 give `/compress` as the compaction on Cursor. MA-415 and ET-20 say that only `agent.summarize()` of `@cursor/sdk` starts a compaction on request. The spec assumes that the Cursor adapter calls `agent.summarize()`, and that it sends no message with the text `/compress` to the agent. The live run of HT-7-19 proves it. The other choice: the adapter sends `/compress` as a prompt. · Reason: t3code does this: `/compress` is only the text in its thread, and its adapter then calls `agent.summarize()` ([adapter.ts](https://github.com/pingdotgg/t3code/blob/61ee644f16f36903f3091cf118d42aaf550bf101/packages/provider-cursor/src/server/adapter.ts#L2991), [CursorAgentSdk.ts](https://github.com/pingdotgg/t3code/blob/61ee644f16f36903f3091cf118d42aaf550bf101/packages/provider-cursor/src/server/CursorAgentSdk.ts#L816), read in source).
<!-- prettier-ignore-end -->
<!-- decisions:end -->

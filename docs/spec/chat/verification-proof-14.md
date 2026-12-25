# The proof of the chat: the work of a turn, and the Welcome page

The [first file](verification-proof.md) of the area lists the files, and
[file 3](verification-proof-3.md) says what an ability is.

The ticket split of the features found starts that no ability gave. Most of them are one more sentence
in a row of the files 3, 4, 7, 11, 12 and 13. The two rows below are new.

## The work of a turn

[File 7](verification-proof-7.md) has the values and the edits of a turn. This row gives the other tool
calls and the reasoning.

<!-- decisions:rows AS-2361 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-2361** (assumption, open, shared, proof: module-test) Lines of the timeline start from the work of a turn with given content: commands, reads, searches, calls of other tools, and reasoning. AS-2308 names none of them, and AS-2352 gives only an edit. The spec assumes `cogwork.nextTurn({ work })`. `work` is a list in the order of the turn. An entry is a reasoning block with its text, which can be empty, or one tool call of the Harness: `command` (its text, its output, its exit code, and if it failed), `read` (the path), `search` (the pattern), `webSearch` (the query), `mcpTool` (the server, the tool, its arguments, and its result or its failure) or `tool` (a name that Cogwork does not know, with its arguments and its result). The fake puts these values into the `in` entries of a block or of a call of that kind (MV-07), and it plays the entries one time for each entry of the list. So one Recording with one command gives a turn with 40. The Recording has one block or one call of each kind that the list uses, and a kind that no Recording of the Harness has follows AS-2311. An entry of a tool call with `hold: true` is a hold of AS-2309: the fake sends the start of the call and stops before its result. For a command on Codex, which sends the live output in the stream, the fake sends the parts of `liveOutput` before that stop. The rules of AS-2307 and AS-2308 apply. The other choice: one Recording for each turn of a line. · Reason: It follows AS-2352: content is a value, and not a new kind of turn (AS-2311). EF-1 gives the kinds of a tool call. A strict replay does no action (FK-20), so the output and the result of a call are values also. On Claude Code the live output is the file of AS-2354. Not ran. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Welcome page

<!-- decisions:rows AS-2362 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-2362** (assumption, open, shared, proof: module-test) An instance has a new Data folder with no Project (SN-02). When the Welcome page is built, the app shows that page at such a start, so each Scenario starts on it. The spec assumes the option `welcomePage` of a test. With `"finished"`, the default, the fixture finishes the page before it gives the window to the Scenario, as a person does with "Start without an agent": with the command of the app (AS-2301), or with a click when the act is no command. With `"shown"`, the fixture does nothing, and the Scenario starts on the Welcome page. The fixture does the act one time for each Data folder, and not after a restart (AS-2318). The option exists before the page, and until then the act does nothing. The ticket that builds the page fills the act in the same change, because each Scenario of a different feature fails without it. The other choice: each Scenario finishes the page in its first step. · Reason: It follows AS-2301: the fixture makes a state with the act that causes it, and writes no fact into a store. With the default, a Scenario of a different feature does not change when the page is built. t3code keeps the fact in its client settings (read in source). Not ran. · Sources: [1](https://github.com/pingdotgg/t3code/blob/61ee644f16f36903f3091cf118d42aaf550bf101/apps/web/src/onboarding/firstRun.ts)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

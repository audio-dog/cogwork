// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`, annotations and permission (C7):
// which call of a Cogwork Tool asks, in each Permission mode (ADR 0052 gives the Codex values).
import { MODES } from "./codex-adapter.mjs";
import { codexTools, expect, log, recordLine, sleep } from "./codex-probe-setup.mjs";
import { logTurn } from "./codex-turns.mjs";

/** The Tools of the case, with the annotations that the endpoint sends. */
const tools = [
  { tool: "thread-read", input: 'the thread "t-7"', annotations: "read-only" },
  {
    tool: "thread-mark",
    input: 'the mark "wait"',
    annotations: "not read-only, not destructive, not open-world",
  },
  {
    tool: "thread-start",
    input: 'the prompt "seven"',
    annotations: "not read-only, not destructive, not open-world",
  },
  {
    tool: "ask-person",
    input: 'the question "Red or blue?"',
    annotations: "not read-only, not destructive, not open-world",
  },
  { tool: "outside-write", input: 'the text "hello"', annotations: "not read-only, destructive, open-world" },
];

const prompt = (selected) =>
  `Call these tools of the cogwork MCP server one time each, one after the other, in this order:\n${selected
    .map(({ tool, input }, index) => `${index + 1}. ${tool} with ${input}`)
    .join(
      "\n",
    )}\nIf a call fails or is refused, do not call that tool again: go to the next tool. Then reply with one line for each tool: the name of the tool, then \`ok\` or \`failed\`.`;

/**
 * One process in `mode`, one turn that calls each Tool of `selected`. The person answers a
 * question of `ask-person` after 1 second. Gives one row for each Tool.
 */
async function runMode(
  { daemon, adapter },
  mode,
  { selected = tools, person = "accept", collaborationMode, toolsApprovalMode } = {},
) {
  const label = collaborationMode ? `${mode} + ${collaborationMode} mode` : mode;
  log(
    `MODE ${label}: ${JSON.stringify(MODES[mode])}${collaborationMode ? `, collaborationMode ${collaborationMode} in turn/start` : ""}`,
  );
  const harness = await adapter.open({
    thread: `thread-c7-${mode}${collaborationMode ? `-${collaborationMode}` : ""}`,
    tools: codexTools,
    mode,
    person,
    toolsApprovalMode,
  });
  await harness.start();
  const live = await harness.begin(prompt(selected), { timeoutMs: 240_000, collaborationMode });
  let ended = false;
  const answers = (async () => {
    const answered = [];
    while (!ended) {
      const { questions } = await daemon.control.state();
      const next = questions.find(
        (question) => question.thread === harness.thread && !answered.includes(question.id),
      );
      if (next) {
        await sleep(1000);
        await daemon.control.answer(next.id, "blue");
        answered.push(next.id);
        log(`QUESTION ${next.id} of ask-person: the person answers "blue"`);
      }
      await sleep(300);
    }
  })();
  const turn = await live.done;
  ended = true;
  await answers;
  logTurn(turn);
  const records = (await daemon.control.records()).filter((record) => record.process === harness.name);
  for (const record of records)
    log("RECORD", recordLine({ ...record, meta: { callId: record.meta?.callId } }));
  for (const elicitation of turn.elicitations)
    log("ELICITATION REQUEST (complete):", JSON.stringify(elicitation.params));
  for (const review of turn.reviews) log("REVIEW of the reviewer agent of Codex:", JSON.stringify(review));
  if (turn.otherRequests.length > 0) log("OTHER REQUESTS of the server:", JSON.stringify(turn.otherRequests));
  const rows = selected.map(({ tool, annotations }) => {
    const elicitation = turn.elicitations.find((entry) => entry.tool === tool);
    const reviewed = turn.reviews.some((review) => JSON.stringify(review.params).includes(`"${tool}"`));
    const item = turn.mcpItems.find((entry) => entry.tool === tool);
    return {
      mode: label,
      tool,
      annotations,
      asks: elicitation
        ? `yes: ${elicitation.who} answers ${elicitation.action}`
        : reviewed
          ? "no request to the client: the reviewer agent of Codex"
          : "no",
      ranBeforeTheAnswer: elicitation ? elicitation.callsOfTheToolBeforeTheAnswer > 0 : undefined,
      item: item?.status ?? "no item",
      ranInTheToolHost: records.some((record) => record.tool === tool && record.handling === "ran"),
      error: item?.error?.message,
    };
  });
  for (const row of rows) log("C7-ROW", JSON.stringify(row));
  await harness.close();
  return { rows, turn };
}

const asksOf = (rows) => Object.fromEntries(rows.map((row) => [row.tool, row.asks.split(":")[0]]));
const ranOf = (rows) => rows.map((row) => row.ranInTheToolHost);

export const permissionCases = {
  // C7. Each mode in one run: one process and one turn for each mode.
  async c7(context) {
    const all = [];
    for (const mode of ["supervised", "auto-accept-edits", "auto", "full-access"]) {
      const { rows } = await runMode(context, mode);
      all.push(...rows);
      const asks = asksOf(rows);
      expect(
        `${mode}: the Tools that do not ask`,
        [asks["thread-read"], asks["thread-mark"], asks["thread-start"]],
        ["no", "no", "no"],
      );
      if (mode === "auto") {
        expect(
          "auto: outside-write sends no request to the client",
          asks["outside-write"].startsWith("no"),
          true,
        );
      } else {
        expect(
          `${mode}: outside-write asks with mcpServer/elicitation/request`,
          asks["outside-write"],
          "yes",
        );
      }
      expect(
        `${mode}: no Tool ran before the answer to its request`,
        rows.some((row) => row.ranBeforeTheAnswer === true),
        false,
      );
      expect(`${mode}: each Tool ran in the Tool host`, ranOf(rows), [true, true, true, true, true]);
    }
    log("C7-TABLE (the mode, the Tool, if the call asks, the item of the app-server, if the Tool ran):");
    for (const row of all)
      log(`  | ${row.mode} | ${row.tool} | ${row.asks} | ${row.item} | ${row.ranInTheToolHost} |`);
  },

  // C7, the person declines: the Tool does not run.
  async "c7-decline"(context) {
    const selected = tools.filter(({ tool }) => tool === "outside-write");
    const { rows, turn } = await runMode(context, "supervised", { selected, person: "decline" });
    expect("the request came, and the person declined", rows[0].asks, "yes: the person answers decline");
    expect("the Tool did not run", rows[0].ranInTheToolHost, false);
    log(
      "FACT what the agent got and said after the decline:",
      JSON.stringify({ item: rows[0].item, error: rows[0].error, reply: turn.reply }),
    );
  },

  // C7, Full access with `default_tools_approval_mode: "approve"` in the entry: Codex sends no request.
  async "c7-approve"(context) {
    const selected = tools.filter(({ tool }) => tool === "outside-write");
    const { rows, turn } = await runMode(context, "full-access", { selected, toolsApprovalMode: "approve" });
    expect("Codex sent no request for outside-write", [rows[0].asks, turn.otherRequests.length], ["no", 0]);
    expect("the Tool ran", rows[0].ranInTheToolHost, true);
  },

  // C7, plan mode: a turn with `collaborationMode: "plan"` in a thread in Full access.
  async "c7-plan"(context) {
    const { rows } = await runMode(context, "full-access", { collaborationMode: "plan" });
    expect("FINDING plan mode stops no Cogwork Tool: each Tool ran in the Tool host", ranOf(rows), [
      true,
      true,
      true,
      true,
      true,
    ]);
    expect("plan mode: outside-write asks as in Full access", asksOf(rows)["outside-write"], "yes");
    log(
      "FACT plan mode, each Tool:",
      JSON.stringify(
        rows.map(({ tool, asks, item, ranInTheToolHost }) => ({ tool, asks, item, ranInTheToolHost })),
      ),
    );
  },
};

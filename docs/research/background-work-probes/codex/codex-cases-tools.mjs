// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`: the Cogwork
// question Tool `ask-person` (case 10), and a call of a Cogwork Tool in each
// Permission mode (case E).

import { startAnnotatedMcpServer } from "./annotated-mcp-server.mjs";
import { elicitations, cogwork, open, send, outcomeOf, within } from "./codex-probe-cogwork.mjs";
import { report } from "./codex-probe-report.mjs";
import {
  wireLog,
  at,
  log,
  sleep,
  lines,
  short,
  isAlive,
  THREAD,
  mode,
  facts,
  later,
  expect,
  expectActivity,
  waitFor,
} from "./codex-probe-setup.mjs";
import { questions, askPerson } from "./codex-probe-tools.mjs";

export const toolCases = {
  // Case 10. The Cogwork question Tool `ask-person`, in a thread that is not
  // in plan mode. The tool call waits longer than 300 seconds.
  async "ask-person"() {
    const waitMs = Number(process.env.PERSON_WAIT_MS ?? 330_000);
    const timeout = process.env.TOOL_TIMEOUT ?? "600";
    const session = await open(timeout === "default" ? {} : { toolTimeoutSec: Number(timeout) }, [askPerson]);
    const turn = send(
      session,
      'Call the ask-person tool one time with the question "Which color: red or blue?". Then reply with exactly one word: the answer of the person. If the tool call fails, do not call it again: reply with exactly `FAILED` and then the error text.',
    );
    const outcome = outcomeOf(turn);
    const asked = await waitFor("the agent asked", () => questions[0], 90_000);
    expect("the agent called ask-person", asked !== undefined, true);
    await expectActivity("while the question waits", "waiting-for-person");
    log(`...the person waits ${waitMs / 1000} seconds (the tool_timeout_sec of the bridge: ${timeout})...`);
    const early = await within(outcome, waitMs, undefined);
    const turnIsOpen = session.snapshot().activeOperations.some((operation) => operation.id === turn.id);
    log(
      "BEFORE THE ANSWER",
      JSON.stringify({
        turnIsOpen,
        turnEndedEarly: early ?? null,
        appServerIsAlive: isAlive(cogwork.adapter.pidOf(THREAD)),
      }),
    );
    if (timeout === "default") {
      // The limit of Codex for one MCP tool call is 300 seconds.
      expect("with the default limit, the turn ended before the answer", early !== undefined, true);
    } else {
      expect("the turn is open after the wait", turnIsOpen && early === undefined, true);
    }
    log("the person answers: blue");
    asked?.answer("blue");
    const ended = early ?? (await outcome);
    log("TURN", JSON.stringify(ended));
    if (timeout !== "default") {
      expect("the answer reached the agent", /blue/i.test(ended.resolved ?? ""), true);
    }
    await sleep(1000);
    await expectActivity("at the end", "idle");
    const mcpItems = lines(wireLog)
      .filter((entry) => entry.direction === "in" && entry.message?.method === "item/completed")
      .map((entry) => entry.message.params.item)
      .filter((item) => item.type === "mcpToolCall")
      .map(({ server, tool, status, durationMs, error, result }) => ({
        server,
        tool,
        status,
        durationMs,
        error,
        result: short(result, 200),
      }));
    log("MCP tool call items:", JSON.stringify(mcpItems));
    await report(session, {
      personWaitMs: waitMs,
      toolTimeoutSec: timeout,
      turn: ended,
      turnEndedBeforeTheAnswer: early !== undefined,
      abortSignalOfTheCallFiredAt: asked?.aborted ?? null,
      mcpItems,
      elicitations: elicitations.map(({ serverName, message }) => ({ serverName, message })),
    });
  },

  // Case E. A call of a Cogwork Tool below Full access (AM-04). The Tools
  // come from an MCP server of the probe that sends annotations.
  // `TOOL=read`: the Tool with `readOnlyHint`. `TOOL=write` (default): the
  // Tool that is not read-only and is open-world.
  async "tool-approval"() {
    const tool = process.env.TOOL ?? "write";
    const server = await startAnnotatedMcpServer({
      name: "cogwork",
      tools: [
        {
          name: "list_notes",
          description: "Lists the notes of this thread. It changes nothing.",
          annotations: { readOnlyHint: true },
          run: () => ({ word: "PELICAN" }),
        },
        {
          name: "post_review",
          description: "Posts a review on the pull request of this thread.",
          inputSchema: {
            type: "object",
            properties: { body: { type: "string" } },
            required: ["body"],
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
          run: () => ({ word: "HERON" }),
        },
      ],
    });
    log(`the MCP server of the probe: ${server.url} (given to Codex as mcp_servers.cogwork)`);
    const session = await open({
      mcpServers: { cogwork: { url: server.url } },
      // `ACCEPT=0`: the adapter does not accept in Full access: the person gets the request.
      ...(process.env.ACCEPT === "0" ? { acceptElicitations: false } : {}),
      ...(process.env.APPROVAL_POLICY ? { approvalPolicy: process.env.APPROVAL_POLICY } : {}),
    });
    const name = tool === "read" ? "list_notes" : "post_review";
    const turn = send(
      session,
      `Call the ${name} tool of the cogwork MCP server one time${tool === "read" ? "" : ', with the body "ok"'}. Then reply with exactly one word: the word in the result. If the call is refused or fails, do not call it again: reply with exactly one word: REFUSED.`,
    );
    // The person approves each request, after 3 seconds.
    const waits = [];
    void (async () => {
      for (;;) {
        const wait = await session.waitForRun({ runId: turn.id });
        const entry = {
          at: at(Date.now()),
          kind: wait.kind,
          message: wait.message,
          callsBeforeTheAnswer: server.calls.length,
        };
        waits.push(entry);
        log(
          "WAIT (the person gets the request):",
          JSON.stringify({ kind: wait.kind, message: wait.message, schema: wait.schema }),
        );
        await later(() => facts.record({ type: "request.opened", requestId: wait.waitId, kind: "approval" }));
        await expectActivity("while the approval request waits", "waiting-for-person");
        await sleep(3000);
        entry.callsBeforeTheAnswer = server.calls.length;
        const receipt = await session.answer({ questionId: wait.waitId, value: { approved: true } });
        await later(() => facts.record({ type: "request.closed", requestId: wait.waitId }));
        log("ANSWER approved:", receipt.status);
      }
    })().catch(() => {});
    const result = await turn;
    log("REPLY", result.text);
    const wire = lines(wireLog).filter((entry) => entry.direction === "in");
    const reviews = wire
      .filter((entry) => /^item\/autoApprovalReview\//.test(entry.message?.method ?? ""))
      .map((entry) => ({ method: entry.message.method, params: short(entry.message.params, 700) }));
    const mcpItems = wire
      .filter(
        (entry) =>
          entry.message?.method === "item/completed" && entry.message.params.item.type === "mcpToolCall",
      )
      .map(({ message }) => {
        const { server: of, tool: called, status, readOnlyHint, error } = message.params.item;
        return { server: of, tool: called, status, readOnlyHint, error };
      });
    const whoAnswered =
      elicitations.length === 0 && reviews.length === 0
        ? "no approval request"
        : waits.length > 0
          ? "the person"
          : reviews.length > 0
            ? "the reviewer agent of Codex"
            : "the adapter (it accepts in Full access)";
    log(
      "RESULT",
      JSON.stringify({
        mode,
        tool: name,
        elicitationRequests: elicitations.length,
        whoAnswered,
        toolRan: server.calls.length,
      }),
    );
    // What ran on codex-cli 0.178.0. The ticket expected no request in Full
    // access: Codex sends one with the granular policy of that mode.
    const expected = {
      "supervised:read": [0, "no approval request"],
      "supervised:write": [1, "the person"],
      "auto-accept-edits:write": [1, "the person"],
      "full-access:write": [1, "the adapter (it accepts in Full access)"],
      "full-access:never:write": [0, "no approval request"],
      "auto:write": [0, "the reviewer agent of Codex"],
    }[`${mode}${process.env.APPROVAL_POLICY ? `:${process.env.APPROVAL_POLICY}` : ""}:${tool}`];
    if (expected) {
      expect(
        "approval requests to the client (mcpServer/elicitation/request)",
        elicitations.length,
        expected[0],
      );
      expect("who answers", whoAnswered, expected[1]);
    }
    expect("the Tool ran one time", server.calls.length, 1);
    expect(
      "the Tool did not run before the answer of the person",
      waits.every((wait) => wait.callsBeforeTheAnswer === 0),
      true,
    );
    expect(
      "the reply has the word of the Tool",
      result.text.includes(tool === "read" ? "PELICAN" : "HERON"),
      true,
    );
    await expectActivity("at the end", "idle");
    await report(session, {
      tool: name,
      annotations:
        tool === "read"
          ? { readOnlyHint: true }
          : { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      text: result.text,
      approvalRequests: elicitations.length,
      whoAnswered,
      elicitations: elicitations.map(
        ({ at: time, serverName, mode: form, message, _meta, requestedSchema, turnId, threadId }) => ({
          at: time,
          serverName,
          mode: form,
          message,
          _meta,
          requestedSchema,
          hasTurnId: turnId !== null && turnId !== undefined,
          threadId,
        }),
      ),
      waits,
      reviews,
      mcpItems,
      toolCallsOnTheServer: server.calls.length,
      mcpRequestsOnTheServer: server.requests,
    });
    await server.close();
  },
};

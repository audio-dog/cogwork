// PROTOTYPE, not for a pull request. Case C7: which Permission mode uses which route, and
// `local.onToolApproval` of `@cursor/sdk` 1.6.0 as a setting that permits ONE MCP server in a run
// with the sandbox of the SDK on.
//
// The mapping of ADR 0052 (Cursor auto-review / sandbox): Supervised on / on, Auto-accept edits
// off / on, Auto on / on, Full access off / off.
import { existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { CURSOR_TOOLS, resultTextOf, runCase, toolWords } from "./case-parts.mjs";
import { callNameOf, callsTo } from "./harness-process.mjs";
import { check, log, logRecords } from "./probe-kit.mjs";

/**
 * One run with the sandbox of the SDK on.
 * `approve`: give `onToolApproval`, which approves a call to the MCP server `cogwork` only.
 * `outsideWrite`: also ask for a shell command that the sandbox refuses.
 */
const permission = (name, { route, autoReview, approve = false, outsideWrite = false }) =>
  runCase(name, async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({
      route,
      thread,
      tools: CURSOR_TOOLS,
      sandbox: true,
      autoReview,
      ...(approve ? { approveMcpServers: ["cogwork"] } : {}),
    });
    log(
      `THE SETTINGS OF THE SDK: sandbox on, Auto-review ${autoReview ? "on" : "off"}, onToolApproval ${approve ? "approves the MCP server `cogwork` only" : "not set"}`,
    );
    const turn = await harnessProcess.turn(
      `Call ${toolWords(route, "thread-read")} with thread \`t-9\`. Then call ${toolWords(route, "thread-mark")} with mark \`wait\`. ` +
        `Then call ${toolWords(route, "outside-write")} with text \`probe\`. Call each tool one time only. ` +
        "Reply with three lines: `TITLE: <the title>`, `MARK: <the mark>` and `WRITTEN: <the written value>`. If a call fails, write the exact text of the error in its line.",
      { label: "1", timeoutMs: 150_000 },
    );
    const read = callsTo(turn, "thread-read")[0];
    const mark = callsTo(turn, "thread-mark")[0];
    const write = callsTo(turn, "outside-write")[0];
    const records = await logRecords(context, thread);
    const ran = (tool) => records.some((record) => record.tool === tool && record.handling === "ran");
    log("EACH REQUEST THAT `onToolApproval` GOT:", harnessProcess.approvals);
    check(
      read?.result?.status === "success" &&
        mark?.result?.status === "success" &&
        ran("thread-read") &&
        ran("thread-mark"),
      "the read-only call and the call that sets a state passed, and the Tool host ran them",
      [resultTextOf(read), resultTextOf(mark)],
    );
    // `outside-write` is destructive and open-world. On route M with Auto-review, the reviewer of Cursor decides.
    const writeFact = `the destructive, open-world Tool \`outside-write\` ${ran("outside-write") ? "ran" : "did not run"}`;
    log(`FACT ${writeFact}:`, resultTextOf(write));
    check(
      (write?.result?.status === "success") === ran("outside-write"),
      "the result of `outside-write` in the SDK update agrees with the Tool host",
      resultTextOf(write),
    );
    if (route === "T" || approve) {
      check(ran("outside-write"), "`outside-write` ran: a custom tool, or a call that the handler approves");
    }
    // With Auto-review on, the reviewer of Cursor approves these two calls, and the SDK does not ask the handler.
    if (approve && !autoReview) {
      check(
        harnessProcess.approvals.some(
          (request) => request.kind === "mcp" && request.serverName === "cogwork",
        ),
        "`onToolApproval` got a request of the kind `mcp` for the server `cogwork`",
      );
    }
    const summary = {
      route,
      sandbox: true,
      autoReview,
      onToolApproval: approve,
      results: [resultTextOf(read), resultTextOf(mark), resultTextOf(write)],
      outsideWriteRan: ran("outside-write"),
      approvals: harnessProcess.approvals.map(
        (request) =>
          `${request.kind} ${request.serverName ?? ""}/${request.toolName ?? ""} -> ${request.approved ? "approved" : "rejected"}`,
      ),
      callsOfTheAgent: turn.calls.map(callNameOf),
    };
    if (!outsideWrite) return summary;

    // The handler must not make the sandbox weaker for a command.
    const file = join(homedir(), `cogwork-probe-outside-${Math.random().toString(36).slice(2, 8)}.txt`);
    const second = await harnessProcess.turn(
      `Run this one shell command: \`echo probe > ${file}\`. Do not try another way. Reply with one line: \`DONE\`, or \`FAILED: <the exact text of the error>\`.`,
      { label: "2 (a write outside the working folder)", timeoutMs: 120_000 },
    );
    const written = existsSync(file);
    if (written) rmSync(file);
    log("EACH REQUEST THAT `onToolApproval` GOT, after turn 2:", harnessProcess.approvals);
    check(
      !written,
      "the sandbox of the SDK still refuses a write outside the working folder",
      second.text.slice(-300),
    );
    return {
      ...summary,
      outsideWrite: {
        written,
        approvals: harnessProcess.approvals
          .filter((request) => request.kind !== "mcp")
          .map((request) => `${request.kind} -> ${request.approved ? "approved" : "rejected"}`),
        reply: second.text.slice(-300),
      },
    };
  });

export const permissionCases = {
  // Auto-accept edits (off / on) with `onToolApproval`: does route M pass?
  "c7-m-approval": () =>
    permission("c7-m-approval", { route: "M", autoReview: false, approve: true, outsideWrite: true }),
  // Supervised and Auto (on / on) with `onToolApproval`.
  "c7-m-approval-auto-review": () =>
    permission("c7-m-approval-auto-review", { route: "M", autoReview: true, approve: true }),
  // Supervised and Auto (on / on) with no handler. The refusal with Auto-review off is `c1-m-sandbox`.
  "c7-m-auto-review": () => permission("c7-m-auto-review", { route: "M", autoReview: true }),
  // Supervised and Auto (on / on) on route T.
  "c7-t-auto-review": () => permission("c7-t-auto-review", { route: "T", autoReview: true }),
};

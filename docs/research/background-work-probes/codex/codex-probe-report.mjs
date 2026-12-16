// PROTOTYPE, not for a pull request. What each case of `real-codex.mjs`
// prints at its end: the JSON-RPC lines of the wire log, the session log, the
// facts, and the report.

import {
  turns,
  steerLifecycle,
  idleRequests,
  adapters,
  cogwork,
  logRecords,
} from "./codex-probe-cogwork.mjs";
import {
  which,
  versions,
  roots,
  hasLiveTurn,
  cliVersion,
  wireLog,
  at,
  sleep,
  lines,
  spawns,
  short,
  MODEL,
  EFFORT,
  MODES,
  mode,
  wakeVia,
  facts,
  settled,
  assertions,
} from "./codex-probe-setup.mjs";

/** The JSON-RPC lines of the case that show the protocol, from the wire log. */
function wireSummary() {
  const shown = [];
  const methodOfId = new Map();
  const counts = {};
  let rootTurn;
  let hadTurn = false;
  let rootThread;
  const itemTypes = [
    "commandExecution",
    "userMessage",
    "agentMessage",
    "mcpToolCall",
    "collabAgentToolCall",
    "subAgentActivity",
    "functionCallOutput",
    "sleep",
  ];
  const always = [
    "initialized",
    "turn/started",
    "turn/completed",
    "serverRequest/resolved",
    "error",
    "thread/started",
    "thread/closed",
    "thread/status/changed",
    "item/autoApprovalReview/started",
    "item/autoApprovalReview/completed",
    "item/commandExecution/terminalInteraction",
    "process/exited",
    "warning",
    "guardianWarning",
  ];
  for (const { at: time, direction, message } of lines(wireLog)) {
    if (["end", "non-json", "read-error", "observe-error"].includes(direction)) {
      shown.push(`[${at(time)}s] ${direction} ${short(message, 300)}`);
      continue;
    }
    if (direction === "stderr") continue;
    const { id, method, params, result, error } = message;
    const isRequest = id !== undefined && method !== undefined;
    const isResponse = id !== undefined && method === undefined;
    if (isRequest) methodOfId.set(`${direction}:${id}`, method);
    const between = hadTurn && rootTurn === undefined ? " (no turn runs)" : "";
    if (direction === "in" && !isRequest && !isResponse && method) {
      counts[method] = (counts[method] ?? 0) + 1;
    }
    const stamp = `[${at(time)}s]`;
    if (isRequest) {
      shown.push(
        `${stamp} ${direction === "out" ? "-> request" : "<- SERVER REQUEST"} id=${id} ${method}${between} ${short(params, method === "thread/start" ? 2500 : 500)}`,
      );
    } else if (isResponse) {
      const of = methodOfId.get(`${direction === "out" ? "in" : "out"}:${id}`);
      if (of === "thread/start" && result?.thread?.id) rootThread = result.thread.id;
      shown.push(
        `${stamp} ${direction === "out" ? "-> response" : "<- response"} id=${id} (${of}) ${short(error ? { error } : result, of?.startsWith("thread/backgroundTerminals") ? 900 : of?.startsWith("thread/") ? 200 : 500)}`,
      );
    } else if (always.includes(method)) {
      shown.push(
        `${stamp} ${direction === "out" ? "-> notification" : "<- notification"} ${method}${method === "turn/started" ? "" : between} ${short(params ?? null, 420)}`,
      );
    } else if (
      (method === "item/started" || method === "item/completed") &&
      itemTypes.includes(params.item.type)
    ) {
      const {
        type,
        id: itemId,
        clientId,
        text,
        command,
        status,
        exitCode,
        content,
        phase,
        server,
        tool,
      } = params.item;
      const { processId, source, receiverThreadIds, agentsStates, kind, agentThreadId, agentPath, prompt } =
        params.item;
      shown.push(
        `${stamp} <- notification ${method}${between} ${short({ threadId: params.threadId === rootThread ? "(session thread)" : params.threadId, turnId: params.turnId, type, id: itemId, clientId, text, phase, command, processId, source, server, tool, status, exitCode, content, receiverThreadIds, agentsStates, kind, agentThreadId, agentPath, prompt }, 700)}`,
      );
    }
    if (direction === "in" && params?.threadId === rootThread) {
      if (method === "turn/started") rootTurn = params.turn.id;
      if (method === "turn/completed") {
        rootTurn = undefined;
        hadTurn = true;
      }
    }
  }
  return { shown, notificationCounts: counts };
}

/** The session log, the snapshot and the transcript, printed. */
async function dumpSession(session, label) {
  console.log(`--- SESSION LOG (${label}): the records of the inputs, the notes and the turns ---`);
  for (const record of await logRecords()) {
    if (/^harness\.(input|note|interrupted|receipt)/.test(record.type)) {
      console.log(`  #${record.seq} ${short(record, 420)}`);
    }
  }
  console.log(`--- EVENTS harness.input.* of the session (${label}) ---`);
  for (const { at: time, name, value } of cogwork.inputEvents) {
    console.log(`  [${time}s] ${name} ${short(value, 300)}`);
  }
  console.log(`--- TRANSCRIPT (${label}) ---`);
  for (const message of await session.transcript()) {
    console.log(
      `  ${message.role}${message.metadata ? ` metadata=${JSON.stringify(message.metadata)}` : ""}: ${short(message.content, 220)}`,
    );
  }
  const { status, activeOperations, queuedTurns, waitingInputs, pendingWaits } = session.snapshot();
  console.log(
    `--- SNAPSHOT (${label}) --- ${JSON.stringify({ status, activeOperations, queuedTurns, waitingInputs, pendingWaits: pendingWaits.length })}`,
  );
}

/** The state that each case prints at its end. */
async function report(session, extra) {
  await settled();
  // A session keeps its app-server. Stop it, to count the processes.
  await Promise.all(adapters.map((adapter) => adapter.closeAll()));
  const until = Date.now() + 8000;
  while (
    Date.now() < until &&
    spawns().filter((entry) => entry.event === "exit").length <
      spawns().filter((entry) => entry.event === "start").length
  ) {
    await sleep(100);
  }
  await settled();
  const all = spawns();
  const { shown, notificationCounts } = wireSummary();
  console.log("--- WIRE (JSON-RPC, one JSON object on each line) ---");
  for (const line of shown) console.log(line);
  console.log("--- notification counts ---", JSON.stringify(notificationCounts));
  console.log("--- FACTS ---");
  for (const { at: time, ...fact } of facts.facts) console.log(`  [${at(time)}s] ${short(fact, 500)}`);
  const failed = assertions.filter((assertion) => !assertion.ok);
  console.log(
    "REPORT",
    JSON.stringify(
      {
        case: which,
        result: failed.length === 0 && !extra?.failed ? "passed" : "failed",
        cli: cliVersion,
        packages: versions,
        packagesFrom: roots,
        liveTurn: hasLiveTurn ? "present" : "absent",
        wakeVia,
        model: MODEL,
        effort: EFFORT,
        mode,
        codexSettings: MODES[mode],
        ...extra,
        assertions: {
          total: assertions.length,
          failed: failed.map(({ step, expected, actual }) => ({ step, expected, actual })),
        },
        turns: turns.map(
          ({ at: time, pid, isNewProcess, thread, turnId, input, lastUserMessageMetadata }) => ({
            at: time,
            pid,
            isNewProcess,
            thread,
            turnId,
            input: input?.map((text) => short(text, 160)),
            lastUserMessageMetadata,
          }),
        ),
        ...(steerLifecycle.length > 0
          ? {
              steerLifecycle: steerLifecycle.map(({ at: time, state, reason }) => ({
                at: time,
                state,
                reason,
              })),
            }
          : {}),
        wakes: cogwork.wakes.map(({ at: time, why, inputId, receipt }) => ({
          at: time,
          why,
          inputId,
          receipt,
        })),
        ...(idleRequests.length > 0 ? { idleRequests } : {}),
        appServerStarts: all.filter((entry) => entry.event === "start").length,
        appServerExits: all
          .filter((entry) => entry.event === "exit")
          .map(({ code, signal }) => ({ code, signal })),
        ...(session
          ? {
              sessionStatus: session.snapshot().status,
              modelCalls: session.usage().total.calls,
            }
          : {}),
      },
      null,
      1,
    ),
  );
  if (failed.length > 0) process.exitCode = 1;
}

export { dumpSession, report };

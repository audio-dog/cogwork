// PROTOTYPE, not for a pull request. The thread of one case, and the layer
// of Cogwork above the session: the driver owns the adapter object AND one
// `@tanstack/ai-harness` session. This module has the facts of the session,
// the wake plugin and the wake turn, the report of background work, Stop,
// the mark Tool, and the report at the end of a case.
import { join } from "node:path";

import {
  which,
  here,
  roots,
  versions,
  toolDefinition,
  hasLiveTurn,
  defineSandbox,
  withSandbox,
  createHarnessHost,
  defineHarness,
  definePlugin,
  memoryPersistence,
  localProcessSandbox,
  cursorChildProbe,
  sdkEntry,
  sdkVersion,
  work,
  state,
  probeLog,
  wireLog,
  t0,
  log,
  short,
  probe,
  events,
  isAlive,
  unhandled,
  credential,
  facts,
  failures,
} from "./cursor-probe-setup.mjs";

// --- The adapter, the plugin, the session ---
const command = `"${process.execPath}" "${join(here, "cursor-sdk-child.mjs")}"`;
let adapter;
/** The events of the child for the layer above, as they came. */
const backgroundEvents = [];
const backgroundListeners = new Set();

function adapterOf(config = {}) {
  adapter = cursorChildProbe({
    command,
    apiKey: credential.apiKey,
    model: process.env.CURSOR_MODEL ?? "default",
    sdk: sdkEntry,
    storeDir: join(state, "sdk-store"),
    backgroundHook: true,
    ...(process.env.SDK_SANDBOX === "1" ? { sandbox: true } : {}),
    probeLog,
    wireLog,
    onFact: (fact) => facts.record(fact),
    onBackground: (event) => {
      // `session`: the state of the session when the event came.
      event = { ...event, session: sessionStatus() };
      backgroundEvents.push({ at: Date.now(), ...event });
      log(`BACKGROUND ${event.event}`, short({ ...event, shellKeys: undefined, session: sessionStatus() }));
      for (const listener of backgroundListeners) listener(event);
    },
    ...config,
  });
  return adapter;
}

/** The session plugin that gives the layer above `ctx.session.note(text, { wake: true })`. */
const wakeApi = {};
const wakePlugin = definePlugin({
  name: "cogwork/wake",
  setup(ctx) {
    wakeApi.session = ctx.session;
    return {};
  },
});

const persistence = memoryPersistence();
const host = createHarnessHost({ persistence });
const threadId = `thread-${which}`;
let session;
const sessionStatus = () => {
  if (!session) return undefined;
  const snapshot = session.snapshot();
  return {
    status: snapshot.status,
    activeOperations: snapshot.activeOperations.length,
    queuedTurns: snapshot.queuedTurns,
  };
};

/** The inputs that the layer above started as a wake: input id -> text. */
const wakeInputs = new Map();
/** Operation id -> input id, from `harness.input.applied`. */
const inputOfOperation = new Map();
/** The `CUSTOM` events of the session, as they came. */
const sessionEvents = [];
let pendingWakeText;

async function open(config, tools) {
  session = await host.open(
    defineHarness({
      name: "prototype/background-work-cursor",
      adapter: adapterOf(config),
      ...(tools ? { tools } : {}),
      plugins: () => [wakePlugin],
      middleware: [
        withSandbox(
          defineSandbox({
            id: "background-work-cursor",
            provider: localProcessSandbox({ dir: work, passEnv: ["USER"] }),
          }),
        ),
      ],
    }),
    { threadId },
  );
  const started = new Map();
  session.onEvent(({ operationId, event }) => {
    if (event.type === "TOOL_CALL_START") log("event TOOL_CALL_START", event.toolCallName);
    else if (event.type === "TOOL_CALL_RESULT") log("event TOOL_CALL_RESULT", short(event.content, 300));
    else if (event.type === "RUN_ERROR") log("event RUN_ERROR", short(event, 400));
    else if (event.type === "RUN_STARTED" || event.type === "RUN_FINISHED")
      log(`event ${event.type}`, operationId);
    if (event.type !== "CUSTOM" || !String(event.name).startsWith("harness.")) return;
    const { name, value } = event;
    sessionEvents.push({ at: Date.now(), operationId, name, value });
    if (name !== "harness.usage") log(`event ${name}`, short(value, 300));
    switch (name) {
      case "harness.input.accepted":
        // The layer above knows the text of the wake that it wrote.
        if (value.op === "followUp" && pendingWakeText !== undefined && value.message === pendingWakeText) {
          wakeInputs.set(value.inputId, pendingWakeText);
          pendingWakeText = undefined;
        }
        break;
      case "harness.input.applied":
        inputOfOperation.set(value.operationId, value.inputId);
        break;
      case "harness.operation.started":
        if (value.kind === "chat") started.set(value.operationId, false);
        break;
      case "harness.operation.finished":
        if (started.has(value.operationId)) {
          started.delete(value.operationId);
          facts.record({
            type: "turn.ended",
            turnId: value.operationId,
            outcome:
              value.status === "completed"
                ? "completed"
                : value.status === "cancelled"
                  ? "stopped"
                  : "failed",
          });
        }
        break;
      case "harness.wait.opened":
        facts.record({ type: "request.opened", requestId: value.waitId, kind: value.kind });
        break;
      case "harness.wait.settled":
        facts.record({ type: "request.closed", requestId: value.waitId });
        break;
      default:
        break;
    }
    // `turn.started` needs the input of the operation, which `applied` gives.
    for (const [id, recorded] of started) {
      if (recorded || !inputOfOperation.has(id)) continue;
      started.set(id, true);
      const wake = wakeInputs.has(inputOfOperation.get(id));
      facts.record({ type: "turn.started", turnId: id, ...(wake ? { wake: true } : {}) });
    }
  });
  return session;
}

/**
 * How the layer above starts a wake turn (`WAKE_VIA`):
 * - `note` (default): `ctx.session.note(text, { wake: true })` of the session plugin. The session
 *   makes the input id, and it marks the input and its user message as a wake.
 * - `send`: `session.send(text, { mode: "followUp", inputId })`. The layer above makes the input
 *   id (`wake-<n>`), so it knows the wake input in each event with no read of the log.
 */
const wakeVia = process.env.WAKE_VIA === "send" ? "send" : "note";
let wakeCount = 0;

/** The layer above: write the report of background work and start the wake turn (mechanism 1). */
async function wake(text) {
  if (wakeVia === "send") {
    wakeCount += 1;
    const inputId = `wake-${wakeCount}`;
    wakeInputs.set(inputId, text);
    log(`WAKE session.send(text, { mode: "followUp", inputId: "${inputId}" }):`, short(text, 300));
    const turn = session.send(text, { mode: "followUp", inputId });
    turn.then(undefined, () => {});
    const receipt = await turn.receipt;
    log("WAKE RECEIPT", short(receipt));
    return { inputId, receipt, turn };
  }
  pendingWakeText = text;
  log("WAKE note(text, { wake: true }):", short(text, 300));
  await wakeApi.session.note(text, { wake: true });
  return {};
}

/** The report of a background shell that ended, as t3code writes it (`cursorBackgroundShellDetail`). */
const reportOf = (event) =>
  `Background command completed${event.exitCode === undefined ? "" : ` (exit ${event.exitCode})`}: ${event.command}` +
  (event.outputPath ? `\n\nOutput: ${event.outputPath}` : "") +
  `\n\n(This message is a report from the system, not from the person. The shell id was ${event.id}.) Reply with one line that starts with REPORT-RECEIVED and gives the shell id and the exit code.`;

/**
 * The layer above: the report of a shell that ended by itself starts a wake
 * turn. A shell that was stopped (by a Stop, or by the agent) starts no wake.
 */
const wakesStarted = [];
function autoWake() {
  backgroundListeners.add((event) => {
    if (event.event !== "ended" || event.stopped) return;
    wakesStarted.push(event.id);
    void wake(reportOf(event));
  });
}

/** The next `background` event of the child that `test` accepts. */
function nextBackground(test, timeoutMs = 90_000) {
  const seen = backgroundEvents.find(test);
  if (seen) return Promise.resolve(seen);
  return new Promise((done, fail) => {
    const timer = setTimeout(() => {
      backgroundListeners.delete(listener);
      fail(new Error(`Timeout (${timeoutMs} ms): no background event`));
    }, timeoutMs);
    const listener = (event) => {
      if (!test(event)) return;
      clearTimeout(timer);
      backgroundListeners.delete(listener);
      done(event);
    };
    backgroundListeners.add(listener);
  });
}

const endOf = (turn) =>
  turn.then(
    (value) => ({ text: value.text }),
    (error) => ({ rejected: String(error) }),
  );

/** Send a message of the person and wait for the end of its turn. */
async function personTurn(label, prompt) {
  log(`SEND ${label}:`, short(prompt, 600));
  const turn = session.send(prompt);
  const result = await endOf(turn);
  log(`TURN ENDED ${label}`, short(result, 500));
  return { turn, result };
}

/** Wait for the first tool call of `turn` with the name `name`. It throws when the turn ends first. */
async function toolCallOf(turn, test = () => true) {
  let stop;
  const started = new Promise((done) => {
    stop = session.onEvent("TOOL_CALL_START", ({ event }) => test(event) && done(event));
  });
  try {
    await Promise.race([
      started,
      endOf(turn).then((ended) => {
        throw new Error(`The turn ended before the tool call started: ${JSON.stringify(ended)}`);
      }),
    ]);
  } finally {
    stop();
  }
}

/** The records of the session log. */
async function logRecords() {
  const entries = await persistence.stores.log.read({ logId: `:${encodeURIComponent(threadId)}` });
  return entries.map((entry) => ({ seq: entry.seq, ...entry.record }));
}

/** The transcript, short. */
async function transcript() {
  return (await session.transcript()).map((message) => ({
    id: message.id,
    role: message.role,
    ...(message.metadata ? { metadata: message.metadata } : {}),
    content: short(message.content ?? message.parts ?? "", 160),
  }));
}

/**
 * Stop, as the layer that owns the adapter and the session does it:
 * (a) the adapter gives up each steer that the Harness did not take,
 * (b) `cancelInput` for each steer that waits, and for each wake that waits (the layer above
 *     knows the input id of each wake),
 * (c) `cancel` of the turn (the adapter calls `run.cancel()`),
 * (d) the stop of each item of background work.
 */
async function stop(turn, { background = true } = {}) {
  const startedAt = Date.now();
  const abandoned = adapter.abandonSteers();
  log("STOP (a) adapter.abandonSteers()", short(abandoned));
  const waiting = session.snapshot().waitingInputs.filter((input) => input.delivery === "steer");
  const receipts = [];
  for (const input of waiting) {
    const receipt = await session.cancelInput({ inputId: input.inputId });
    receipts.push({ inputId: input.inputId, status: receipt.status, reason: receipt.reason });
  }
  log("STOP (b) session.cancelInput for each waiting steer", short(receipts));
  const wakes = [];
  for (const input of session.snapshot().waitingInputs.filter((input) => wakeInputs.has(input.inputId))) {
    const receipt = await session.cancelInput({ inputId: input.inputId });
    wakes.push({ inputId: input.inputId, status: receipt.status, reason: receipt.reason });
  }
  if (wakes.length > 0) log("STOP (b) session.cancelInput for each waiting wake", short(wakes));
  const cancel = turn ? await session.cancel({ operationId: turn.id }) : undefined;
  log("STOP (c) session.cancel", short({ status: cancel?.status, reason: cancel?.reason }));
  const stopped = background ? await adapter.stopAllBackground() : undefined;
  if (background) log("STOP (d) adapter.stopAllBackground()", short(stopped));
  return { abandoned, receipts, wakes, cancel, stopped, ms: Date.now() - startedAt };
}

// --- The tools ---

/** The mark Tool. It does not block: it records `background.marked` and returns. */
const markCalls = [];
const mark = toolDefinition({
  name: "mark",
  description:
    "Mark an item of background work that you started (a background shell). `id` is the id of the background shell (or its pid). " +
    "`mark` is `wait` when you wait for the item and want to get its result, or `needs-person` when the item waits for an action of the person. " +
    "The tool returns immediately.",
  inputSchema: {
    type: "object",
    properties: { id: { type: "string" }, mark: { type: "string", enum: ["wait", "needs-person"] } },
    required: ["id", "mark"],
    additionalProperties: false,
  },
}).server((input) => {
  const result = adapter.mark(input.id, input.mark);
  markCalls.push({ input, result });
  log("TOOL mark", short({ input, result }));
  return result;
});

/** The report at the end of each case. */
async function report(extra) {
  const snapshot = session.snapshot();
  const opens = events("child.open");
  log(
    "REPORT",
    JSON.stringify(
      {
        case: which,
        result: failures.length === 0 ? "passed" : "failed",
        failedChecks: failures,
        sdk: `@cursor/sdk ${sdkVersion}`,
        backgroundHook: adapter.adapterConfig.backgroundHook
          ? "in memory (the edits of the t3code patch)"
          : "none (the published SDK)",
        hookApplied: events("hook").map(({ chunk, applied }) => ({ chunk, applied })),
        packages: versions,
        packagesFrom: roots,
        liveTurn: hasLiveTurn
          ? "present"
          : "ABSENT (the packages have no patch): no steer, no request in a turn",
        wakeVia,
        sandboxOfTheSdk: process.env.SDK_SANDBOX === "1",
        model: process.env.CURSOR_MODEL ?? "default",
        credentialMethod: credential.method,
        ...extra,
        children: opens.map(({ pid, how, openMs, facts: childFacts, customTools, bridgeTools }) => ({
          pid: childFacts.pid,
          sandboxPid: pid,
          how,
          openMs,
          sdkVersion: childFacts.sdkVersion,
          node: childFacts.node,
          customTools,
          bridgeTools,
          isAliveNow: isAlive(childFacts.pid),
        })),
        chatStreamCalls: events("chatStream").map(({ call, prompt }) => ({
          call,
          prompt: prompt.slice(0, 90),
        })),
        sdkRuns: events("run.end").map(({ call, status, durationMs }) => ({ call, status, durationMs })),
        steers: probe()
          .filter((entry) => entry.event.startsWith("steer."))
          .map(({ at, event, call: _call, sdkRunId: _run, ...rest }) => ({
            event,
            atSeconds: ((at - t0) / 1000).toFixed(1),
            ...rest,
          })),
        facts: facts.facts.map(
          ({ at, ...fact }) => `${((at - t0) / 1000).toFixed(1)}s ${JSON.stringify(fact)}`,
        ),
        finalState: facts.state(),
        session: {
          status: snapshot.status,
          activeOperations: snapshot.activeOperations.length,
          waitingInputs: snapshot.waitingInputs.length,
        },
        modelCalls: session.usage().total.calls,
        unhandledRejections: unhandled,
      },
      null,
      1,
    ),
  );
}

export {
  adapter,
  backgroundEvents,
  backgroundListeners,
  persistence,
  host,
  threadId,
  session,
  sessionStatus,
  wakeInputs,
  inputOfOperation,
  sessionEvents,
  open,
  wake,
  reportOf,
  wakesStarted,
  autoWake,
  nextBackground,
  endOf,
  personTurn,
  toolCallOf,
  logRecords,
  transcript,
  stop,
  markCalls,
  mark,
  report,
  wakeVia,
};

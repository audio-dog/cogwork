// PROTOTYPE, not for a pull request. The layer of Cogwork above the session,
// for the cases of `real-codex.mjs`: it owns the adapter and the session of
// the thread. It has the wake message, the facts of the session, the messages
// of the person, and the Stop.

import { join } from "node:path";

import {
  here,
  defineSandbox,
  withSandbox,
  createHarnessHost,
  defineHarness,
  definePlugin,
  logIdOf,
  memoryPersistence,
  localProcessSandbox,
  codexProbe,
  realCodex,
  work,
  spawnLog,
  wireLog,
  at,
  log,
  sleep,
  short,
  MODEL,
  EFFORT,
  THREAD,
  MODES,
  mode,
  wakeVia,
  hasLiveTurn,
  facts,
  later,
} from "./codex-probe-setup.mjs";

/** The start of each turn, from `onTurn` of the adapter. */
const turns = [];
const steerLifecycle = [];
const betweenTurns = [];
const idleRequests = [];
const serverRequests = [];
const elicitations = [];
const adapters = [];
/** The Cogwork layer: it owns the adapter and the session of the thread. */
const cogwork = {
  /** After a Stop, the report of background work starts no wake turn. */
  stopped: false,
  wakes: [],
  session: undefined,
  /** The session API of the plugin `cogwork/wake`. */
  plugin: undefined,
  adapter: undefined,
  /** The answer to a server request that comes while no turn runs. */
  idleAnswer: undefined,
  /** The ids of the turns that the session started, with the wake mark. */
  runs: new Map(),
  /** Each event `harness.input.*` of the session. */
  inputEvents: [],
  /** The inputs that are a wake, by the events of the session. */
  wakeInputs: new Set(),
  /** The input id of each operation, from `harness.input.applied`. */
  appliedInputs: new Map(),
  /** The turns that Cogwork stopped. */
  stops: new Set(),
  /** A case sets this to act at a state of a steer. */
  onSteerState: undefined,
  /** Send the report of an item of background work as a wake message. */
  async wake(text, why) {
    if (cogwork.stopped) {
      log(`WAKE not sent (the thread stopped): ${why}`);
      return false;
    }
    log(`WAKE send the report as a message (${why}): ${short(text, 200)}`);
    cogwork.wakes.push({ at: at(Date.now()), why, text });
    if (wakeVia === "send") {
      // The second way: a follow-up message of the public API, with an input
      // id that Cogwork makes. It writes no assistant note.
      const inputId = `wake-${cogwork.wakes.length}`;
      cogwork.wakeInputs.add(inputId);
      const operation = endOnSettle(cogwork.session.send(text, { mode: "followUp", inputId }));
      const receipt = await operation.receipt;
      log(`WAKE the receipt of the input ${inputId}: ${JSON.stringify(receipt)}`);
      cogwork.wakes.at(-1).inputId = inputId;
      cogwork.wakes.at(-1).receipt = receipt;
      return true;
    }
    await cogwork.plugin.note(text, { wake: true });
    return true;
  },
};
/** The text of the report of one item. */
const reportOf = (fact) =>
  fact.kind === "subagent" || fact.report !== undefined
    ? `[Cogwork background work report] The Subagent ${fact.id} ended (${fact.outcome}). Its last message: ${fact.report ?? "(none)"}`
    : `[Cogwork background work report] The background command with session ID ${fact.processId ?? fact.id} ended. Exit code: ${fact.exitCode}. Command: ${fact.label}. Last output: ${
        String(fact.output ?? "")
          .trim()
          .slice(-200) || "(none)"
      }`;
const onFact = (fact) =>
  later(async () => {
    facts.record(fact);
    // The report of background work starts a wake turn (HI-63). Not for an
    // item that ends in the turn that started it, and not after a Stop.
    if (fact.type === "background.ended" && fact.afterItsTurn && fact.outcome !== "stopped") {
      await cogwork.wake(reportOf(fact), `${fact.native}, id ${fact.id}`);
    }
  });

const adapterOf = ({ threadConfig, ...config } = {}) => {
  const adapter = codexProbe({
    command: `node ${join(here, "codex-logged.mjs")} app-server`,
    env: { SPAWN_LOG: spawnLog, REAL_CODEX: realCodex },
    wireLog,
    process: "session",
    ...MODES[mode],
    ephemeral: true,
    model: MODEL,
    effort: EFFORT,
    // The two flags of HI-48 stay off. Each case sends them.
    threadConfig: {
      "features.default_mode_request_user_input": false,
      "features.send_message_to_user_async": false,
      ...threadConfig,
    },
    onTurn: (turn) => {
      turns.push({ at: at(Date.now()), ...turn });
      log("turn", short(turn, 700));
    },
    onSteer: ({ clientId, state, reason }) => {
      steerLifecycle.push({
        at: at(Date.now()),
        ms: Date.now(),
        clientId,
        state,
        ...(reason ? { reason } : {}),
      });
      log("steer", state, reason ?? "");
      cogwork.onSteerState?.(state, clientId);
    },
    onFact,
    onBetweenTurns: (entry) => {
      betweenTurns.push({ at: at(Date.now()), ...entry });
      log("BETWEEN TURNS", JSON.stringify(entry));
    },
    onIdleRequest: (message) => {
      const entry = {
        at: at(Date.now()),
        method: message.method,
        threadId: message.params?.threadId,
        turnId: message.params?.turnId ?? null,
        params: short(message.params, 600),
      };
      idleRequests.push(entry);
      log("SERVER REQUEST WITH NO TURN", JSON.stringify(entry));
      return cogwork.idleAnswer?.(message);
    },
    onServerRequest: (entry) => {
      serverRequests.push({ at: at(Date.now()), ...entry });
      log("SERVER REQUEST", JSON.stringify(entry));
    },
    onElicitation: (params) => {
      elicitations.push({ at: at(Date.now()), ...params });
      log("ELICITATION", short(params, 1200));
      if (MODES[mode].acceptElicitations === true) {
        log(
          `ELICITATION the adapter accepts it itself (Full access)${hasLiveTurn ? "" : ", with no live turn"}`,
        );
      }
    },
    ...config,
  });
  adapters.push(adapter);
  cogwork.adapter = adapter;
  return adapter;
};

const sandboxMiddleware = () =>
  withSandbox(
    defineSandbox({
      id: "background-work-codex",
      // On macOS, the CLI finds its sign-in by `USER` and `CODEX_HOME`.
      provider: localProcessSandbox({ dir: work, passEnv: ["USER", "CODEX_HOME"] }),
    }),
  );

/** The only public way to a turn that no person started: a session plugin. */
const wakePlugin = () =>
  definePlugin({
    name: "cogwork/wake",
    setup(ctx) {
      cogwork.plugin = ctx.session;
    },
  });

const persistence = memoryPersistence();
const host = createHarnessHost({ persistence });
const logRecords = async () =>
  (await persistence.stores.log.read({ logId: logIdOf({ logId: THREAD }) })).map((entry) => ({
    seq: entry.seq,
    ...entry.record,
  }));
/**
 * The input of the turn `runId`, and if it is a wake, from the events
 * `harness.input.accepted` and `harness.input.applied` of the session, with
 * no read of the log.
 */
async function wakeOfRunByEvents(runId) {
  for (let attempt = 1; attempt <= 20 && !cogwork.appliedInputs.has(runId); attempt += 1) await sleep(10);
  const inputId = cogwork.appliedInputs.get(runId);
  return { inputId, wake: inputId !== undefined && cogwork.wakeInputs.has(inputId) };
}
/** The input record of the turn `runId` in the session log. */
async function inputOfRun(runId) {
  // `harness.input.applied` binds the input to the operation (the turn).
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    const records = await logRecords();
    const applied = records.find(
      (record) => record.type === "harness.input.applied" && record.operationId === runId,
    );
    if (applied) {
      return records.find((record) => record.type === "harness.input" && record.inputId === applied.inputId);
    }
    await sleep(10);
  }
  return undefined;
}

async function open(config, tools) {
  const session = await host.open(
    defineHarness({
      name: "prototype/background-work-codex",
      adapter: adapterOf(config),
      ...(tools ? { tools } : {}),
      plugins: () => [wakePlugin()],
      middleware: [sandboxMiddleware()],
    }),
    { threadId: THREAD },
  );
  cogwork.session = session;
  // The events of each input. `harness.input.accepted` has the input (with
  // `wake: true` for a wake of `note`), and `harness.input.applied` has the
  // operation id of its turn.
  session.onEvent(({ event }) => {
    if (event.type !== "CUSTOM" || !/^harness\.input\./.test(event.name ?? "")) return;
    cogwork.inputEvents.push({ at: at(Date.now()), name: event.name, value: event.value });
    log(`event ${event.name}`, short(event.value, 260));
    if (event.name === "harness.input.accepted" && event.value?.wake === true) {
      cogwork.wakeInputs.add(event.value.inputId);
    }
    if (event.name === "harness.input.applied") {
      cogwork.appliedInputs.set(event.value.operationId, event.value.inputId);
    }
  });
  // The facts of the session: a turn starts, a turn ends.
  session.onEvent("RUN_STARTED", ({ event }) => {
    log("event RUN_STARTED", event.runId);
    later(async () => {
      // No person started a turn whose input is a wake. The events say it.
      // With the way `note`, the driver also reads the input record of the
      // log (`wake: true`), as a second source.
      const byEvents = await wakeOfRunByEvents(event.runId);
      const input = wakeVia === "send" ? undefined : await inputOfRun(event.runId);
      const byLog = input?.input?.wake === true;
      const wake = byEvents.wake || byLog;
      cogwork.runs.set(event.runId, {
        wake,
        inputId: byEvents.inputId ?? input?.inputId,
        wakeByEvents: byEvents.wake,
        ...(wakeVia === "send" ? {} : { wakeByLog: byLog }),
      });
      facts.record({ type: "turn.started", turnId: event.runId, ...(wake ? { wake: true } : {}) });
    });
  });
  session.onEvent("RUN_FINISHED", ({ event }) => {
    log("event RUN_FINISHED", event.runId);
    // A turn that Cogwork stopped also ends with `RUN_FINISHED`: the event
    // does not show the stop. The layer that stopped the turn knows it.
    later(() =>
      facts.record({
        type: "turn.ended",
        turnId: event.runId,
        outcome: cogwork.stops.has(event.runId) ? "stopped" : "completed",
      }),
    );
  });
  session.onEvent("RUN_ERROR", ({ event }) => {
    log("event RUN_ERROR", short(event, 300));
    later(() => {
      const turnId = event.runId ?? facts.state().turn;
      if (turnId === undefined) return;
      facts.record({
        type: "turn.ended",
        turnId,
        outcome: cogwork.stops.has(turnId) ? "stopped" : "failed",
      });
    });
  });
  session.onEvent("TOOL_CALL_START", ({ event }) => log("event TOOL_CALL_START", event.toolCallName));
  session.onEvent("TOOL_CALL_RESULT", ({ event }) =>
    log("event TOOL_CALL_RESULT", short(event.content, 200)),
  );
  return session;
}

/** A turn that Cogwork stopped has no `RUN_ERROR` event: record its end. */
function endOnSettle(turn) {
  void turn.then(
    () => undefined,
    (error) =>
      later(() => {
        if (facts.state().turn !== turn.id) return;
        log("turn rejected:", String(error));
        facts.record({
          type: "turn.ended",
          turnId: turn.id,
          outcome: cogwork.stops.has(turn.id) ? "stopped" : "failed",
        });
      }),
  );
  return turn;
}
/** A message of the person. */
function send(session, text, options) {
  log(`PERSON ${options?.mode ?? "send"}: ${short(text, 300)}`);
  return endOnSettle(session.send(text, options));
}
/** The person approves each request of `turn`, in a mode below Full access. */
function approveWaits(session, turn) {
  const waits = [];
  void (async () => {
    for (;;) {
      const wait = await session.waitForRun({ runId: turn.id });
      waits.push(wait.message);
      log("WAIT (the person approves):", short(wait.message, 200));
      await later(() => facts.record({ type: "request.opened", requestId: wait.waitId, kind: "approval" }));
      await session.answer({ questionId: wait.waitId, value: { approved: true } });
      await later(() => facts.record({ type: "request.closed", requestId: wait.waitId }));
    }
  })().catch(() => {});
  return waits;
}
const outcomeOf = (turn) =>
  turn.then(
    (result) => ({ resolved: result.text }),
    (error) => ({ rejected: String(error) }),
  );
const within = (promise, ms, otherwise) => Promise.race([promise, sleep(ms).then(() => otherwise)]);

/**
 * The Stop of Cogwork (HI-02, HI-30): a function of the layer that owns the
 * adapter and the session. Step (a): the adapter gives up each steer that
 * Codex did not take. Step (b): `cancelInput` for each steer that waits.
 * Step (c): `cancel` of the turn, so the adapter sends `turn/interrupt`. Then
 * the adapter stops the background work.
 */
async function stop(session, turn, { steps = "abc", gap, background = true } = {}) {
  const timing = { steps };
  const startedAt = Date.now();
  cogwork.stopped = true;
  if (turn) cogwork.stops.add(turn.id);
  // `interrupt-first`: step (a) is `turn/interrupt` and the wait for the end
  // of the Codex turn, then the give-up. Codex can take no steer after it,
  // so the Stop has no window.
  const interruptFirst = steps === "interrupt-first";
  if (interruptFirst) {
    timing.interrupt = await cogwork.adapter.interruptForStop(THREAD);
    timing.aMs = Date.now() - startedAt;
    log(
      `STOP (a) the adapter interrupted the Codex turn, then gave up the steers: ${JSON.stringify(timing.interrupt)}`,
    );
    steps = "bc";
  } else if (steps.includes("a")) {
    timing.gaveUp = cogwork.adapter.giveUpSteers(THREAD);
    timing.aMs = Date.now() - startedAt;
    log(`STOP (a) the adapter gave up ${timing.gaveUp.length} steer(s)`);
  }
  if (steps.includes("b")) {
    timing.cancelInputs = [];
    // A steer that waits, and a wake turn that waits (HI-63). A queued
    // message of the person stays (HI-02). `waitingInputs` has no wake
    // mark, and `note` returns no input id. With the way `send`, Cogwork
    // made the id of each wake. With the way `note`, the event
    // `harness.input.accepted` or the session log has the mark.
    const wakeInputs =
      wakeVia === "send"
        ? cogwork.wakeInputs
        : new Set([
            ...cogwork.wakeInputs,
            ...(await logRecords())
              .filter((record) => record.type === "harness.input" && record.input?.wake === true)
              .map((record) => record.inputId),
          ]);
    for (const input of session.snapshot().waitingInputs ?? []) {
      if (input.delivery !== "steer" && !wakeInputs.has(input.inputId)) continue;
      // Up to 5 tries: `joining` clears when the rejected `deliver` settles.
      let receipt;
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        receipt = await session.cancelInput({ inputId: input.inputId });
        if (receipt.status !== "rejected") break;
        await sleep(5);
      }
      timing.cancelInputs.push({ inputId: input.inputId, delivery: input.delivery, receipt });
      log(`STOP (b) cancelInput ${input.inputId} (${input.delivery}): ${JSON.stringify(receipt)}`);
    }
    timing.bMs = Date.now() - startedAt;
  }
  if (gap) timing.gap = await gap();
  if (turn && steps.includes("c")) {
    timing.cancel = await session.cancel({ operationId: turn.id });
    timing.cMs = Date.now() - startedAt;
    log(`STOP (c) cancel of the turn: ${JSON.stringify(timing.cancel)}`);
  }
  if (background) {
    // `turn/interrupt` does not end a command. The adapter ends each item.
    timing.background = await cogwork.adapter.stopBackground(THREAD);
    timing.dMs = Date.now() - startedAt;
    log(`STOP (d) the adapter stopped the background work: ${JSON.stringify(timing.background)}`);
  }
  return timing;
}

/** `thread/backgroundTerminals/list`, printed. */
async function listTerminals(label) {
  const list = await cogwork.adapter.backgroundTerminals(THREAD).catch((error) => `failed: ${error.message}`);
  log(
    `LIST thread/backgroundTerminals/list (${label}):`,
    JSON.stringify(list, (_key, value) => (typeof value === "bigint" ? Number(value) : value)),
  );
  return Array.isArray(list) ? list : [];
}

export {
  turns,
  steerLifecycle,
  betweenTurns,
  idleRequests,
  serverRequests,
  elicitations,
  adapters,
  cogwork,
  host,
  logRecords,
  open,
  send,
  approveWaits,
  outcomeOf,
  within,
  stop,
  listTerminals,
};

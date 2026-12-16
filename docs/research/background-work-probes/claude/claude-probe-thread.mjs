// PROTOTYPE, not for a pull request. One thread of the probe: a small form
// of the module that holds a session (HI-10), and what the cases use with it.
import { factLog } from "../shared/background-work.mjs";
import {
  which,
  versions,
  getLiveTurn,
  toolDefinition,
  defineHarness,
  definePlugin,
  withSandbox,
  defineSandbox,
  localProcessSandbox,
  claudeProbe,
  realClaude,
  cliVersion,
  sdkVersion,
  work,
  wireLog,
  log,
  sleep,
  short,
  checks,
  host,
} from "./claude-probe-setup.mjs";

/**
 * One thread: the prototype of the module that holds a session (HI-10). It
 * has the `@tanstack/ai-harness` session, the adapter with the connection to
 * the Harness process, and the recorded facts. Each caller reads the
 * activity from `thread.activity()`.
 */
async function openThread({
  permissionMode = "bypassPermissions",
  tools,
  allowedTools,
  onRequestWithNoTurn,
} = {}) {
  const threadId = `thread-${which}`;
  const facts = factLog(log);
  /** The session API of the plugin: it has `note(text, { wake: true })`. */
  let api;
  const thread = {
    threadId,
    facts,
    /** A Stop of the person: no wake turn starts after it. */
    stopped: false,
    /** The turns that the session ran: operation id -> what the adapter saw. */
    turns: new Map(),
    wakeTexts: [],
    /** The reports that wait for their wake turn. */
    queuedWakes: new Set(),
    /** The inputs and the operations that no person started. */
    wakeInputs: new Set(),
    wakeOperations: new Set(),
    spawns: [],
    levels: [],
    statuses: [],
    interrupts: [],
    framesWithNoTurn: 0,
    processEnds: [],
    selfStarted: 0,
    activity: () => facts.state().activity,
    state: () => facts.state(),
  };

  const adapter = claudeProbe({
    model: process.env.MODEL ?? "haiku",
    claudeExecutable: realClaude,
    cwd: work,
    permissionMode,
    allowBypass: true,
    ...(allowedTools ? { allowedTools } : {}),
    env: { DISABLE_AUTOUPDATER: "1" },
    wireLog,
    onFact: ({ threadId: _thread, ...fact }) => facts.record(fact),
    onSpawn: (spawned) => {
      thread.spawns.push(spawned);
      log(`SPAWN the CLI pid=${spawned.pid}${spawned.resume ? ` resume=${spawned.resume}` : ""}`);
    },
    onLevel: (tasks) => {
      thread.levels.push(tasks.map((task) => task.task_id));
      log("LEVEL background_tasks_changed", short(tasks.map((task) => `${task.task_id}:${task.task_type}`)));
    },
    onTaskNotification: ({ task_id, status, reason, summary, owned_by_subagent }) => {
      log("NOTICE task_notification", short({ task_id, status, reason, summary }));
      // The CLI starts a turn for a task that ended by itself when no turn
      // runs. The report waits from now: the fact comes BEFORE the end of
      // the item, so the thread is not idle for a moment (a Run could end).
      // No turn starts for a task of a Subagent, for a task that was
      // stopped, and for a task that a new process found with no end.
      const startsNoTurn =
        owned_by_subagent === true || status === "stopped" || reason !== undefined || thread.stopped;
      if (startsNoTurn || facts.state().turn !== undefined) return;
      thread.queuedWakes.add(task_id);
      facts.record({ type: "wake.queued", wakeId: task_id });
    },
    onStatus: (status) => {
      thread.statuses.push(status);
      log("STATUS", short({ permissionMode: status.permissionMode }));
    },
    onInterrupt: (receipt) => {
      thread.interrupts.push(receipt);
      log("INTERRUPT receipt", short(receipt));
    },
    onLifecycle: ({ uuid, state }) => {
      thread.onLifecycle?.({ uuid, state });
      log(`LIFECYCLE ${state} ${uuid.slice(0, 8)}`);
    },
    onFrameWithNoTurn: () => {
      thread.framesWithNoTurn += 1;
    },
    onProcessEnded: (ended) => {
      thread.processEnds.push(ended);
      log("PROCESS ENDED", short(ended));
    },
    onTurn: (turn) => {
      thread.turns.set(turn.runId, turn);
      log("ADAPTER TURN", short(turn));
    },
    onRequestWithNoTurn,
    // With `WAKE_VIA=send` the message has no mark of the package: the
    // module knows the operations that it started as wake turns.
    isWakeTurn: (runId) => thread.wakeOperations.has(runId),
    // The CLI started a turn by itself. The host gives it to the session
    // as a wake turn: a follow-up input with `wake: true`.
    onSelfStartedTurn: ({ notices, monitors }) => {
      thread.selfStarted += 1;
      const text =
        notices.length > 0
          ? notices
              .map((notice) => `[Background work ${notice.task_id} ${notice.status}] ${notice.summary}`)
              .join("\n")
          : `[Background work ${monitors.map((item) => item.id).join(", ")} reported]`;
      log(`SELF-STARTED TURN of the CLI: ${short(text)}`);
      if (thread.stopped) {
        log("...after a Stop: the host starts no wake turn");
        return;
      }
      thread.wake(text);
    },
  });
  thread.adapter = adapter;
  thread.connection = () => adapter.connection(threadId);

  const wakePlugin = definePlugin({
    name: "cogwork/wake",
    setup(ctx) {
      api = ctx.session;
    },
  });
  const session = await host.open(
    defineHarness({
      name: "prototype/background-work-claude",
      adapter,
      ...(tools ? { tools } : {}),
      middleware: [
        withSandbox(
          defineSandbox({
            id: "background-work-claude",
            provider: localProcessSandbox({ dir: work, passEnv: ["USER"] }),
          }),
        ),
      ],
      plugins: () => [wakePlugin],
    }),
    { threadId },
  );
  thread.session = session;

  /** A turn runs now, or a Stop came: no report waits. */
  thread.endQueuedWakes = () => {
    for (const wakeId of thread.queuedWakes) facts.record({ type: "wake.ended", wakeId });
    thread.queuedWakes.clear();
  };

  /** Start a wake turn in the session: a turn that no person started. */
  thread.wake = (text) => {
    thread.wakeTexts.push(text);
    if (process.env.WAKE_VIA === "send") {
      // The second way: a follow-up of `session.send`, with an input id
      // that Cogwork makes. Each event of the input has that id.
      const inputId = `wake-${thread.wakeTexts.length}`;
      thread.wakeInputs.add(inputId);
      void session
        .send(text, { mode: "followUp", inputId })
        .receipt.then((receipt) => log("WAKE send receipt", short(receipt)));
      return;
    }
    void api
      .note(text, { wake: true })
      .then(() => log("WAKE the note is written and the wake turn is queued"))
      .catch((error) => log("WAKE refused", String(error)));
  };

  // The facts of the session: a turn, and a request.
  session.onEvent(({ event }) => {
    if (process.env.ALL_EVENTS && !/CONTENT|ARGS|REASONING|THINKING/.test(event.type)) {
      log(`EVENT ${event.type} ${short(event, 400)}`);
    }
    if (event.type !== "CUSTOM") return;
    if (!String(event.name).startsWith("harness.")) return;
    log(`SESSION ${event.name} ${short(event.value, 200)}`);
    // What tells the layer above that no person started a turn: the input
    // has `wake: true`, and `harness.input.applied` names its operation.
    if (event.name === "harness.input.accepted" && event.value.wake === true) {
      thread.wakeInputs.add(event.value.inputId);
      log(`SESSION the input ${event.value.inputId} has wake: true`);
    }
    if (event.name === "harness.input.applied" && thread.wakeInputs.has(event.value.inputId)) {
      thread.wakeOperations.add(event.value.operationId);
    }
    if (event.name === "harness.wait.opened") {
      facts.record({
        type: "request.opened",
        requestId: event.value.waitId,
        kind: event.value.kind,
      });
    }
    if (event.name === "harness.wait.settled") {
      facts.record({ type: "request.closed", requestId: event.value.waitId });
    }
    if (event.name === "harness.operation.started") {
      const { operationId } = event.value;
      facts.record({
        type: "turn.started",
        turnId: operationId,
        ...(thread.wakeOperations.has(operationId) ? { wake: true } : {}),
      });
      thread.endQueuedWakes();
    }
    if (event.name === "harness.operation.finished") {
      facts.record({
        type: "turn.ended",
        turnId: event.value.operationId,
        outcome: event.value.status,
      });
    }
  });
  session.onEvent("TOOL_CALL_START", ({ event }) => log("event TOOL_CALL_START", event.toolCallName));
  session.onEvent("TOOL_CALL_RESULT", ({ event }) =>
    log("event TOOL_CALL_RESULT", short(event.content, 160)),
  );
  session.onEvent("RUN_ERROR", ({ event }) => log("event RUN_ERROR", event.message));

  /** A message of the person. */
  thread.send = (text, options) => {
    log(`SEND ${options?.mode ?? "prompt"}: ${short(text, 120)}`);
    const turn = session.send(text, options);
    const outcome = turn.then(
      (result) => ({ text: result.text }),
      (error) => ({ rejected: String(error) }),
    );
    void outcome.then((ended) => log("TURN ENDED", short(ended)));
    return { turn, outcome };
  };

  /**
   * Stop all work of the thread (HI-02): the steers that wait, the turn,
   * and each item of background work.
   */
  thread.stop = async () => {
    thread.stopped = true;
    thread.endQueuedWakes();
    const connection = thread.connection();
    const stoppedAt = Date.now();
    // (a) The adapter gives up each steer that the CLI did not take.
    const given = (await connection?.giveUpSteers()) ?? [];
    log("STOP (a) the steers that the adapter gave up:", short(given));
    // (b) The session cancels each input that waits.
    const waiting = session.snapshot().waitingInputs ?? [];
    const cancelled = [];
    for (const input of waiting) {
      const receipt = await session.cancelInput({ inputId: input.inputId });
      cancelled.push({
        inputId: input.inputId,
        status: receipt.status,
        ...(receipt.reason ? { reason: receipt.reason } : {}),
      });
    }
    log("STOP (b) cancelInput:", short(cancelled));
    // (c) The session stops the turn: the adapter sends `interrupt`.
    const active = session.snapshot().activeOperations;
    const receipts = [];
    for (const operation of active) {
      const receipt = await session.cancel({ operationId: operation.id });
      receipts.push({ operationId: operation.id, status: receipt.status });
    }
    log("STOP (c) cancel:", short(receipts));
    // (d) The adapter stops each item of background work.
    // `STOP_ITEMS=0`: only the interrupt, to see what it stops by itself.
    const items =
      process.env.STOP_ITEMS === "0" ? [] : ((await connection?.stopAllItems()) ?? []);
    log("STOP (d) stopTask:", short(items));
    return { given, cancelled, receipts, items, ms: Date.now() - stoppedAt };
  };

  return thread;
}

/** Approve each request of the turn, as a person who says yes. */
function approveAll(thread, turn) {
  void (async () => {
    for (;;) {
      const wait = await thread.session.waitForRun({ runId: turn.id });
      log("APPROVE", wait.message);
      await thread.session.answer({
        questionId: wait.waitId,
        value: { approved: true },
      });
    }
  })().catch(() => {});
}

const transcriptOf = async (session) =>
  (await session.transcript()).map((message) => ({
    role: message.role,
    ...(message.metadata ? { metadata: message.metadata } : {}),
    content: short(
      typeof message.content === "string" ? message.content : JSON.stringify(message.content),
      110,
    ),
  }));

function report(thread, extra) {
  const state = thread.state();
  log(
    "REPORT",
    JSON.stringify(
      {
        case: which,
        versions: { cli: cliVersion, sdk: sdkVersion, ...versions },
        packages: process.env.PACKAGES_FROM
          ? "the published packages, with no patch"
          : "the patched packages that Cogwork installs",
        liveTurn: getLiveTurn === undefined ? "absent" : "present",
        ...extra,
        activity: state.activity,
        background: state.background,
        lost: state.lost,
        selfStartedTurns: thread.selfStarted,
        wakeTexts: thread.wakeTexts,
        framesWithNoTurn: thread.framesWithNoTurn,
        cliStarts: thread.spawns.length,
        session: {
          status: thread.session.snapshot().status,
          queuedTurns: thread.session.snapshot().queuedTurns,
          waitingInputs: (thread.session.snapshot().waitingInputs ?? []).length,
          pendingWaits: thread.session.snapshot().pendingWaits.length,
          modelCalls: thread.session.usage().total.calls,
        },
        checks: `${checks.filter((item) => item.pass).length} of ${checks.length} passed`,
        failed: checks.filter((item) => !item.pass).map((item) => item.name),
      },
      null,
      1,
    ),
  );
}

const BASH_BACKGROUND = (seconds, word = "BGDONE") =>
  `Run the shell command \`sleep ${seconds}; echo ${word}\` with the Bash tool, with run_in_background set to true. Then reply with exactly one word: STARTED. Do not wait for the command. When you later learn that the command ended, reply with exactly: ENDED.`;

/** The mark Tool (HI-62): it does not block. */
function markTool(getThread) {
  const calls = [];
  const tool = toolDefinition({
    name: "mark",
    description:
      "Mark one item of your background work (a background command, a Monitor). `wait`: you wait for it, so the thread shows that work continues. `needs-person`: it needs the person. `none`: remove the mark. `id` is the id that the tool result gave you when the work started. The call returns at once: end your turn after it.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "The id of the background work." },
        mark: { type: "string", enum: ["wait", "needs-person", "none"] },
      },
      required: ["id", "mark"],
      additionalProperties: false,
    },
  }).server(({ id, mark }) => {
    const thread = getThread();
    const known = thread.connection()?.items.has(id) ?? false;
    calls.push({ id, mark, known });
    log(`TOOL mark ${JSON.stringify({ id, mark })} -> known=${known}`);
    if (!known) {
      return {
        ok: false,
        error: `No background work has the id ${id}.`,
        ids: [...(thread.connection()?.items.keys() ?? [])],
      };
    }
    thread.facts.record({ type: "background.marked", id, mark });
    return { ok: true };
  });
  return { tool, calls };
}


export { openThread, approveAll, transcriptOf, report, BASH_BACKGROUND, markTool };

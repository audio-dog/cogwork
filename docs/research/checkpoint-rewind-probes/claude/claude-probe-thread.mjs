// PROTOTYPE, not for a pull request. One thread of the probe: the
// `@tanstack/ai-harness` session, the adapter with the connection to the
// Harness process, and what the stream of each turn showed.
import { TURN_CURSOR_EVENT } from "./claude-probe-adapter.mjs";
import {
  which,
  defineHarness,
  withSandbox,
  defineSandbox,
  localProcessSandbox,
  claudeProbe,
  realClaude,
  model,
  wireLog,
  log,
  short,
  id8,
  host,
} from "./claude-probe-setup.mjs";

/**
 * Open one thread in the folder `cwd`. Each turn goes through
 * `session.send` of the one `@tanstack/ai-harness` session.
 */
async function openThread({ cwd, tools, env, name = which } = {}) {
  const threadId = `thread-${name}`;
  const thread = {
    threadId,
    /** One entry for each turn: what the stream of the session showed. */
    turns: [],
    /** What the adapter recorded for each turn (`onTurnEnded`). */
    records: [],
    spawns: [],
    processEnds: [],
    releasedFrames: 0,
  };
  let current;

  const adapter = claudeProbe({
    model,
    claudeExecutable: realClaude,
    cwd,
    permissionMode: "bypassPermissions",
    env: { DISABLE_AUTOUPDATER: "1", ...env },
    wireLog,
    onSpawn: ({ pid, launch, args, fileCheckpointing }) => {
      thread.spawns.push({ pid, launch, args, fileCheckpointing });
      const flags = args.filter((arg) =>
        /^--(resume|resume-session-at|resume-drops-turn|fork-session|session-id)(=|$)/.test(arg),
      );
      log(`SPAWN the CLI pid=${pid} cwd=${launch.cwd} ${flags.join(" ")}`);
    },
    onProcessEnded: (ended) => {
      thread.processEnds.push(ended);
      log("PROCESS ENDED", short(ended));
    },
    onReleasedFrame: () => {
      thread.releasedFrames += 1;
    },
    onTurn: (turn) => {
      log(
        `ADAPTER TURN pid=${turn.pid} prompt uuid=${id8(turn.promptUuid)} the session gave the roles [${turn.messageRoles}]`,
      );
    },
    onTurnEnded: (record) => {
      thread.records.push(record);
    },
  });
  thread.adapter = adapter;
  thread.connection = () => adapter.connection(threadId);

  const session = await host.open(
    defineHarness({
      name: "prototype/checkpoint-rewind-claude",
      adapter,
      ...(tools ? { tools } : {}),
      middleware: [
        withSandbox(
          defineSandbox({
            id: "checkpoint-rewind-claude",
            provider: localProcessSandbox({ dir: cwd, passEnv: ["USER"] }),
          }),
        ),
      ],
    }),
    { threadId },
  );
  thread.session = session;

  session.onEvent(({ event }) => {
    if (process.env.ALL_EVENTS && !/CONTENT|ARGS|REASONING|THINKING/.test(event.type)) {
      log(`EVENT ${event.type} ${short(event, 300)}`);
    }
    if (event.type === "CUSTOM" && event.name === TURN_CURSOR_EVENT) {
      if (current) current.cursor = event.value;
      log(
        `event CUSTOM ${TURN_CURSOR_EVENT} session=${id8(event.value.sessionId)} prompt=${id8(event.value.promptUuid)} lastAssistant=${id8(event.value.lastAssistantUuid)} lastEntry=${id8(event.value.lastEntryUuid)}`,
      );
    }
    if (event.type === "CUSTOM" && event.name === "claude-code.session-id") {
      log(`event CUSTOM claude-code.session-id ${event.value.sessionId}`);
      current?.sessionIds.push(event.value.sessionId);
    }
    if (event.type === "TOOL_CALL_START") {
      current?.toolCalls.push({ id: event.toolCallId, name: event.toolCallName });
      log(`event TOOL_CALL_START ${event.toolCallName}`);
    }
    if (event.type === "TOOL_CALL_END") {
      const call = current?.toolCalls.find((item) => item.id === event.toolCallId);
      if (call) call.input = event.input;
      log(`event TOOL_CALL_END ${call?.name ?? event.toolCallName} ${short(event.input, 200)}`);
    }
    if (event.type === "TOOL_CALL_RESULT") {
      const call = current?.toolCalls.find((item) => item.id === event.toolCallId);
      if (call) call.result = short(event.content, 200);
      log(`event TOOL_CALL_RESULT ${call?.name ?? event.toolCallId} ${short(event.content, 160)}`);
    }
    if (event.type === "RUN_ERROR") {
      if (current) current.error = event.message;
      log("event RUN_ERROR", short(event.message, 400));
    }
  });

  /** A message of the person. Returns what the turn showed. */
  thread.send = async (text) => {
    log(`SEND ${short(text, 260)}`);
    current = { prompt: text, toolCalls: [], sessionIds: [] };
    thread.turns.push(current);
    const turn = current;
    const ended = await session.send(text).then(
      (result) => ({ text: result.text }),
      (error) => ({ rejected: String(error) }),
    );
    Object.assign(turn, ended);
    turn.record = thread.records.at(-1);
    log("TURN ENDED", short(ended, 400));
    return turn;
  };

  thread.transcript = async () =>
    (await session.transcript()).map((message) => ({
      id: message.id,
      role: message.role,
      content: short(
        typeof message.content === "string" ? message.content : JSON.stringify(message.content),
        90,
      ),
    }));

  thread.close = async () => {
    await adapter.dispose();
  };

  return thread;
}

export { openThread };

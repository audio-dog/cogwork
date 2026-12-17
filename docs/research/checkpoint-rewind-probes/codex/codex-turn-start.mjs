// PROTOTYPE, not for a pull request. The start of one turn: the process, the
// tool bridge, the Codex thread, and `turn/start`. A part of the probe
// adapter `codex-probe-adapter.mjs`. It is the module of the probe of
// "background work" (#1718), cut down, with the working folder of the thread
// as a value that can change (`adapter.folders`).

import { relative } from "node:path";

import { isRecord, openConnection } from "./codex-connection.mjs";

/** The text of a message content: a string, or the text parts. */
export function textOf(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .flatMap((part) =>
      isRecord(part) && part.type === "text" ? [String(part.content ?? part.text ?? "")] : [],
    )
    .join("\n");
}

/** One text input of `turn/start` and `turn/steer`. */
export const textInput = (text) => ({ type: "text", text, text_elements: [] });

/** The functions that start the turn `thisTurn`: `start`, `openProcess`, `runtimeOf`. */
export function turnStart(thisTurn) {
  const { adapter, deps, config, model, runId, threadId, wire, sandbox } = thisTurn;
  const { options, prompts, took, instructions, events } = thisTurn;
  const { takeSteers, onNotification, onServerRequest, onClose } = thisTurn;
  const { createBridgeEventChannel, nodeHttpBridgeProvisioner } = deps;

  /** The working folder of the thread now. */
  const folderOf = () => adapter.folders.get(threadId) ?? config.cwd;

  /** A new app-server process in the working folder of the thread, after `initialize`. */
  const openProcess = async () => {
    const connection = await openConnection(sandbox, {
      command: config.command ?? "codex app-server",
      // The sandbox takes a path below its root folder (`config.sandboxRoot`).
      cwd: config.sandboxRoot ? relative(config.sandboxRoot, folderOf()) || "." : folderOf(),
      env: config.env,
      wire,
    });
    adapter.connections.set(threadId, connection);
    connection.observe = (message) => config.onWire?.(message, connection.pid);
    connection.onIdleRequest = (message) => config.onIdleRequest?.(message);
    connection.onNotification = onNotification;
    connection.onServerRequest = onServerRequest;
    connection.onClose = onClose;
    thisTurn.connection = connection;
    const initialized = await connection.call("initialize", {
      clientInfo: {
        name: "cogwork_checkpoint_rewind_probe",
        title: "Cogwork checkpoint and rewind probe",
        version: "0.0.0",
      },
      capabilities: { experimentalApi: config.experimentalApi !== false },
    });
    await connection.notify("initialized");
    config.onProcess?.({ pid: connection.pid, cwd: folderOf(), userAgent: initialized?.userAgent });
    return connection;
  };

  /** The values of `thread/start` and `thread/resume`. */
  const runtimeOf = () => ({
    cwd: folderOf(),
    approvalPolicy: config.approvalPolicy ?? "untrusted",
    sandbox: config.sandbox ?? "workspace-write",
    ...(config.approvalsReviewer ? { approvalsReviewer: config.approvalsReviewer } : {}),
    ...(config.model ? { model: config.model } : {}),
    ...(instructions ? { developerInstructions: instructions } : {}),
    config: {
      ...config.threadConfig,
      ...(thisTurn.bridge
        ? {
            [`mcp_servers.${thisTurn.bridge.name}`]: {
              url: thisTurn.bridge.url,
              http_headers: { Authorization: `Bearer ${thisTurn.bridge.token}` },
              ...(config.toolTimeoutSec ? { tool_timeout_sec: config.toolTimeoutSec } : {}),
            },
          }
        : {}),
    },
  });

  // --- The start: the process, the thread, the turn ---
  const start = async () => {
    const startedAt = Date.now();
    const tools = options.toolChoice === "none" ? [] : (options.tools ?? []);
    // Not after an await: the consumer of the stream reads `channel`.
    if (tools.length > 0) {
      thisTurn.channel = createBridgeEventChannel({ model, threadId, runId });
    }
    if (tools.length > 0) {
      // One bridge for the life of the adapter thread: the `mcp_servers`
      // entry of the Codex thread keeps its URL, also in a new process.
      // Each tool of the bridge calls the tool of the turn that runs.
      adapter.liveTools.set(threadId, {
        tools: new Map(tools.map((tool) => [tool.name, tool])),
        context: options.context,
        emitCustomEvent: thisTurn.channel.emitCustomEvent,
        emitActivity: thisTurn.channel.emitActivity,
      });
      if (!adapter.bridges.has(threadId)) {
        adapter.bridges.set(
          threadId,
          await nodeHttpBridgeProvisioner.provision(
            tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              inputSchema: tool.inputSchema,
              execute: (args, context) => {
                const live = adapter.liveTools.get(threadId);
                const current = live.tools.get(tool.name);
                if (!current?.execute) throw new Error(`The turn has no tool ${tool.name}.`);
                return current.execute(args, {
                  ...context,
                  context: live.context,
                  emitCustomEvent: live.emitCustomEvent,
                  emitActivity: live.emitActivity,
                });
              },
            })),
            { provider: sandbox.provider, threadId },
          ),
        );
      }
      thisTurn.bridge = adapter.bridges.get(threadId);
    }
    thisTurn.connection = adapter.connections.get(threadId);
    if (thisTurn.connection?.isClosed) thisTurn.connection = undefined;
    const isNewProcess = thisTurn.connection === undefined;
    if (isNewProcess) await openProcess();
    else {
      thisTurn.connection.onNotification = onNotification;
      thisTurn.connection.onServerRequest = onServerRequest;
      thisTurn.connection.onClose = onClose;
    }
    if (thisTurn.aborted) return thisTurn.connection.end();
    const known = options.modelOptions?.sessionId ?? adapter.threads.get(threadId);
    let how = "loaded";
    let thread;
    if (known === undefined) {
      how = "start";
      const started = await thisTurn.connection.call("thread/start", {
        ...runtimeOf(),
        ephemeral: config.ephemeral === true,
        ...(config.historyMode ? { historyMode: config.historyMode } : {}),
      });
      thread = started;
    } else if (!thisTurn.connection.loaded.has(known)) {
      how = "resume";
      thread = await thisTurn.connection.call("thread/resume", {
        threadId: known,
        excludeTurns: true,
        ...runtimeOf(),
      });
    }
    thisTurn.codexThreadId = thread?.thread.id ?? known;
    thisTurn.connection.loaded.add(thisTurn.codexThreadId);
    adapter.threads.set(threadId, thisTurn.codexThreadId);
    // The translator makes `RUN_STARTED` and the session id event.
    events.push({ type: "thread.started", thread_id: thisTurn.codexThreadId });
    const threadReadyMs = Date.now() - startedAt;
    const turn = await thisTurn.connection.call("turn/start", {
      threadId: thisTurn.codexThreadId,
      input: prompts.map(textInput),
      ...(config.effort ? { effort: config.effort } : {}),
      ...(options.outputSchema ? { outputSchema: options.outputSchema } : {}),
    });
    thisTurn.turnId ??= turn.turn.id;
    // With no count, the messages before this turn are in the thread.
    if (adapter.taken.get(threadId) === undefined) {
      const users = options.messages.filter((message) => message.role === "user").length;
      adapter.taken.set(threadId, users - prompts.length);
    }
    took(prompts.length);
    takeSteers();
    config.onTurn?.({
      pid: thisTurn.connection.pid,
      isNewProcess,
      thread: how,
      codexThreadId: thisTurn.codexThreadId,
      turnId: thisTurn.turnId,
      ...(thread
        ? {
            threadCwd: thread.cwd,
            historyMode: thread.thread.historyMode,
            ephemeral: thread.thread.ephemeral,
            path: thread.thread.path,
          }
        : {}),
      threadReadyMs,
      turnStartedMs: Date.now() - startedAt,
      input: prompts,
    });
  };
  return { start, openProcess, runtimeOf, folderOf };
}

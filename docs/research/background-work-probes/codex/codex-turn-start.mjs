// PROTOTYPE, not for a pull request. The start of one turn: the process, the
// tool bridge, the Codex thread, and `turn/start`. A part of the probe
// adapter `codex-probe-adapter.mjs`.

import { trackBackground } from "./codex-background-observer.mjs";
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

/** The function that starts the turn `thisTurn`. */
export function turnStart(thisTurn) {
  const { adapter, deps, config, model, runId, threadId, perTurn, wire, sandbox, signal } = thisTurn;
  const { options, prompts, took, instructions, events } = thisTurn;
  const { takeSteers, onNotification, onServerRequest, onClose } = thisTurn;
  const { createBridgeEventChannel, nodeHttpBridgeProvisioner } = deps;

  // --- The start: the process, the thread, the turn ---
  const start = async () => {
    const startedAt = Date.now();
    const tools = options.toolChoice === "none" ? [] : (options.tools ?? []);
    // Not after an await: the consumer of the stream reads `channel`.
    if (tools.length > 0) {
      thisTurn.channel = createBridgeEventChannel({ model, threadId, runId });
    }
    if (tools.length > 0 && perTurn) {
      thisTurn.bridge = await nodeHttpBridgeProvisioner.provision(tools, {
        provider: sandbox.provider,
        threadId,
        context: options.context,
        emitCustomEvent: thisTurn.channel.emitCustomEvent,
        emitActivity: thisTurn.channel.emitActivity,
        ...(signal ? { signal } : {}),
      });
    }
    thisTurn.connection = perTurn ? undefined : adapter.connections.get(threadId);
    if (thisTurn.connection?.isClosed) thisTurn.connection = undefined;
    const isNewProcess = thisTurn.connection === undefined;
    if (isNewProcess) {
      thisTurn.connection = await openConnection(sandbox, {
        command: config.command ?? "codex app-server",
        cwd: config.cwd,
        env: config.env,
        wire,
      });
      if (!perTurn) {
        adapter.connections.set(threadId, thisTurn.connection);
        trackBackground(thisTurn.connection, config);
        thisTurn.connection.onIdleRequest = (message) => config.onIdleRequest?.(message);
      }
    }
    if (!perTurn && tools.length > 0) {
      // One bridge for the life of the process: the `mcp_servers` entry
      // of the thread keeps its URL. Each tool of the bridge calls the
      // tool of the turn that runs, with the context of that turn.
      thisTurn.connection.liveTools = {
        tools: new Map(tools.map((tool) => [tool.name, tool])),
        context: options.context,
        emitCustomEvent: thisTurn.channel.emitCustomEvent,
        emitActivity: thisTurn.channel.emitActivity,
      };
      thisTurn.connection.bridge ??= await nodeHttpBridgeProvisioner.provision(
        tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          execute: (args, context) => {
            const live = thisTurn.connection.liveTools;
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
      );
      thisTurn.bridge = thisTurn.connection.bridge;
    }
    thisTurn.connection.onNotification = onNotification;
    thisTurn.connection.onServerRequest = onServerRequest;
    thisTurn.connection.onClose = onClose;
    if (thisTurn.aborted) return thisTurn.connection.end();
    if (isNewProcess) {
      await thisTurn.connection.call("initialize", {
        clientInfo: {
          name: "cogwork_live_turn_probe",
          title: "Cogwork live-turn probe",
          version: "0.0.0",
        },
        capabilities: { experimentalApi: config.experimentalApi !== false },
      });
      await thisTurn.connection.notify("initialized");
    }
    const known = options.modelOptions?.sessionId ?? adapter.threads.get(threadId);
    const runtime = {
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
                ...(config.toolApprovalMode ? { default_tools_approval_mode: config.toolApprovalMode } : {}),
                // The time limit of Codex for one call of a tool of this
                // server. The default of Codex is 300 seconds.
                ...(config.toolTimeoutSec ? { tool_timeout_sec: config.toolTimeoutSec } : {}),
              },
            }
          : {}),
        // More MCP servers of the host, by name.
        ...Object.fromEntries(
          Object.entries(config.mcpServers ?? {}).map(([name, server]) => [`mcp_servers.${name}`, server]),
        ),
      },
    };
    let how = "loaded";
    let threadModel;
    if (known === undefined) {
      how = "start";
      const started = await thisTurn.connection.call("thread/start", {
        ...runtime,
        ephemeral: config.ephemeral === true,
      });
      thisTurn.codexThreadId = started.thread.id;
      threadModel = started.model;
    } else if (!thisTurn.connection.loaded.has(known)) {
      how = "resume";
      const resumed = await thisTurn.connection.call("thread/resume", {
        threadId: known,
        excludeTurns: true,
        ...runtime,
      });
      thisTurn.codexThreadId = resumed.thread.id;
      threadModel = resumed.model;
    } else thisTurn.codexThreadId = known;
    thisTurn.connection.loaded.add(thisTurn.codexThreadId);
    if (thisTurn.connection.state) thisTurn.connection.state.codexThreadId = thisTurn.codexThreadId;
    adapter.threads.set(threadId, thisTurn.codexThreadId);
    // The translator makes `RUN_STARTED` and the session id event.
    events.push({ type: "thread.started", thread_id: thisTurn.codexThreadId });
    const threadReadyMs = Date.now() - startedAt;
    const turn = await thisTurn.connection.call("turn/start", {
      threadId: thisTurn.codexThreadId,
      input: prompts.map(textInput),
      ...(config.effort ? { effort: config.effort } : {}),
      ...(options.outputSchema ? { outputSchema: options.outputSchema } : {}),
      ...(config.collaborationMode
        ? {
            collaborationMode: {
              mode: config.collaborationMode,
              settings: {
                model: threadModel ?? config.model ?? model,
                reasoning_effort: config.effort ?? null,
                developer_instructions: null,
              },
            },
          }
        : {}),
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
      threadReadyMs,
      turnStartedMs: Date.now() - startedAt,
      input: prompts,
      // What the adapter gets of the wake mark of the session.
      lastUserMessageMetadata: options.messages.findLast((message) => message.role === "user")?.metadata,
    });
  };
  return { start };
}

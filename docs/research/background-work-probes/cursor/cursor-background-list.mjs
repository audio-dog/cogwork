// PROTOTYPE, not for a pull request. The list of background work of the
// probe adapter: the items that the child program reports, the facts of
// `shared/background-work.mjs`, and the calls for the layer that owns the
// adapter and the session (Cogwork).
//
// - `config.onFact(fact)`: the facts (`background.started`,
//   `background.marked`, `background.ended`, `process.ended`).
// - `config.onBackground(event)`: the event of the child as it came, for the
//   layer above (it writes the report and starts the wake turn).
// - `mark(id, mark)`         the mark Tool calls it
// - `listBackground()`       the list of the child, with the OS state
// - `stopBackground(id)`     stop ONE shell
// - `stopAllBackground()`    stop each shell
import { appendFileSync } from "node:fs";

const now = () => Date.now();

/** The part of the adapter object that has the list. It uses `connection` and `turn` of the adapter. */
export const withBackgroundList = (Base) =>
  class extends Base {
    /** The items of background work that the child reported and that did not end: id -> item. */
    background = new Map();

    note(entry) {
      const { probeLog } = this.adapterConfig;
      if (probeLog) appendFileSync(probeLog, `${JSON.stringify({ at: now(), ...entry })}\n`);
    }
    fact(fact) {
      this.note({ event: "fact", fact });
      this.adapterConfig.onFact?.(fact);
    }

    // --- Background work: the connection gives it, in a turn and between turns ---

    /** A `background` notice of the child. */
    onBackground(event) {
      this.note({
        event: `background.${event.event}`,
        hasTurn: this.turn !== undefined,
        ...event,
        shellKeys: undefined,
      });
      if (event.event === "started") {
        this.background.set(event.id, {
          id: event.id,
          kind: "command",
          pid: event.pid,
          command: event.command,
          startedInRun: event.startedInRun,
        });
        this.fact({ type: "background.started", id: event.id, kind: "command", label: event.command });
      } else if (event.event === "ended") {
        if (!this.background.delete(event.id)) return;
        const outcome = event.stopped ? "stopped" : event.exitCode === 0 ? "completed" : "failed";
        this.fact({ type: "background.ended", id: event.id, outcome });
      }
      this.adapterConfig.onBackground?.({ ...event, hadTurn: this.turn !== undefined });
    }

    /** A `task` tool call of the SDK: a Subagent. The SDK gives it only in the events of a run. */
    onSubagent(update, call) {
      const { toolCall } = update;
      const id = toolCall.args?.agentId ?? update.callId;
      if (update.type === "tool-call-started") {
        this.background.set(id, {
          id,
          kind: "subagent",
          // The `chatStream` call (the run) that has the tool call.
          call,
          callId: update.callId,
          label: toolCall.args?.description,
        });
        this.fact({ type: "background.started", id, kind: "subagent", label: toolCall.args?.description });
        return;
      }
      const value = toolCall.result?.status === "success" ? toolCall.result.value : undefined;
      this.note({
        event: "subagent.tool-call-completed",
        id,
        status: toolCall.result?.status,
        isBackground: value?.isBackground,
        backgroundReason: value?.backgroundReason,
        durationMs: value?.durationMs,
        resultSuffix: value?.resultSuffix,
        transcriptPath: value?.transcriptPath,
      });
      // A Subagent that the SDK moved to the background: the tool call ended, the Subagent did not.
      if (value?.isBackground === true) {
        const item = this.background.get(id);
        if (item) item.movedToBackground = true;
        return;
      }
      if (!this.background.delete(id)) return;
      this.fact({
        type: "background.ended",
        id,
        outcome: toolCall.result?.status === "success" ? "completed" : "failed",
      });
    }

    /** The child ended: the stdout of the process closed. */
    onProcessEnd(reason) {
      this.note({ event: "process.ended", reason, openItems: [...this.background.keys()] });
      this.fact({ type: "process.ended", reason });
      // The list of `threadState` moves each item to `lost`. The adapter has no item now.
      this.background.clear();
    }

    /**
     * The mark Tool. `id` is what the agent gives: the id of the shell, or its
     * pid (the agent knows the two).
     */
    mark(id, mark) {
      const key = String(id).trim();
      const item =
        this.background.get(key) ??
        [...this.background.values()].find((entry) => entry.pid !== undefined && String(entry.pid) === key);
      this.note({
        event: "mark",
        given: key,
        mark,
        matched: item?.id,
        known: [...this.background.values()].map(({ id, pid }) => ({ id, pid })),
      });
      if (!item) return { matched: false };
      item.mark = mark;
      this.fact({ type: "background.marked", id: item.id, mark });
      return { matched: true, id: item.id, by: item.id === key ? "id" : "pid" };
    }

    /** The shells that the child keeps, with the state of each OS process. */
    async listBackground() {
      if (!this.connection || this.connection.isClosed) return { activeRun: null, shells: [], closed: true };
      return this.connection.call("shells");
    }

    /** Stop ONE shell. Its `background` notice (`stopped: true`) comes on the connection. */
    async stopBackground(id) {
      if (!this.connection || this.connection.isClosed) return { found: false, closed: true };
      const result = await this.connection.call("stopShell", { id });
      this.note({ event: "stopBackground", id, ...result });
      return result;
    }

    /** Stop each shell of the thread. */
    async stopAllBackground() {
      if (!this.connection || this.connection.isClosed) return { stopped: [], closed: true };
      const result = await this.connection.call("stopAllShells");
      this.note({ event: "stopAllBackground", ...result });
      return result;
    }
  };

// PROTOTYPE, not for a pull request. The delivery of a steer to the run of
// the SDK, and the part of Stop that the adapter does.
//
// - `liveTurn.onSteer(deliver)`: the request `steer` (`run.steer()`).
//   `deliver` resolves on `complete_delivered`.
// - `abandonSteers()`: Stop, step (a): give up each steer that the SDK did
//   not take (`deliver` rejects).
// - `config.steerDelayMs`: A DELAY OF THE PROBE. The adapter waits this long
//   before it gives a steer to the SDK, so a steer stays in delivery. The
//   real delivery on Cursor is the time that `run.steer()` needs.
import { isRecord, sleep } from "./cursor-child-connection.mjs";
import { textOf } from "./cursor-message-text.mjs";

const now = () => Date.now();

/** The part of the adapter object that delivers a steer. It uses `note` and `adapterConfig` of the adapter. */
export const withSteerDelivery = (Base) =>
  class extends Base {
    /** The steers that `deliver` holds: the Harness did not take them. */
    deliveries = new Set();
    /** True from `abandonSteers()` to the start of the next turn. */
    stopping = false;

    /**
     * Stop, step (a). Give up each steer that the Harness did not take:
     * `deliver` rejects, so the session takes the steer out of `joining`. Until
     * the next turn, each later `deliver` rejects immediately.
     */
    abandonSteers() {
      this.stopping = true;
      const abandoned = [];
      for (const delivery of [...this.deliveries]) {
        delivery.abandoned = true;
        abandoned.push({ text: delivery.text.slice(0, 60), sentToSdk: delivery.sentToSdk });
        delivery.reject(new Error("Stop: the adapter gave up the steer."));
      }
      this.note({ event: "steer.abandoned", abandoned });
      return abandoned;
    }

    /**
     * `deliver` of `liveTurn.onSteer`, for the run `started` of the turn `call`:
     * give one steer to the SDK on `connection`.
     */
    deliverSteer(steer, { call, started, connection }) {
      const adapter = this;
      const config = this.adapterConfig;
      const note = (entry) => this.note(entry);
      return new Promise((resolve, reject) => {
        const steerText = textOf(steer.content);
        if (steerText === undefined) {
          note({ event: "steer.refused", call, reason: "not text only" });
          reject(new Error("The Cursor SDK takes a text steer only."));
          return;
        }
        if (adapter.stopping) {
          note({ event: "steer.refused", call, reason: "a Stop is in progress" });
          reject(new Error("Stop: the adapter takes no steer."));
          return;
        }
        const delivery = { text: steerText, reject, abandoned: false, sentToSdk: false };
        adapter.deliveries.add(delivery);
        (async () => {
          if (config.steerDelayMs) {
            // A DELAY OF THE PROBE: it holds the steer in delivery.
            note({ event: "steer.held", call, ms: config.steerDelayMs });
            config.onSteerHeld?.();
            await sleep(config.steerDelayMs);
            if (delivery.abandoned) {
              note({
                event: "steer.not-sent",
                call,
                reason: "abandoned during the delay of the probe",
              });
              return;
            }
          }
          const sentAt = now();
          delivery.sentToSdk = true;
          note({ event: "steer.sent", call, sdkRunId: started.runId });
          config.onSteerSent?.();
          const { outcome } = await connection.call("steer", { text: steerText });
          note({
            event: "steer.outcome",
            call,
            sdkRunId: started.runId,
            outcome,
            ms: now() - sentAt,
            afterAbandon: delivery.abandoned,
          });
          if (outcome === "complete_delivered") return;
          // The service made a follow-up run of the text. Do not send it again.
          if (isRecord(outcome) && outcome.outcome === "queued") return;
          throw new Error(`The Cursor run did not take the steer: ${String(outcome)}`);
        })()
          .then(resolve, reject)
          .finally(() => adapter.deliveries.delete(delivery));
      });
    }
  };

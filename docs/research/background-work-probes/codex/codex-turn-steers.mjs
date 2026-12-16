// PROTOTYPE, not for a pull request. The steers of one turn, and what a Stop
// does to them. A part of the probe adapter `codex-probe-adapter.mjs`.

import { randomUUID } from "node:crypto";

import { INTERRUPT_GRACE_MS, sleep } from "./codex-connection.mjs";
import { textInput, textOf } from "./codex-turn-start.mjs";

/**
 * The steer functions of the turn `thisTurn`: `settle`, `failDeliveries`,
 * `noMoreSteers`, `takeSteers`, and `activeTurn` (what the layer above can
 * do to the turn at a Stop).
 */
export function turnSteers(thisTurn) {
  const { config, deliveries, givenUp, liveTurn } = thisTurn;

  const settle = (clientId, error) => {
    const delivery = deliveries.get(clientId);
    if (!delivery) return;
    deliveries.delete(clientId);
    if (error) delivery.reject(error);
    else delivery.resolve();
  };
  const failDeliveries = (reason) => {
    for (const clientId of [...deliveries.keys()]) {
      config.onSteer?.({ clientId, state: "not-taken", reason });
      settle(clientId, new Error(reason));
    }
  };
  const noMoreSteers = () => {
    thisTurn.stopSteers?.();
    thisTurn.stopSteers = undefined;
  };
  const activeTurn = {
    giveUpSteers: () => {
      const ids = [...deliveries.keys()];
      for (const clientId of ids) givenUp.add(clientId);
      noMoreSteers();
      thisTurn.gaveUp = true;
      failDeliveries("The layer above gave up the steer at a Stop.");
      return ids;
    },
    /**
     * The first step of a Stop that has no window: `turn/interrupt` goes
     * to Codex BEFORE the session knows of the Stop. Codex removes each
     * steer that it did not take, and ends the turn. Only then each
     * `deliver` promise that waits rejects. The event stream of the
     * turn stays open until the session cancels the turn, so the session
     * does not run the steer as the next turn in that time.
     */
    interruptForStop: async () => {
      if (
        thisTurn.turnDone ||
        thisTurn.aborted ||
        !thisTurn.connection ||
        !thisTurn.codexThreadId ||
        !thisTurn.turnId
      ) {
        return { interrupted: false, gaveUp: [] };
      }
      thisTurn.holdEnd = true;
      thisTurn.gaveUp = true;
      noMoreSteers();
      await Promise.race([
        thisTurn.connection
          .call("turn/interrupt", { threadId: thisTurn.codexThreadId, turnId: thisTurn.turnId })
          .catch(() => undefined),
        sleep(INTERRUPT_GRACE_MS),
      ]);
      const until = Date.now() + INTERRUPT_GRACE_MS;
      while (!thisTurn.turnDone && Date.now() < until) await sleep(5);
      // Codex ended the turn: it takes no steer of this turn now.
      const ids = [...deliveries.keys()];
      failDeliveries("Codex ended the turn at a Stop before it took the steer.");
      return { interrupted: thisTurn.turnDone, gaveUp: ids };
    },
  };
  const takeSteers = () => {
    if (!liveTurn || thisTurn.stopSteers || thisTurn.turnDone || thisTurn.aborted || thisTurn.gaveUp) return;
    // The agent takes messages from now: the turn id is known.
    thisTurn.stopSteers = liveTurn.onSteer(
      (steer) =>
        new Promise((resolve, reject) => {
          if (thisTurn.turnDone || thisTurn.aborted || thisTurn.gaveUp) {
            reject(new Error("Codex takes no more input in this turn."));
            return;
          }
          const clientId = randomUUID();
          deliveries.set(clientId, { resolve, reject });
          config.onSteer?.({ clientId, state: "sent" });
          thisTurn.connection
            .call("turn/steer", {
              threadId: thisTurn.codexThreadId,
              expectedTurnId: thisTurn.turnId,
              clientUserMessageId: clientId,
              input: [textInput(textOf(steer.content))],
            })
            .then(
              (result) => {
                if (result?.turnId !== thisTurn.turnId) {
                  settle(
                    clientId,
                    new Error(`turn/steer answered turn ${result?.turnId}, not ${thisTurn.turnId}.`),
                  );
                  return;
                }
                // Codex has the steer in the queue of the turn. The
                // model did not read it yet.
                config.onSteer?.({ clientId, state: "accepted" });
                if (config.steerDelivered === "accepted") settle(clientId);
              },
              (error) => {
                config.onSteer?.({
                  clientId,
                  state: "refused",
                  reason: error.message,
                });
                settle(clientId, error);
              },
            );
        }),
    );
  };
  return { settle, failDeliveries, noMoreSteers, takeSteers, activeTurn };
}

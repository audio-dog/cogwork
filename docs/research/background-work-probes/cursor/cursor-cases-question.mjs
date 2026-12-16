// PROTOTYPE, not for a pull request. Case Q: the Cogwork question Tool
// `ask-person` waits longer than 300 s.
import {
  t0,
  log,
  sleep,
  short,
  probe,
  events,
  isAlive,
  check,
  expectActivity,
} from "./cursor-probe-setup.mjs";
import { session, open, endOf, report } from "./cursor-probe-thread.mjs";

const cases = {
  // The question Tool `ask-person` waits longer than 300 s.
  async Q() {
    const personWaitMs = Number(process.env.PERSON_WAIT_MS ?? 330_000);
    await open({ askTool: true });
    const turn = session.send(
      "Use the ask-person tool to ask me which colour I prefer, with the options red and blue. Wait for the answer of the tool for as long as it takes. Then reply with exactly one word: the colour that I chose, in upper case.",
    );
    turn.then(undefined, () => {});
    const wait = await Promise.race([
      session.waitForRun({ runId: turn.id }),
      endOf(turn).then((ended) => {
        throw new Error(`The turn ended with no wait: ${JSON.stringify(ended)}`);
      }),
    ]);
    const openedAt = Date.now();
    log("WAIT", short(wait));
    expectActivity("the question is open", "waiting-for-person");
    for (let waited = 0; waited < personWaitMs; waited += 30_000) {
      await sleep(Math.min(30_000, personWaitMs - waited));
      const snapshot = session.snapshot();
      log(
        `THE PERSON WAITS +${Math.round((Date.now() - openedAt) / 1000)}s`,
        short({
          status: snapshot.status,
          pendingWaits: snapshot.pendingWaits.length,
          childIsAlive: isAlive(events("child.open")[0].facts.pid),
          sdkRunEnded: events("run.end").length > 0,
        }),
      );
    }
    const before = {
      turnIsOpen: session.snapshot().activeOperations.some((operation) => operation.id === turn.id),
      sdkRunEnded: events("run.end").length > 0,
      waitedMs: Date.now() - openedAt,
    };
    check(
      "after the wait, the turn is open and the SDK run did not end",
      before.turnIsOpen && !before.sdkRunEnded,
      before,
    );
    const receipt = await session.answer({ questionId: wait.waitId, value: { answer: "blue" } });
    log("ANSWER", receipt.status);
    const result = await endOf(turn);
    log("TURN ENDED", short(result));
    check("the answer reached the agent", /BLUE/.test(result.text ?? ""), result);
    expectActivity("the turn ended", "idle");
    await report({
      turn: result,
      waitMessage: wait.message,
      waitKind: wait.kind,
      personWaitMs,
      beforeAnswer: before,
      answerReceipt: receipt.status,
      requests: probe()
        .filter((entry) => entry.event.startsWith("request.") || entry.event.startsWith("tool/call"))
        .map(({ at, event, ...rest }) => ({ event, atSeconds: ((at - t0) / 1000).toFixed(1), ...rest })),
      toolEvents: [...events("tool.start"), ...events("tool.end")].map(
        ({ at, event, name, args, result: toolResult }) => ({
          event,
          atSeconds: ((at - t0) / 1000).toFixed(1),
          name,
          detail: short(args ?? toolResult, 200),
        }),
      ),
    });
  },
};

export { cases as questionCases };

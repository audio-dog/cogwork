// PROTOTYPE (#1693), not for a pull request. The first case of the recorder.
import { type CaseBody, prompts, turnEnded } from "./cases-common";

const T = "t-ht1";

/** No Harness has a mapping for the Model level `light` yet (ADR 0028, RC-11): the case names a model. */
export const LIGHT_MODEL = { codex: "gpt-6-luna", claude: "haiku", cursor: "claude-haiku-5-5" };

/** HT-1. Send one message. The reply comes as a stream, and the turn ends one time. */
export const ht1: CaseBody = async ({ daemon, harness, check, work }) => {
  await daemon.call("send", {
    threadId: T,
    text: prompts.word("ONE"),
    inputs: { harness, cwd: work, permissionMode: "default", model: LIGHT_MODEL[harness] },
  });
  await daemon.waitView(T, "turn ended", turnEnded);
  const feed = await daemon.feed(T);
  const text = feed
    .filter((item) => item.event?.type === "TEXT_MESSAGE_CONTENT")
    .map((item) => item.event.delta)
    .join("");
  check("the reply is the word", /\bONE\b/.test(text), text.slice(0, 200));
  await daemon.call("release", { threadId: T, reason: "ht1" });
  await daemon.waitView(T, "no live Session", (view) => view === null, 20_000);
};

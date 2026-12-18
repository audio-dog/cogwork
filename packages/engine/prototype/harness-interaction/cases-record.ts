// PROTOTYPE (#1693), not for a pull request. The first case of the recorder.
import { type CaseBody, prompts, turnEnded } from "./cases-common";

const T = "t-ht1";

/** HT-1. Send one message. The reply comes as a stream, and the turn ends one time. */
export const ht1: CaseBody = async ({ daemon, harness, check, work }) => {
  const model = harness === "codex" ? "gpt-6-luna" : "haiku";
  await daemon.call("send", {
    threadId: T,
    text: prompts.word("ONE"),
    inputs: { harness, cwd: work, permissionMode: "default", model },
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

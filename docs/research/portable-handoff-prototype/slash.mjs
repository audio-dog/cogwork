// PROTOTYPE for cogwork issue 1744. Case 5 on Codex and on Cursor: is a slash command at the
// start of a prompt a native command there, or text for the model?
//   node slash.mjs [5-codex|5-cursor]
import { open, runCases, short, workFolder } from "./lib.mjs";

const cases = Object.fromEntries(
  ["codex", "cursor"].map((harness) => [
    `5-${harness}`,
    async () => {
      const session = await open(harness, { label: `5-${harness}`, cwd: workFolder(`5-${harness}`) });
      if (session.openError) return { pass: false, openError: session.openError };
      const turn = await session.turn("/compact");
      await session.close();
      const modelAnswered = (turn.usage?.outputTokens ?? 0) > 0;
      return {
        pass: turn.error === undefined,
        note: `the prompt "/compact" ${modelAnswered ? "went to the model as text" : "did not go to the model"}: ${short(turn.text, 160)}`,
        modelAnswered,
        text: short(turn.text, 400),
        usage: turn.usage,
        error: turn.error,
        items: turn.rawItems?.map((item) => item.type),
      };
    },
  ]),
);

await runCases("slash", cases);
process.exit(0);

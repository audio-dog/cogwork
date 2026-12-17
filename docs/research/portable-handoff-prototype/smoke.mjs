// PROTOTYPE for cogwork issue 1744. One turn with a command on each Harness: it proves the drivers.
// Run: node smoke.mjs [claude-code|codex|cursor]
import { HARNESSES, open, runCases, short, workFolder } from "./lib.mjs";

const cases = Object.fromEntries(
  HARNESSES.map((harness) => [
    harness,
    async () => {
      const cwd = workFolder("smoke");
      const session = await open(harness, { label: "smoke", cwd });
      try {
        if (session.openError) return { pass: false, openError: session.openError };
        const turn = await session.turn(
          "Run the command `echo smoke-$((40+2))` and reply with its output only.",
        );
        return {
          pass: turn.error === undefined && turn.text.includes("smoke-42"),
          note: short(turn.text, 80),
          native: session.native,
          model: turn.model,
          version: turn.version,
          usage: turn.usage,
          items: turn.items,
          error: turn.error,
          toolCalls: turn.toolCalls?.slice(0, 3),
        };
      } finally {
        await session.close();
      }
    },
  ]),
);

await runCases("smoke", cases);
process.exit(0);

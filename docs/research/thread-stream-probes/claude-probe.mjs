// Throwaway probe of wayfinder ticket #1728: the feed of a `@tanstack/ai-harness` host that drives
// the Claude Code adapter. The CLI is the fake CLI of the live turn, or the real `claude` with `--real`.
//
//   node docs/research/thread-stream-probes/claude-probe.mjs <case> [--real]
//
// Cases: approval, question, steer, text, slow, think, fail.
const packages = new URL("../../../packages/claude-code/node_modules/@tanstack/", import.meta.url);
const load = (file) => import(new URL(file, packages).href);
const H = await load("ai-harness/dist/esm/index.js");
const P = await load("ai-persistence/dist/esm/index.js");
const { claudeCodeText } = await load("ai-claude-code/dist/esm/index.js");
const { defineSandbox, withSandbox } = await load("ai-sandbox/dist/esm/index.js");
const { localProcessSandbox } = await load("ai-sandbox-local-process/dist/esm/index.js");

const real = process.argv.includes("--real");
const fakeClaude = `node ${new URL("../../../packages/claude-code/src/fixtures/fake-claude-live.mjs", import.meta.url).pathname}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const short = (value, max = 240) => {
  const text = JSON.stringify(value);
  return text === undefined || text.length <= max ? text : `${text.slice(0, max)}…(${text.length})`;
};

const harness = H.defineHarness({
  name: "probe/claude-code",
  adapter: claudeCodeText("haiku", {
    ...(real ? {} : { claudeExecutable: fakeClaude }),
    permissionMode: "default",
    emitDiff: false,
  }),
  middleware: [
    withSandbox(
      defineSandbox({
        id: "probe-claude-code",
        provider: localProcessSandbox({}),
        lifecycle: { reuse: "none", snapshot: "none", destroyOnComplete: true },
      }),
    ),
  ],
});

async function readFeed(view, idleMs = 500) {
  const controller = new AbortController();
  const entries = [];
  let timer = setTimeout(() => controller.abort(), idleMs);
  for await (const entry of view.events({ signal: controller.signal })) {
    clearTimeout(timer);
    entries.push(entry);
    timer = setTimeout(() => controller.abort(), idleMs);
  }
  clearTimeout(timer);
  return entries;
}

function dump(entries) {
  for (const entry of entries) {
    const { event } = entry;
    const kind = event.type === "CUSTOM" ? `CUSTOM:${event.name}` : event.type;
    const detail =
      event.type === "CUSTOM"
        ? short(event.value)
        : short(
            Object.fromEntries(
              Object.entries(event).filter(([key]) => !["type", "rawEvent", "metadata"].includes(key)),
            ),
          );
    console.log(
      `  ${entry.cursor.padStart(3)} ${entry.operationId.slice(0, 12).padEnd(12)} ${kind.padEnd(32)} ${detail}`,
    );
  }
}

const persistence = P.memoryPersistence();
const host = H.createHarnessHost({ persistence });
const session = await host.open(harness, { threadId: "t" });

async function answered(prompt, value) {
  const turn = session.send(prompt);
  const wait = await session.waitForRun({ runId: turn.id });
  console.log("wait:", short(wait, 600));
  console.log(
    "snapshot while it waits:",
    short({ status: session.snapshot().status, pendingWaits: session.snapshot().pendingWaits }, 900),
  );
  await sleep(150);
  await session.answer({ questionId: wait.waitId, value });
  return turn;
}

const cases = {
  approval: () =>
    answered(real ? "Run the shell command `echo cogwork-probe` and tell me its output." : "APPROVAL", {
      approved: true,
    }),
  question: () => answered("QUESTION", { "Which colour?": "blue" }),
  text: () => session.send(real ? "Reply with the two words: thread stream" : "hello"),
  slow: () => session.send("SLOW-REPLY"),
  think: () => session.send("THINK-FIRST"),
  fail: () =>
    Promise.resolve(session.send("RUN-ERROR")).catch((error) => ({ text: `rejected: ${error.message}` })),
  async steer() {
    const turn = session.send("TOOL-CALL-UNTIL-STEER");
    await new Promise((resolve) => {
      const stop = session.onEvent("TOOL_CALL_START", () => {
        stop();
        resolve();
      });
    });
    const steer = session.send("second", { mode: "steer" });
    console.log("steer receipt:", short(await steer.receipt));
    return turn;
  },
};

const result = await cases[process.argv[2] ?? "text"]();
console.log("reply:", short(result.text));
await session.whenIdle();
const entries = await readFeed(await host.observe(harness, { threadId: "t" }));
console.log(`\nFEED (${entries.length} events)`);
dump(entries);
console.log(
  "\nevents with a timestamp:",
  entries.filter((entry) => typeof entry.event.timestamp === "number").length,
  "of",
  entries.length,
);
console.log("usage:", short(entries.find((entry) => entry.event.name === "harness.usage")?.event.value, 600));
console.log("index entry:", short(await (await host.observe(harness, { threadId: "t" })).indexEntry(), 500));
await host.close();
process.exit(0);

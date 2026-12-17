// Throwaway probe of wayfinder ticket #1728: a real `@tanstack/ai-harness` host on memory stores,
// with a scripted model. It prints the feed for each case that the fold of Cogwork depends on.
//
//   node docs/research/thread-stream-probes/package-probe.mjs <case>
//
// Cases: from, restart, restart-continue, facts, media, slow, index.
const packages = new URL("../../../packages/engine/node_modules/@tanstack/", import.meta.url);
const load = (file) => import(new URL(file, packages).href);
const ai = await load("ai/dist/esm/index.js");
const H = await load("ai-harness/dist/esm/index.js");
const P = await load("ai-persistence/dist/esm/index.js");
const { mediaPart } = await load("ai-harness/dist/esm/client.js");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const short = (value, max = 200) => {
  const text = JSON.stringify(value);
  return text === undefined || text.length <= max ? text : `${text.slice(0, max)}…(${text.length})`;
};

/** An adapter whose model call is `script(options)`: an async iterable of chunks. */
const adapterOf = (script) => ({
  kind: "text",
  name: "scripted",
  model: "scripted-model",
  "~types": {
    providerOptions: {},
    inputModalities: ["text", "image"],
    messageMetadataByModality: {},
    toolCapabilities: [],
    toolCallMetadata: undefined,
    systemPromptMetadata: undefined,
  },
  chatStream: script,
  structuredOutput: () => Promise.reject(new Error("unexpected structured output")),
  supportsCombinedToolsAndSchema: () => true,
});

const usage = { promptTokens: 7, completionTokens: 11, totalTokens: 18 };

/** A reply of `words`, one text delta for each word, `delayMs` apart. */
async function* reply(words, delayMs, extra = []) {
  yield { type: "RUN_STARTED", runId: "scripted", threadId: "scripted" };
  yield { type: "TEXT_MESSAGE_START", messageId: "reply", role: "assistant" };
  for (const word of words) {
    await sleep(delayMs);
    yield { type: "TEXT_MESSAGE_CONTENT", messageId: "reply", delta: `${word} ` };
  }
  yield { type: "TEXT_MESSAGE_END", messageId: "reply" };
  yield* extra;
  yield { type: "RUN_FINISHED", runId: "scripted", threadId: "scripted", finishReason: "stop", usage };
}

const words = (count) => Array.from({ length: count }, (_, index) => `w${index + 1}`);

/** Each event of the feed from `from`, until no event comes for `idleMs`. */
async function readFeed(view, { from, idleMs = 400, eachMs = 0 } = {}) {
  const controller = new AbortController();
  const entries = [];
  let timer = setTimeout(() => controller.abort(), idleMs);
  for await (const entry of view.events({ from, signal: controller.signal })) {
    clearTimeout(timer);
    entries.push(entry);
    if (eachMs > 0) await sleep(eachMs);
    timer = setTimeout(() => controller.abort(), idleMs);
  }
  clearTimeout(timer);
  return entries;
}

const kindOf = ({ event }) => (event.type === "CUSTOM" ? `CUSTOM:${event.name}` : event.type);

const textOf = (entries) =>
  entries
    .filter(({ event }) => event.type === "TEXT_MESSAGE_CONTENT")
    .map(({ event }) => event.delta)
    .join("");

function dump(title, entries) {
  console.log(`\n${title} (${entries.length} events)`);
  for (const entry of entries) {
    const { event } = entry;
    const detail =
      event.type === "CUSTOM"
        ? short(event.value, 170)
        : short(
            Object.fromEntries(
              Object.entries(event).filter(([key]) => !["type", "timestamp", "rawEvent"].includes(key)),
            ),
            170,
          );
    console.log(
      `  ${entry.cursor.padStart(3)} ${entry.operationId.slice(0, 14).padEnd(14)} ${kindOf(entry).padEnd(34)} ${detail}`,
    );
  }
}

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const cases = {
  // Does the live feed give the same events and cursors as a later read? Is `from` exclusive?
  async from() {
    const persistence = P.memoryPersistence();
    const harness = H.defineHarness({ name: "probe/from", adapter: adapterOf(() => reply(words(40), 15)) });
    const host = H.createHarnessHost({ persistence });
    const session = await host.open(harness, { threadId: "t" });
    const view = await host.observe(harness, { threadId: "t" });
    const live = readFeed(view, { idleMs: 1500 });
    await session.send("Hi");
    await session.whenIdle();
    const liveEntries = await live;
    const later = await readFeed(await host.observe(harness, { threadId: "t" }));
    console.log("live read == later read on the same host:", same(liveEntries, later));
    await host.close();
    const second = H.createHarnessHost({ persistence });
    const afterRestart = await readFeed(await second.observe(harness, { threadId: "t" }));
    console.log("live read == read on a new host:", same(liveEntries, afterRestart));
    const middle = liveEntries[Math.floor(liveEntries.length / 2)].cursor;
    const tail = await readFeed(await second.observe(harness, { threadId: "t" }), { from: middle });
    console.log(
      `from: "${middle}" gives first cursor ${tail[0].cursor}; tail == live tail:`,
      same(tail, liveEntries.slice(liveEntries.findIndex((entry) => entry.cursor === middle) + 1)),
    );
    console.log("cursors:", liveEntries.map((entry) => entry.cursor).join(" "));
    console.log(
      "text deltas on the feed:",
      liveEntries.filter((entry) => entry.event.type === "TEXT_MESSAGE_CONTENT").length,
      "for 40 words",
    );
    console.log(
      "timestamps on each event:",
      liveEntries.every((entry) => typeof entry.event.timestamp === "number"),
    );
    dump("FEED", liveEntries);
    await second.close();
  },

  // A host stop during a turn, then a new host that runs the turn again.
  async restart(continueCutOff = false) {
    const persistence = P.memoryPersistence();
    const calls = [];
    const harness = H.defineHarness({
      name: "probe/restart",
      adapter: adapterOf((options) => {
        calls.push(
          options.messages.map(({ role, content }) => [
            role,
            typeof content === "string" ? content.slice(0, 60) : content,
          ]),
        );
        return reply(words(30), 40);
      }),
      ...(continueCutOff ? { durability: { continueCutOff: true } } : {}),
    });
    const first = H.createHarnessHost({ persistence });
    const session = await first.open(harness, { threadId: "t" });
    const view = await first.observe(harness, { threadId: "t" });
    const live = readFeed(view, { idleMs: 700 });
    const turn = session.send("Count to thirty", { inputId: "in-1" });
    turn.then(
      (result) => console.log("turn on the first host resolved:", short(result.text, 60)),
      (error) => console.log("turn on the first host rejected:", String(error).slice(0, 120)),
    );
    await sleep(600);
    await first.close({ recoverable: true });
    const before = await live;
    const lastCursor = before.at(-1).cursor;
    console.log(
      `the first host stopped. The reader has ${before.length} events, last cursor ${lastCursor}, text: "${textOf(before)}"`,
    );

    const second = H.createHarnessHost({ persistence });
    const follower = readFeed(await second.observe(harness, { threadId: "t" }), {
      from: lastCursor,
      idleMs: 2500,
    });
    const resumed = await second.resumePending({ harnesses: [harness] });
    console.log("resumePending:", short(resumed, 300));
    const after = await follower;
    dump("EVENTS BEFORE THE STOP", before);
    dump("EVENTS AFTER THE STOP, from the last cursor", after);
    console.log("\nmodel calls:", calls.length);
    for (const call of calls) console.log("  ", short(call, 400));
    console.log("text before the stop :", textOf(before));
    console.log("text after the stop  :", textOf(after));
    const all = await readFeed(await second.observe(harness, { threadId: "t" }));
    console.log("a read from the start == before + after:", same(all, [...before, ...after]));
    console.log(
      "transcript:",
      short(
        (await (await second.observe(harness, { threadId: "t" })).transcript()).map((m) => [
          m.role,
          typeof m.content === "string" ? m.content.slice(0, 50) : m.content,
        ]),
        900,
      ),
    );
    await second.close();
  },

  "restart-continue": () => cases.restart(true),

  // A fact of Cogwork: a CUSTOM chunk of the adapter in a turn, and a plugin event between turns.
  async facts() {
    const persistence = P.memoryPersistence();
    const branchChanged = H.createPluginEvent("branch-changed");
    let plugin;
    const harness = H.defineHarness({
      name: "probe/facts",
      adapter: adapterOf(() =>
        reply(words(3), 5, [
          { type: "CUSTOM", name: "cogwork.checkpoint", value: { ref: "refs/cogwork/1" } },
          { type: "SUBAGENT_STARTED", subagentRunId: "sub-1", name: "explore", toolCallId: "call-1" },
          { type: "TEXT_MESSAGE_START", messageId: "child-text", role: "assistant", subagentRunId: "sub-1" },
          {
            type: "TEXT_MESSAGE_CONTENT",
            messageId: "child-text",
            delta: "child says hi",
            subagentRunId: "sub-1",
          },
          { type: "TEXT_MESSAGE_END", messageId: "child-text", subagentRunId: "sub-1" },
          { type: "SUBAGENT_FINISHED", subagentRunId: "sub-1", name: "explore" },
          {
            type: "ACTIVITY_SNAPSHOT",
            messageId: "activity-1",
            activityType: "cogwork.plan",
            content: { steps: ["a"] },
          },
        ]),
      ),
      plugins: () => [
        H.definePlugin({
          name: "cogwork/facts",
          setup: (ctx) => {
            plugin = ctx;
            return {};
          },
        }),
      ],
    });
    const host = H.createHarnessHost({ persistence });
    const session = await host.open(harness, { threadId: "t" });
    await session.send("One");
    await session.whenIdle();
    plugin.emit(branchChanged, { from: "main", to: "feature" });
    await sleep(300);
    await session.send("Two");
    await session.whenIdle();
    const live = await readFeed(await host.observe(harness, { threadId: "t" }));
    dump(
      "FEED ON THE FIRST HOST",
      live.filter(
        (entry) => !["TEXT_MESSAGE_CONTENT"].includes(entry.event.type) || entry.event.subagentRunId,
      ),
    );
    await host.close();
    const second = H.createHarnessHost({ persistence });
    const stored = await readFeed(await second.observe(harness, { threadId: "t" }));
    const find = (entries, test) =>
      entries.filter(test).map((entry) => `${entry.cursor}@${entry.operationId.slice(0, 10)}`);
    for (const [label, test] of [
      ["CUSTOM cogwork.checkpoint", (entry) => entry.event.name === "cogwork.checkpoint"],
      ["harness.plugin.event", (entry) => entry.event.name === "harness.plugin.event"],
      ["SUBAGENT_STARTED", (entry) => entry.event.type === "SUBAGENT_STARTED"],
      [
        "child text (subagentRunId)",
        (entry) => entry.event.subagentRunId === "sub-1" && entry.event.type === "TEXT_MESSAGE_CONTENT",
      ],
      ["SUBAGENT_FINISHED", (entry) => entry.event.type === "SUBAGENT_FINISHED"],
      ["ACTIVITY_SNAPSHOT", (entry) => entry.event.type === "ACTIVITY_SNAPSHOT"],
    ]) {
      console.log(
        `${label.padEnd(28)} first host: ${find(live, test).join(", ") || "none"} | new host: ${find(stored, test).join(", ") || "none"}`,
      );
    }
    console.log("feed on a new host == feed on the first host:", same(live, stored));
    await second.close();
  },

  // An attachment by reference: `session.putMedia` and `mediaPart`.
  async media() {
    const persistence = P.memoryPersistence();
    const seen = [];
    const harness = H.defineHarness({
      name: "probe/media",
      adapter: adapterOf((options) => {
        seen.push(short(options.messages.at(-1), 400));
        return reply(words(2), 1);
      }),
    });
    const host = H.createHarnessHost({ persistence });
    const session = await host.open(harness, { threadId: "t" });
    const bytes = new Uint8Array(200_000).fill(7);
    const record = await session.putMedia({ body: bytes, mimeType: "image/png", name: "shot.png" });
    console.log("putMedia record:", short(record, 500));
    const part = mediaPart(record);
    console.log("mediaPart:", short(part, 400));
    await session.send([{ type: "text", content: "Look" }, part]);
    await session.whenIdle();
    const entries = await persistence.stores.log.read({ logId: H.logIdOf({ logId: "t" }) });
    const sizes = entries.map(({ seq, record: logged }) => [seq, logged.type, JSON.stringify(logged).length]);
    console.log("log records [seq, type, bytes]:", short(sizes, 2000));
    console.log(
      "total log bytes:",
      sizes.reduce((sum, [, , size]) => sum + size, 0),
      "for an attachment of",
      bytes.length,
      "bytes",
    );
    const feed = await readFeed(await host.observe(harness, { threadId: "t" }));
    dump(
      "FEED",
      feed.filter((entry) => entry.event.type === "CUSTOM"),
    );
    console.log("what the model got:", seen[0]);
    const view = await host.observe(harness, { threadId: "t" });
    const loaded = await view.loadMedia({ id: record.id });
    console.log("view.loadMedia bytes:", loaded.length);
    await host.close();
  },

  // A slow reader: does it get each event, and what does the host hold for it?
  async slow() {
    const persistence = P.memoryPersistence();
    const harness = H.defineHarness({ name: "probe/slow", adapter: adapterOf(() => reply(words(400), 1)) });
    const host = H.createHarnessHost({ persistence, log: { bufferStreamWriteMs: 0 } });
    const session = await host.open(harness, { threadId: "t" });
    const view = await host.observe(harness, { threadId: "t" });
    const startedAt = Date.now();
    const slow = readFeed(view, { eachMs: 5, idleMs: 1500 });
    await session.send("Many words");
    await session.whenIdle();
    const turnMs = Date.now() - startedAt;
    const slowEntries = await slow;
    const fast = await readFeed(await host.observe(harness, { threadId: "t" }));
    console.log(`the turn took ${turnMs} ms; the slow reader took ${Date.now() - startedAt} ms`);
    console.log(
      "slow reader events:",
      slowEntries.length,
      "fast reader events:",
      fast.length,
      "same:",
      same(slowEntries, fast),
    );
    console.log(
      "gap events for the slow reader:",
      slowEntries.filter((entry) => entry.event.name === "harness.gap").length,
    );
    await host.close();
  },

  // The thread list: the index entry, its metadata after a turn, and the host events.
  async index() {
    const persistence = P.memoryPersistence();
    const harness = H.defineHarness({ name: "probe/index", adapter: adapterOf(() => reply(words(2), 1)) });
    const host = H.createHarnessHost({ persistence });
    const hostEvents = [];
    const controller = new AbortController();
    (async () => {
      for await (const event of host.events({ signal: controller.signal })) hostEvents.push(event);
    })().catch(() => undefined);
    const session = await host.open(harness, { threadId: "t" });
    await session.send("One");
    await session.whenIdle();
    const projected = await host.sessions.update({
      harness,
      threadId: "t",
      update: {
        title: "A title of Cogwork",
        pinned: true,
        metadata: { project: "p-1", lineage: { parent: "t-0" } },
      },
    });
    console.log("entry after sessions.update:", short(projected, 500));
    await session.send("Two");
    await session.whenIdle();
    console.log("entry after turn 2:", short(await host.sessions.get({ harness, threadId: "t" }), 500));
    await host.close();
    const second = H.createHarnessHost({ persistence });
    const reopened = await second.open(harness, { threadId: "t" });
    await reopened.send("Three");
    await reopened.whenIdle();
    console.log(
      "entry after turn 3 on a new host:",
      short(await second.sessions.get({ harness, threadId: "t" }), 500),
    );
    console.log("list:", short(await second.sessions.list({ harness }), 600));
    await second.close();
    await sleep(100);
    console.log(
      "host events:",
      hostEvents.map((event) => `${event.type}${event.status ? `:${event.status}` : ""}`).join(" "),
    );
    console.log(
      "one session event:",
      short(
        hostEvents.findLast((event) => event.type === "session"),
        500,
      ),
    );
    controller.abort();
  },
};

const name = process.argv[2] ?? "from";
await cases[name]();
process.exit(0);

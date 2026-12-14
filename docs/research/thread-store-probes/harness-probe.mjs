// Throwaway probe: a real harness host on memory stores, with a fake model.
const E = '/Users/taylorsteele/sites/cogwork/packages/engine/node_modules/@tanstack'
const ai = await import(`${E}/ai/dist/esm/index.js`)
const { fakeText } = await import(`${E}/ai/dist/esm/testing.js`)
const H = await import(`${E}/ai-harness/dist/esm/index.js`)
const P = await import(`${E}/ai-persistence/dist/esm/index.js`)

const short = (value, max = 230) => {
  const text = JSON.stringify(value)
  return text.length > max ? `${text.slice(0, max)}…(${text.length})` : text
}

const persistence = P.memoryPersistence()
const { log } = persistence.stores
const fake = fakeText()
let release
const gate = new Promise((resolve) => (release = resolve))
const echo = ai
  .toolDefinition({
    name: 'echo',
    description: 'Echo the text',
    inputSchema: { type: 'object', properties: { text: { type: 'string' } } },
  })
  .server(async (args) => ({ echoed: args.text }))
const slow = ai
  .toolDefinition({
    name: 'slow',
    description: 'Wait for the gate',
    inputSchema: { type: 'object', properties: {} },
  })
  .server(async () => {
    await gate
    return { ok: true }
  })
const assistant = H.defineHarness({
  name: 'probe/assistant',
  adapter: fake,
  tools: [echo, slow],
  durability: {
    logState: {
      initial: { signals: 0 },
      record: ({ state, record }) =>
        record.type === 'app.signal' ? { signals: state.signals + 1 } : state,
    },
  },
})
const hostOptions = { persistence, log: { bufferStreamWriteMs: 0 } }
let host = H.createHarnessHost(hostOptions)
const threadId = 'thread-1'
const logId = H.logIdOf({ logId: threadId })

// ---- Turn 1: thinking + text.
fake.setResponses([{ thinking: 'Think.', text: 'Hello there.' }])
let session = await host.open(assistant, { threadId })
const t1 = await session.send('Hi')
console.log('TURN1 result', short(t1))

// ---- App record.
const receipt = await session.appendRecords({
  records: [{ type: 'app.signal', text: 'The build failed.' }],
})
console.log('appendRecords receipt', short(receipt))

// ---- Turn 2: a tool call, with an image part in the user message.
fake.appendResponses([
  { toolCalls: [{ name: 'echo', input: { text: 'x' } }] },
  { text: 'Done.' },
])
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const t2 = session.send([
  { type: 'text', content: 'Look' },
  { type: 'image', source: { type: 'data', value: png, mimeType: 'image/png' } },
])
await t2.then(
  (result) => console.log('TURN2 result', short(result)),
  (error) => console.log('TURN2 failed', String(error)),
)

// ---- Turn 3: a slow tool, with a steer while it runs.
fake.appendResponses([
  { toolCalls: [{ name: 'slow', input: {} }] },
  { text: 'After the steer.' },
])
const t3 = session.send('Run slow')
await t3.receipt
await new Promise((resolve) => setTimeout(resolve, 50))
const steer = session.send('Steer text', { mode: 'steer' })
console.log('steer receipt', short(await steer.receipt))
console.log(
  'snapshot while steer waits',
  short({
    status: session.snapshot().status,
    waitingInputs: session.snapshot().waitingInputs,
    queuedTurns: session.snapshot().queuedTurns,
  }),
)
release()
await t3
await session.whenIdle()

// ---- The log records.
const entries = await log.read({ logId })
console.log(`\nLOG RECORDS (${entries.length})`)
const counts = {}
for (const { record } of entries) counts[record.type] = (counts[record.type] ?? 0) + 1
console.log(short(counts, 2000))
const shown = new Set()
for (const { seq, record } of entries) {
  const key =
    record.type === 'harness.event'
      ? `${record.type}:${record.event.type}:${record.event.name ?? ''}`
      : record.type
  if (shown.has(key)) continue
  shown.add(key)
  console.log(seq, short(record, 420))
}
const noOperation = entries.filter(
  ({ record }) => record.type === 'harness.event' && typeof record.operationId !== 'string',
)
console.log('harness.event records without operationId:', noOperation.length)
console.log(
  'operationIds of harness.event:',
  short([...new Set(entries.filter((e) => e.record.type === 'harness.event').map((e) => e.record.operationId))], 600),
)
console.log(
  'every harness.input of the log:',
  short(entries.filter((e) => e.record.type === 'harness.input').map((e) => ({ seq: e.seq, ...e.record })), 2500),
)
console.log(
  'steer-related records:',
  short(
    entries
      .filter((e) => /input\.(joined|delivery|applied|settled)/.test(e.record.type))
      .map((e) => ({ seq: e.seq, ...e.record })),
    2500,
  ),
)

// ---- The event feed, from the view.
async function readEvents(view, from, max = 10_000) {
  const controller = new AbortController()
  const out = []
  const timer = setTimeout(() => controller.abort(), 400)
  for await (const entry of view.events({ from, signal: controller.signal })) {
    out.push(entry)
    if (out.length >= max) break
  }
  clearTimeout(timer)
  controller.abort()
  return out
}
let view = await host.observe(assistant, { threadId })
const all = await readEvents(view, undefined)
console.log(`\nFEED from start: ${all.length} events. First item:`, short(all[0], 400))
console.log('keys of one feed item:', Object.keys(all[0]))
const names = {}
for (const { event } of all) {
  const key = event.type === 'CUSTOM' ? `CUSTOM:${event.name}` : event.type
  names[key] = (names[key] ?? 0) + 1
}
console.log('event kinds on the feed:', short(names, 3000))
const firstOf = new Map()
for (const entry of all) {
  if (entry.event.type !== 'CUSTOM') continue
  if (!firstOf.has(entry.event.name)) firstOf.set(entry.event.name, entry)
}
for (const [name, entry] of firstOf) console.log('  ', name, entry.operationId, entry.cursor, short(entry.event.value, 300))
console.log(
  'user-role TEXT_MESSAGE_START on feed:',
  all.filter((e) => e.event.type === 'TEXT_MESSAGE_START' && e.event.role === 'user').length,
)
const steerId = (await steer.receipt).inputId
console.log(
  'steer events on feed:',
  short(
    all
      .filter((e) => e.event.type === 'CUSTOM' && JSON.stringify(e.event.value).includes(steerId))
      .map((e) => ({ cursor: e.cursor, op: e.operationId, name: e.event.name, value: e.event.value })),
    2500,
  ),
)
function receiptId(value) {
  return value.inputId
}

// A mid cursor: the seq just before the first input of turn 3.
const inputs = entries.filter((e) => e.record.type === 'harness.input')
const turn3 = inputs.find((e) => e.record.input.message === 'Run slow')
const fromMid = String(turn3.seq - 1)
const mid = await readEvents(view, fromMid)
console.log(
  `\nFEED from cursor ${fromMid}: ${mid.length} events, first cursor ${mid[0].cursor}, last cursor ${mid.at(-1).cursor}, log head ${entries.at(-1).seq}`,
)
const now = await log.read({ logId })
console.log('log head now', now.at(-1).seq, '; cursors are log seqs of harness.event records:', mid.every((e) => now[Number(e.cursor) - 1].record.type === 'harness.event'))
console.log('records 84..107:', short(now.slice(83).map((e) => [e.seq, e.record.type, e.record.event?.type ?? '', e.record.event?.name ?? '']), 3000))
console.log('transcript record of turn 2 (user message with image):', short(now.find((e) => e.record.type === 'harness.transcript' && JSON.stringify(e.record).includes('Look')), 900))
console.log('transcript record with the steer:', short(now.find((e) => e.record.type === 'harness.transcript' && JSON.stringify(e.record).includes('Steer text')), 900))

// ---- Snapshot of the view, runs, usage.
const snapshot = await view.snapshot()
console.log('\nview.snapshot() keys:', Object.keys(snapshot))
console.log('view.snapshot():', short({ ...snapshot, usage: '…' }, 700))
console.log('view.usage():', short(await view.usage(), 700))
console.log('view.logState():', short(await view.logState()))
console.log('view.jobs():', short(await view.jobs()))
console.log('transcript roles:', short((await view.transcript()).map((m) => [m.role, m.id, typeof m.content === 'string' ? m.content.slice(0, 20) : m.content?.map((p) => p.type)]), 1500))
console.log('index entry:', short(await view.indexEntry(), 700))
console.log('session.describe() keys:', Object.keys(session.describe()))
console.log('session.agentRuns():', short(session.agentRuns()))

// ---- Restart: a new host on the same stores.
await host.close()
host = H.createHarnessHost(hostOptions)
view = await host.observe(assistant, { threadId })
const afterRestart = await readEvents(view, undefined)
console.log(`\nAFTER RESTART: feed from start has ${afterRestart.length} events (before: ${all.length}); same cursors: ${afterRestart.every((e, i) => e.cursor === all[i]?.cursor)}`)
console.log('snapshot after restart status:', (await view.snapshot()).status, 'cursor', (await view.snapshot()).cursor)
console.log('getSnapshot before any forced snapshot:', short(await log.getSnapshot({ logId }), 200))

// ---- Snapshots and truncation: a third host that snapshots after 1 byte and truncates.
await host.close()
host = H.createHarnessHost({
  ...hostOptions,
  log: { bufferStreamWriteMs: 0, saveSnapshotAfter: { bytes: 1 } },
  lifecycle: { retention: { keepLogRecords: 'since-snapshot' } },
})
session = await host.open(assistant, { threadId })
fake.appendResponses([{ text: 'Fourth.' }])
await session.send('Again')
await session.whenIdle()
const saved = await log.getSnapshot({ logId })
console.log('\nSNAPSHOT seq', saved.seq, 'version', saved.version, 'state keys', Object.keys(saved.state))
const [thread, sessionState] = saved.state.sessions[0]
console.log('snapshot session keys:', thread, Object.keys(sessionState))
console.log('snapshot messages:', sessionState.messages.length, 'has transcript key:', 'transcript' in sessionState)
console.log('snapshot thread keys:', Object.keys(sessionState.thread))
console.log('snapshot runs:', sessionState.thread.runs.length, short(sessionState.thread.runs[0], 500))
console.log('snapshot tree[0]:', short(sessionState.thread.tree[0], 400))
console.log('snapshot inputs:', sessionState.inputs.length, short(sessionState.inputs[0], 400))
console.log('snapshot JSON bytes:', JSON.stringify(saved).length)
let truncated
try {
  await log.read({ logId, after: 0, limit: 1 })
  truncated = 'read from 0 worked'
} catch (error) {
  truncated = `${error.name}: firstSeq ${error.firstSeq}`
}
console.log('log.read({after: 0}) after truncate:', truncated)
view = await host.observe(assistant, { threadId })
const gapped = await readEvents(view, '3')
console.log('feed from cursor 3 after truncate, first item:', short(gapped[0], 400), 'then', gapped.length - 1, 'more')
await host.close()
process.exit(0)

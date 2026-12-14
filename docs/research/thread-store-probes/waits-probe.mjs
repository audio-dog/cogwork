// Throwaway probe: plugin facts, a tool approval, and a live wait over a host restart.
const E = '/Users/taylorsteele/sites/cogwork/packages/engine/node_modules/@tanstack'
const ai = await import(`${E}/ai/dist/esm/index.js`)
const { fakeText } = await import(`${E}/ai/dist/esm/testing.js`)
const H = await import(`${E}/ai-harness/dist/esm/index.js`)
const P = await import(`${E}/ai-persistence/dist/esm/index.js`)

const short = (value, max = 420) => {
  const text = JSON.stringify(value)
  return text.length > max ? `${text.slice(0, max)}…(${text.length})` : text
}
const persistence = P.memoryPersistence()
const { log } = persistence.stores
const fake = fakeText()
const Saved = H.createPluginEvent('probe/saved')

const facts = H.definePlugin({
  name: 'probe/facts',
  setup: (ctx) => {
    const state = ctx.state({ count: 0 })
    return {
      tools: [
        ai
          .toolDefinition({
            name: 'record_fact',
            description: 'Record a fact',
            inputSchema: { type: 'object', properties: {} },
          })
          .server(async () => {
            ctx.emit(Saved, { artifact: 'a-1' })
            await state.update((current) => ({ count: current.count + 1 }))
            await ctx.session.note('A note of the plugin.')
            return { ok: true }
          }),
        ai
          .toolDefinition({
            name: 'ask_live',
            description: 'Ask a live question',
            inputSchema: { type: 'object', properties: {} },
          })
          .server(async (_args, toolCtx) => {
            const answer = await ctx.session.ask({
              message: 'Allow the command?',
              live: { name: 'adapter-request', run: toolCtx.context.run },
            })
            return { answer }
          }),
      ],
    }
  },
})
const danger = ai
  .toolDefinition({
    name: 'danger',
    description: 'Needs approval',
    inputSchema: { type: 'object', properties: {} },
    needsApproval: true,
  })
  .server(async () => ({ done: true }))

const assistant = H.defineHarness({
  name: 'probe/waits',
  adapter: fake,
  tools: [danger],
  plugins: () => [facts],
})
const options = { persistence, log: { bufferStreamWriteMs: 0 } }
let host = H.createHarnessHost(options)
const threadId = 'thread-w'
const logId = H.logIdOf({ logId: threadId })
const dump = async (label, after, filter = () => true) => {
  const entries = (await log.read({ logId })).filter((e) => e.seq > after)
  console.log(`\n${label}`)
  for (const { seq, record } of entries) {
    if (!filter(record)) continue
    const isNoise =
      record.type === 'harness.event' &&
      /^(TEXT_|REASONING|TOOL_CALL_ARGS|RUN_STARTED)/.test(record.event.type)
    if (!isNoise) console.log(' ', seq, short(record))
  }
  return entries.at(-1)?.seq ?? after
}

// ---- 1. A plugin emits an event, changes its state, and adds a note.
let session = await host.open(assistant, { threadId })
fake.setResponses([{ toolCalls: [{ name: 'record_fact', input: {} }] }, { text: 'Recorded.' }])
await session.send('Record it')
await session.whenIdle()
let head = await dump('1. PLUGIN FACTS (emit, state, note)', 0, (r) =>
  /plugin|note|STATE|state/.test(JSON.stringify(r).slice(0, 200)),
)

// ---- 2. A tool approval: the turn stops for an interrupt.
fake.setResponses([{ toolCalls: [{ name: 'danger', input: {} }] }, { text: 'Approved and done.' }])
const stopped = await session.send('Do the dangerous thing')
console.log('\nturn result interrupts:', short(stopped.interrupts, 600))
head = await dump('2. APPROVAL INTERRUPT records', head, (r) => !/^harness\.(transcript|usage|tool)/.test(r.type))
console.log('snapshot.status', session.snapshot().status, 'pendingWaits', short(session.snapshot().pendingWaits, 700))

// A restart with the approval open.
await host.close({ recoverable: true })
host = H.createHarnessHost(options)
const view = await host.observe(assistant, { threadId })
const afterRestart = await view.snapshot()
console.log('\nafter restart: view.snapshot().status', afterRestart.status, 'pendingWaits', short(afterRestart.pendingWaits.map((w) => ({ waitId: w.waitId, kind: w.kind, turn: w.turn, hasInterrupt: !!w.interrupt })), 500))
session = await host.open(assistant, { threadId })
const [pending] = session.snapshot().pendingWaits
const resolveReceipt = await session.resolve({
  resume: [{ interruptId: pending.waitId, status: 'resolved', payload: { approved: true } }],
})
console.log('resolve receipt after restart:', short(resolveReceipt))
await session.whenIdle()
head = await dump('2b. RESOLVE after restart', head, (r) => !/^harness\.(transcript|usage|tool)/.test(r.type))

// ---- 3. A live wait (an ask with `live`), then a host stop.
fake.setResponses([{ toolCalls: [{ name: 'ask_live', input: {} }] }, { text: 'Never.' }])
const asking = session.send('Ask me')
asking.then(
  () => {},
  () => {},
)
await new Promise((resolve) => session.onQuestion(resolve))
console.log('\nlive question open. snapshot.status', session.snapshot().status, 'pendingWaits', short(session.snapshot().pendingWaits, 500))
head = await dump('3. LIVE WAIT records', head, (r) => /wait|question|schedule/.test(JSON.stringify(r).slice(0, 160)))
const liveWaitId = session.snapshot().pendingWaits[0].waitId

await host.close({ recoverable: true })
host = H.createHarnessHost(options)
const coldView = await host.observe(assistant, { threadId })
const cold = await coldView.snapshot()
console.log('\nafter host stop, before any recovery: view.snapshot().status', cold.status, 'pendingWaits', short(cold.pendingWaits, 400))
fake.setResponses([{ text: 'After the restart.' }, { text: 'Spare.' }])
const resumed = await host.resumePending({ harnesses: [assistant] })
console.log('resumePending took', short(resumed))
session = await host.open(assistant, { threadId })
const late = await session.answer({ questionId: liveWaitId, value: 'yes' })
console.log('answer to the live wait after restart:', short(late))
await session.whenIdle()
head = await dump('3b. AFTER RESTART + resumePending', head, (r) => !/^harness\.(transcript|usage)/.test(r.type))
console.log('final snapshot', short({ status: session.snapshot().status, pendingWaits: session.snapshot().pendingWaits }))
console.log('index entry (title?)', short(await session.indexEntry(), 600))

// ---- 4. Does the host keep unknown metadata keys of the index entry?
await host.sessions.update({ harness: assistant, threadId, update: (entry) => ({ metadata: { ...entry.metadata, cogworkProject: 'p-1' } }) })
fake.setResponses([{ text: 'One more.' }])
await session.send('Again')
await session.whenIdle()
console.log('\n4. index entry after a later turn:', short(await session.indexEntry(), 600))
await host.close()
process.exit(0)

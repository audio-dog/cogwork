// Throwaway probe for ticket 1529: (1) CM-31 child thread refusal, (2) which turn facts are on the feed with a cursor.
const E = '/Users/taylorsteele/sites/cogwork/packages/engine/node_modules/@tanstack'
const { fakeText } = await import(`${E}/ai/dist/esm/testing.js`)
const H = await import(`${E}/ai-harness/dist/esm/index.js`)
const P = await import(`${E}/ai-persistence/dist/esm/index.js`)

const persistence = P.memoryPersistence()
const { log, sessions } = persistence.stores
const fake = fakeText()
const assistant = H.defineHarness({ name: 'probe/assistant', adapter: fake })
const host = H.createHarnessHost({ persistence })

// ---- (2) One turn, default 100 ms coalescing. Read the feed and the records.
fake.setResponses([{ thinking: 'Think.', text: 'Hello there, this is a reply.' }])
const session = await host.open(assistant, { threadId: 'root-1' })
await session.send('Hi')
const records = await log.read({ logId: H.logIdOf({ logId: 'root-1' }), after: 0 })
const feed = []
const abort = new AbortController()
const view = await host.observe(assistant, { threadId: 'root-1' })
const timer = setTimeout(() => abort.abort(), 300)
try {
  for await (const item of view.events({ from: '0', signal: abort.signal })) feed.push(item)
} catch {}
clearTimeout(timer)
const custom = feed.filter((i) => i.event.type === 'CUSTOM')
console.log('records', records.length, 'feed events', feed.length)
for (const i of custom) console.log(' cursor', i.cursor, 'op', i.operationId.slice(0, 12), i.event.name, JSON.stringify(i.event.value).slice(0, 150))
const std = feed.filter((i) => i.event.type !== 'CUSTOM').map((i) => `${i.cursor}:${i.event.type}${i.event.timestamp ? '@ts' : ''}`)
console.log('standard chunks:', std.join(' '))
const runStarted = feed.find((i) => i.event.type === 'RUN_STARTED')
console.log('RUN_STARTED', JSON.stringify(runStarted?.event).slice(0, 300))
const runFinished = feed.find((i) => i.event.type === 'RUN_FINISHED')
console.log('RUN_FINISHED', JSON.stringify(runFinished?.event).slice(0, 400))

// ---- (1) CM-31: an index entry with parentThreadId.
const now = Date.now()
await sessions.upsert({ threadId: 'child-1', members: [], parentThreadId: 'root-1', createdAt: now, updatedAt: now })
try {
  await host.open(assistant, { threadId: 'child-1' })
  console.log('CM-31: open of a child thread SUCCEEDED')
} catch (error) {
  console.log('CM-31: open of a child thread refused:', error.message)
}
// A thread with Cogwork lineage in metadata, and no parentThreadId, opens.
await sessions.upsert({ threadId: 'delegated-1', members: [], createdAt: now, updatedAt: now, metadata: { cogwork: { lineage: { parent: 'root-1', relation: 'subagent' } } } })
fake.setResponses([{ text: 'Child reply.' }])
const child = await host.open(assistant, { threadId: 'delegated-1' })
await child.send('Do the task')
console.log('CM-31: delegated thread with lineage in metadata ran a turn; entry =', JSON.stringify(await sessions.get({ threadId: 'delegated-1' })).slice(0, 320))
await host.close()

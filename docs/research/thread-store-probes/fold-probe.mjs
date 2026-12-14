// Throwaway probe: fold the real feed of a harness thread with StreamProcessor,
// and compare with the transcript of the thread.
const E = '/Users/taylorsteele/sites/cogwork/packages/engine/node_modules/@tanstack'
const ai = await import(`${E}/ai/dist/esm/index.js`)
const { fakeText } = await import(`${E}/ai/dist/esm/testing.js`)
const H = await import(`${E}/ai-harness/dist/esm/index.js`)
const P = await import(`${E}/ai-persistence/dist/esm/index.js`)

const persistence = P.memoryPersistence()
const fake = fakeText()
let release
const gate = new Promise((resolve) => (release = resolve))
const tool = (name, run) =>
  ai
    .toolDefinition({ name, description: name, inputSchema: { type: 'object', properties: {} } })
    .server(run)
const assistant = H.defineHarness({
  name: 'probe/fold',
  adapter: fake,
  tools: [tool('echo', async () => ({ echoed: 'x' })), tool('slow', async () => (await gate, { ok: true }))],
})
const host = H.createHarnessHost({ persistence, log: { bufferStreamWriteMs: 0 } })
const threadId = 'thread-f'
const session = await host.open(assistant, { threadId })
fake.setResponses([
  { thinking: 'Think.', text: 'Hello there.' },
  { toolCalls: [{ name: 'echo', input: {} }] },
  { text: 'Done.' },
  { toolCalls: [{ name: 'slow', input: {} }] },
  { text: 'After the steer.' },
])
await session.send('Hi')
await session.send('Use the tool')
const third = session.send('Run slow')
await third.receipt
await new Promise((resolve) => setTimeout(resolve, 50))
await session.send('Steer text', { mode: 'steer' }).receipt
release()
await third
await session.whenIdle()

const view = await host.observe(assistant, { threadId })
const controller = new AbortController()
setTimeout(() => controller.abort(), 300)
const feed = []
for await (const entry of view.events({ signal: controller.signal })) feed.push(entry)

// The fold: StreamProcessor for the AG-UI events, and one rule for the user
// message: add it when its input is applied, with the id of the transcript.
const messages = new Map()
const processor = new ai.StreamProcessor()
for (const { event } of feed) {
  if (event.type === 'CUSTOM' && event.name === 'harness.input.accepted' && event.value.message !== undefined) {
    messages.set(event.value.inputId, event.value.message)
  }
  if (event.type === 'CUSTOM' && event.name === 'harness.input.applied' && messages.has(event.value.inputId)) {
    processor.addUserMessage(messages.get(event.value.inputId), `user-${event.value.inputId}`)
    messages.delete(event.value.inputId)
  }
  processor.processChunk(event)
}
const shape = (list) =>
  list.map((message) => [
    message.role,
    message.id.replace(/in-[a-z0-9]+-[a-z0-9]+/, 'in-X').replace(/\d{10,}-[a-z0-9]+/, 'N'),
    message.parts.map((part) => part.type + (part.type === 'text' ? `:${part.content}` : '')).join(' | '),
  ])
const folded = shape(processor.getMessages())
const saved = shape(ai.modelMessagesToUIMessages(await view.transcript()))
console.log('FOLDED FROM THE FEED')
for (const row of folded) console.log(' ', JSON.stringify(row))
console.log('FROM view.transcript() + modelMessagesToUIMessages')
for (const row of saved) console.log(' ', JSON.stringify(row))
console.log('same roles and order:', JSON.stringify(folded.map((row) => row[0])) === JSON.stringify(saved.map((row) => row[0])))
console.log('same message ids:', JSON.stringify(processor.getMessages().map((m) => m.id)) === JSON.stringify(ai.modelMessagesToUIMessages(await view.transcript()).map((m) => m.id)))
console.log('ids folded:', JSON.stringify(processor.getMessages().map((m) => m.id)))
console.log('ids saved :', JSON.stringify(ai.modelMessagesToUIMessages(await view.transcript()).map((m) => m.id)))
await host.close()
process.exit(0)

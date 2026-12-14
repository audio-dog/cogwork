// Throwaway probe: ChatClient of @tanstack/ai-client in plain Node, as a pure viewer.
const D = '/Users/taylorsteele/sites/cogwork/apps/desktop/node_modules/@tanstack'
const { ChatClient } = await import(`${D}/ai-client/dist/esm/index.js`)

function channel() {
  const queue = []
  let wake
  let ended = false
  let failure
  return {
    push: (chunk) => (queue.push({ timestamp: Date.now(), ...chunk }), wake?.()),
    end: () => ((ended = true), wake?.()),
    fail: (error) => ((failure = error), wake?.()),
    async *read(signal) {
      for (;;) {
        while (queue.length > 0) yield queue.shift()
        if (failure) throw failure
        if (ended || signal?.aborted) return
        await new Promise((resolve) => (wake = resolve))
      }
    },
  }
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 30))
const show = (client, label) => {
  const snapshot = client.getSnapshot()
  console.log(
    label,
    JSON.stringify({
      messages: snapshot.messages.map((m) => [m.role, m.id, m.parts.map((p) => p.type + (p.content ? `:${p.content}` : '')).join('|')]),
      status: snapshot.status,
      isLoading: snapshot.isLoading,
      sessionGenerating: snapshot.sessionGenerating,
      connectionStatus: snapshot.connectionStatus,
      isSubscribed: snapshot.isSubscribed,
      hasOlderMessages: snapshot.hasOlderMessages,
      runId: snapshot.runId,
    }),
  )
}

const hydrateCalls = []
function makeClient(feed) {
  let subscribes = 0
  const errors = []
  const client = new ChatClient({
    threadId: 'thread-1',
    persistence: true,
    history: { pageSize: 2 },
    onError: (error) => errors.push(error.message),
    connection: {
      subscribe: (signal) => ((subscribes += 1), feed.read(signal)),
      send: async () => {
        throw new Error('A viewer does not send.')
      },
      hydrate: async (threadId, options) => {
        hydrateCalls.push([threadId, options])
        if (options?.before === 'older-cursor') {
          return {
            messages: [{ id: 'u-0', role: 'user', parts: [{ type: 'text', content: 'Older' }] }],
            activeRun: null,
            interrupts: null,
            page: { truncated: false },
          }
        }
        return {
          messages: [
            { id: 'u-1', role: 'user', parts: [{ type: 'text', content: 'Stored question' }] },
            { id: 'a-1', role: 'assistant', parts: [{ type: 'text', content: 'Stored answer' }] },
          ],
          activeRun: null,
          interrupts: null,
          page: { truncated: true, cursor: 'older-cursor' },
        }
      },
    },
  })
  return { client, errors, subscribes: () => subscribes }
}

const feed = channel()
const { client, errors, subscribes } = makeClient(feed)
let notified = 0
client.subscribeSnapshot(() => (notified += 1))
await tick()
show(client, 'after construction, before attach():')
client.attach()
await tick()
show(client, 'after attach() (hydrate from the server):')
client.subscribe()
await tick()
feed.push({ type: 'RUN_STARTED', runId: 'run-9', threadId: 'thread-1' })
feed.push({ type: 'TEXT_MESSAGE_START', messageId: 'u-2', role: 'user' })
feed.push({ type: 'TEXT_MESSAGE_CONTENT', messageId: 'u-2', delta: 'Sent by another client' })
feed.push({ type: 'TEXT_MESSAGE_END', messageId: 'u-2' })
feed.push({ type: 'TEXT_MESSAGE_START', messageId: 'a-2', role: 'assistant' })
feed.push({ type: 'TEXT_MESSAGE_CONTENT', messageId: 'a-2', delta: 'Live answer' })
await tick()
show(client, 'mid run that this client did not send:')
feed.push({ type: 'TEXT_MESSAGE_END', messageId: 'a-2' })
feed.push({ type: 'RUN_FINISHED', runId: 'run-9', threadId: 'thread-1', finishReason: 'stop' })
await tick()
show(client, 'after RUN_FINISHED:')
await client.loadOlderMessages()
show(client, 'after loadOlderMessages():')
console.log('hydrate calls:', JSON.stringify(hydrateCalls))

feed.end()
await tick()
await tick()
show(client, 'after subscribe() ended:')
console.log('subscribe() calls so far:', subscribes(), '; snapshot notifications:', notified)

const feed2 = channel()
const second = makeClient(feed2)
await tick()
second.client.subscribe()
await tick()
feed2.fail(new Error('socket closed'))
await tick()
await tick()
show(second.client, 'after subscribe() threw:')
console.log('subscribe() calls:', second.subscribes(), '; onError:', JSON.stringify(second.errors))
process.exit(0)

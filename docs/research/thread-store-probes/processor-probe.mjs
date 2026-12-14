// Throwaway probe: StreamProcessor of @tanstack/ai, standalone, with no ChatClient.
const E = '/Users/taylorsteele/sites/cogwork/packages/engine/node_modules/@tanstack'
const { StreamProcessor } = await import(`${E}/ai/dist/esm/index.js`)

let changes = 0
const custom = []
const errors = []
const processor = new StreamProcessor({
  events: {
    onMessagesChange: () => (changes += 1),
    onCustomEvent: (name, value) => custom.push([name, value]),
    onError: (error) => errors.push(error.message),
    onStreamEnd: (message) => console.log('onStreamEnd for', message.id),
  },
})
const now = () => Date.now()
const feed = (chunks) => {
  for (const chunk of chunks) processor.processChunk({ timestamp: now(), ...chunk })
}
const show = (label) => {
  console.log(`\n${label}`)
  for (const message of processor.getMessages()) {
    console.log(
      ' ',
      message.id,
      message.role,
      JSON.stringify(
        message.parts.map((part) => {
          if (part.type === 'text') return ['text', part.content]
          if (part.type === 'thinking') return ['thinking', part.content]
          if (part.type === 'tool-call') return ['tool-call', part.name, part.state, part.arguments, part.output]
          if (part.type === 'tool-result') return ['tool-result', part.toolCallId, part.state, part.content]
          return [part.type]
        }),
      ),
    )
  }
}

// ---- Run 1.
feed([
  { type: 'RUN_STARTED', runId: 'run-1', threadId: 't' },
  { type: 'TEXT_MESSAGE_START', messageId: 'u-1', role: 'user' },
  { type: 'TEXT_MESSAGE_CONTENT', messageId: 'u-1', delta: 'Hello from the user' },
  { type: 'TEXT_MESSAGE_END', messageId: 'u-1' },
  { type: 'REASONING_START', messageId: 'r-1' },
  { type: 'REASONING_MESSAGE_START', messageId: 'r-1', role: 'reasoning' },
  { type: 'REASONING_MESSAGE_CONTENT', messageId: 'r-1', delta: 'Let me think.' },
  { type: 'REASONING_MESSAGE_END', messageId: 'r-1' },
  { type: 'REASONING_END', messageId: 'r-1' },
  { type: 'TEXT_MESSAGE_START', messageId: 'a-1', role: 'assistant' },
  { type: 'TEXT_MESSAGE_CONTENT', messageId: 'a-1', delta: 'One ' },
  { type: 'TEXT_MESSAGE_CONTENT', messageId: 'a-1', delta: 'two ' },
])
const beforeDelta = processor.getMessages()
feed([{ type: 'TEXT_MESSAGE_CONTENT', messageId: 'a-1', delta: 'three.' }])
const afterDelta = processor.getMessages()
console.log(
  'one delta on the assistant message: user message same object =',
  beforeDelta[0] === afterDelta[0],
  '; assistant message same object =',
  beforeDelta[1] === afterDelta[1],
  '; array same object =',
  beforeDelta === afterDelta,
)
feed([
  { type: 'TEXT_MESSAGE_END', messageId: 'a-1' },
  { type: 'TOOL_CALL_START', toolCallId: 'call-1', toolCallName: 'echo', parentMessageId: 'a-1' },
  { type: 'TOOL_CALL_ARGS', toolCallId: 'call-1', delta: '{"text":' },
  { type: 'TOOL_CALL_ARGS', toolCallId: 'call-1', delta: '"x"}' },
  { type: 'TOOL_CALL_END', toolCallId: 'call-1', input: { text: 'x' } },
  { type: 'TOOL_CALL_RESULT', toolCallId: 'call-1', messageId: 'tr-1', content: '{"echoed":"x"}', role: 'tool' },
  { type: 'CUSTOM', name: 'harness.input.accepted', value: { inputId: 'in-1', op: 'prompt', message: 'x' } },
  { type: 'RUN_FINISHED', runId: 'run-1', threadId: 't', finishReason: 'stop' },
])
show('AFTER RUN 1')
const afterRun1 = processor.getMessages()

// ---- Run 2, on the same processor, with no reset between.
feed([
  { type: 'RUN_STARTED', runId: 'run-2', threadId: 't' },
  { type: 'TEXT_MESSAGE_START', messageId: 'u-2', role: 'user' },
  { type: 'TEXT_MESSAGE_CONTENT', messageId: 'u-2', delta: 'Second question' },
  { type: 'TEXT_MESSAGE_END', messageId: 'u-2' },
  { type: 'TEXT_MESSAGE_START', messageId: 'a-2', role: 'assistant' },
  { type: 'TEXT_MESSAGE_CONTENT', messageId: 'a-2', delta: 'Second answer.' },
  { type: 'TEXT_MESSAGE_END', messageId: 'a-2' },
  { type: 'RUN_FINISHED', runId: 'run-2', threadId: 't', finishReason: 'stop' },
])
show('AFTER RUN 2')
const afterRun2 = processor.getMessages()
console.log('message[0] same object before and after run 2 =', afterRun1[0] === afterRun2[0])
console.log(
  'every run-1 message same object after run 2 =',
  afterRun1.every((message, index) => message === afterRun2[index]),
)

// ---- A run that the processor did not see start, then an error.
feed([
  { type: 'TEXT_MESSAGE_CONTENT', messageId: 'a-3', delta: 'Mid-stream text with no start.' },
  { type: 'TOOL_CALL_ARGS', toolCallId: 'call-9', delta: '{"a":1}' },
  { type: 'RUN_ERROR', runId: 'run-3', message: 'Boom', code: 'x' },
])
show('AFTER chunks of a run with no RUN_STARTED / no TEXT_MESSAGE_START, then RUN_ERROR')

// ---- MESSAGES_SNAPSHOT replaces the list.
feed([
  {
    type: 'MESSAGES_SNAPSHOT',
    messages: [
      { id: 'u-1', role: 'user', content: 'Hello from the user' },
      { id: 'a-1', role: 'assistant', content: 'One two three.' },
    ],
  },
])
show('AFTER MESSAGES_SNAPSHOT')
console.log('\nonMessagesChange calls:', changes, '; onCustomEvent:', JSON.stringify(custom), '; onError:', JSON.stringify(errors))
console.log('toModelMessages roles:', JSON.stringify(processor.toModelMessages().map((m) => m.role)))

// PROTOTYPE, not for a pull request. It runs each case of `real-claude.mjs`
// and writes the full output to `out/<name>.log`. It prints one line for
// each case.
//
//   node run-all.mjs            the patched packages that Cogwork installs
//   NO_PATCH=<folder> node run-all.mjs
//                               the published packages in <folder>, with no
//                               patch: only the cases that need no live turn
import { spawn } from 'node:child_process'
import { createWriteStream, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
mkdirSync(join(here, 'out'), { recursive: true })
const noPatch = process.env.NO_PATCH

/** Each row: the name of the log, the case, and the environment. */
const all = [
  ['bash', 'bash'],
  ['bash-wake-via-send', 'bash', { WAKE_VIA: 'send' }],
  ['subagent', 'subagent'],
  ['monitor', 'monitor'],
  ['list-stop', 'list-stop'],
  ['mark', 'mark'],
  ['process-ends-kill', 'process-ends', { HOW: 'kill' }],
  ['process-ends-term', 'process-ends', { HOW: 'term' }],
  ['process-ends-close', 'process-ends', { HOW: 'close' }],
  ['stop-with-steer', 'stop-with-steer', {}, 'live turn'],
  ['stop-after-steer', 'stop-after-steer', {}, 'live turn'],
  ['notice-in-turn', 'notice-in-turn'],
  ['wake-message', 'wake-message'],
  ['wake-message-via-send', 'wake-message', { WAKE_VIA: 'send' }],
  ['wake-queue', 'wake-queue'],
  ['message', 'message'],
  ['stop-all', 'stop-all'],
  ['stop-all-interrupt-only', 'stop-all', { STOP_ITEMS: '0' }],
  ['set-mode', 'set-mode', {}, 'live turn'],
  ['subagent-request', 'subagent-request', {}, 'live turn'],
]
const rows = all.filter(([, , , needs]) => !(noPatch && needs === 'live turn'))

function run([name, which, env = {}]) {
  const log = join(here, 'out', `${noPatch ? 'no-patch-' : ''}${name}.log`)
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(here, 'real-claude.mjs'), which], {
      cwd: here,
      env: {
        ...process.env,
        ...env,
        ...(noPatch ? { PACKAGES_FROM: noPatch } : {}),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const out = createWriteStream(log)
    let last = ''
    const take = (chunk) => {
      out.write(chunk)
      const result = /RESULT [A-Z]+: .*/.exec(String(chunk))
      if (result) last = result[0]
    }
    child.stdout.on('data', take)
    child.stderr.on('data', take)
    child.on('exit', (code) => {
      out.end()
      console.log(`${name.padEnd(26)} exit ${code}  ${last}`)
      done(code)
    })
  })
}

// The cases with the same case name share the text of their commands, and
// each one looks for those OS processes: they run one after the other.
const groups = new Map()
for (const row of rows) {
  const group = groups.get(row[1]) ?? []
  group.push(row)
  groups.set(row[1], group)
}
const codes = await Promise.all(
  [...groups.values()].map(async (group) => {
    const results = []
    for (const row of group) results.push(await run(row))
    return results
  }),
)
process.exit(codes.flat().every((code) => code === 0) ? 0 : 1)

/**
 * The update flow and the app's own notices, end to end: `npm run build`, then
 * `node scripts/update-test.mjs [folder for pictures]`. A throwaway copy of the built app against a
 * feed on 127.0.0.1; nothing is installed, shown on screen or written outside a temp folder.
 */
import { createHash, randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'steamradar-update-'))
const shots = process.argv[2] ? path.resolve(process.argv[2]) : ''
if (shots) fs.mkdirSync(shots, { recursive: true })

const setup = randomBytes(1024 * 1024)
let mode = 'fail'
let downloads = 0
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname === '/mode') {
    mode = url.search.slice(1)
    return res.end()
  }
  if (mode === 'down') return res.writeHead(503).end()
  if (url.pathname === '/latest') {
    return res.writeHead(200, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        tag_name: 'v9.9.9',
        body: '## Changed\n\n- **Scans are faster** and use less memory.',
        assets: [
          {
            name: 'SteamRadar-9.9.9-setup.exe',
            browser_download_url: FEED + 'setup.exe',
            size: setup.length,
            digest: 'sha256:' + createHash('sha256').update(setup).digest('hex')
          }
        ]
      })
    )
  }
  if (url.pathname === '/setup.exe') {
    downloads++
    if (mode === 'fail') return res.writeHead(500).end()
    return res.writeHead(200, { 'content-length': setup.length }).end(mode === 'badsum' ? Buffer.alloc(setup.length) : setup)
  }
  res.writeHead(404).end()
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const FEED = `http://127.0.0.1:${server.address().port}/`

const dir = (...p) => {
  const d = path.join(root, ...p)
  fs.mkdirSync(d, { recursive: true })
  return d
}
const data = dir('appdata', 'ProtagonistLabs', 'SteamRadar')
dir('temp')
const { version } = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'))
fs.writeFileSync(path.join(data, 'last-seen-version'), version)
fs.writeFileSync(path.join(data, 'catalog.json'), JSON.stringify({ updatedAt: new Date().toISOString(), currency: '€', deals: [] }))
// A first Epic check only takes note; with one behind it, a new free game is announced.
fs.writeFileSync(path.join(data, 'epic.json'), JSON.stringify({ updatedAt: new Date().toISOString(), games: [], notified: {} }))
fs.writeFileSync(path.join(dir('app'), 'package.json'), JSON.stringify({ name: 'steamradar-update-test', version, main: 'main.cjs' }))
fs.copyFileSync(path.join(repo, 'scripts', 'update-test-app.cjs'), path.join(root, 'app', 'main.cjs'))

const logFile = path.join(root, 'log.txt')
const setups = () => {
  try {
    return fs.readdirSync(path.join(root, 'temp', 'ProtagonistLabs', 'SteamRadar'))
  } catch {
    return []
  }
}
let failures = 0
const check = (label, ok) => {
  console.log((ok ? 'ok    ' : 'FAIL  ') + label)
  if (!ok) failures++
}

async function phase(name, hidden = false) {
  fs.writeFileSync(path.join(data, 'config.json'), JSON.stringify({ startMinimized: hidden, autoStart: false, backdrop: false }))
  fs.writeFileSync(logFile, '')
  const before = downloads
  const child = spawn(path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe'), [path.join(root, 'app'), ...(hidden ? ['--hidden'] : [])], {
    stdio: 'ignore',
    env: {
      ...process.env,
      APPDATA: path.join(root, 'appdata'),
      LOCALAPPDATA: path.join(root, 'local'),
      SR_TEST: root,
      SR_REPO: repo,
      PHASE: name,
      SHOTS: shots,
      FEED
    }
  })
  const timer = setTimeout(() => child.kill(), 120_000)
  await new Promise((r) => child.on('exit', r))
  clearTimeout(timer)
  const lines = fs.readFileSync(logFile, 'utf8').trim().split('\n')
  console.log('--- ' + name, 'downloads: ' + (downloads - before))
  console.log(lines.join('\n'))
  check(name + ': nothing on screen, no error', lines.includes('ON-SCREEN 0') || (name === 'uac-yes' && !lines.some((l) => l.startsWith('ERROR'))))
  const states = Object.fromEntries(
    lines.filter((l) => l.startsWith('STATE ')).map((l) => [l.split(' ')[1], JSON.parse(l.slice(l.indexOf('{')))])
  )
  return { lines, states, downloads: downloads - before }
}

const said = (r, key) => r.lines.find((l) => l.startsWith(key + ' '))?.slice(key.length + 1) ?? ''
const none = (s) => s?.notices.length === 0
const ran = (r) => r.lines.some((l) => l.startsWith('RUN'))
const entry = 'Install version 9.9.9'
const ready = 'SteamRadar 9.9.9 is ready'

mode = 'down'
let r = await phase('deals', true)
let s = r.states
check('deal alerts: our own cards', s.deals?.notices.length === 2 && s.deals.notices[0].startsWith('Free on Epic'))
check('a click opens the store page and takes the card away', r.lines.some((l) => l.startsWith('OPEN https://')) && s['after-click']?.notices.length === 1)
check('a deal card leaves after ~20 s', none(s['after-20s']))

for (const bad of ['fail', 'badsum']) {
  mode = bad
  r = await phase('silent', true)
  s = r.states
  check(`${bad === 'fail' ? 'failed download' : 'wrong checksum'}: silent, nothing offered or kept`, none(s.silent) && s.silent.tray === '' && setups().length === 0 && !ran(r))
}

mode = 'good'
r = await phase('first')
s = r.states
check('retried at the next start: the bar shows, no floating notice', r.downloads === 1 && none(s.downloaded) && s.downloaded.bar.includes('Version 9.9.9 is ready') && s.downloaded.bar.includes('Scans are faster'))
check('...in the tray too', s.downloaded?.tray === entry)
check('second check: no second download', r.downloads === 1 && s['second-check']?.tray === entry)
check('Later: one small entry', s.later?.bar === entry)
check('offline afterwards: still offered', s.offline?.bar === entry && s.offline.tray === entry)
check('our own question, focus on Cancel', said(r, 'CONFIRM').includes('focus: Cancel') && said(r, 'CONFIRM-CLOSED') === 'true')
check('nothing run by itself', !ran(r))

mode = 'good'
r = await phase('tamper', true)
s = r.states
check('restart, hidden: the file is reused, nothing floats, the tray offers it', none(s.restart) && s.restart.tray === entry)
check('file changed after the download: not run', !ran(r))
check('...downloaded again, nothing floats', r.downloads === 1 && said(r, 'FILE-SIZE') === String(setup.length) && none(s['after-tamper']) && s['after-tamper'].tray === entry)
check('...and the bar says why when the window opens', s['window-after-tamper']?.bar.includes('had changed'))

r = await phase('uac-no', true)
s = r.states
check('next start: the file is reused, nothing floats', r.downloads === 0 && none(s['second-start']) && s['second-start'].tray === entry)
check('No to UAC: nothing floats, still offered', ran(r) && none(s['after-no']) && s['after-no'].tray === entry)
check('...and the bar says it when the window opens', s['window-after-no']?.bar.includes('Update not installed') && s['window-after-no'].bar.includes('Install and restart'))

r = await phase('uac-yes')
check('Install and restart: the verified setup is run and the app quits', r.lines.includes('RUN SteamRadar-9.9.9-setup.exe') && r.lines.includes('QUIT') && !r.lines.includes('STILL-RUNNING'))

await phase('whats-new')

fs.rmSync(path.join(root, 'temp', 'ProtagonistLabs'), { recursive: true, force: true })
mode = 'fail'
r = await phase('by-hand')
check('a download asked for by hand that fails is said in the bar', none(r.states['by-hand']) && r.states['by-hand'].bar.includes("couldn't be downloaded"))

server.close()
try {
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
} catch (err) {
  console.log('left behind: ' + root + ' (' + err.code + ')')
}
console.log('\nfailures: ' + failures)
process.exit(failures ? 1 : 0)

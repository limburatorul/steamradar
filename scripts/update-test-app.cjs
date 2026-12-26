/**
 * The app under test for update-test.mjs: the built SteamRadar on a throwaway profile. GitHub is a
 * server on 127.0.0.1, the stores answer from here, the installer is never started and no window
 * reaches the screen.
 */
const { app, BrowserWindow, Tray, nativeImage, shell } = require('electron')
const cp = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { EventEmitter } = require('node:events')
const { syncBuiltinESMExports } = require('node:module')
const { pathToFileURL } = require('node:url')

const { SR_TEST: root, SR_REPO: repo, PHASE, SHOTS, FEED } = process.env
const log = (...a) => fs.appendFileSync(path.join(root, 'log.txt'), a.join(' ') + '\n')

app.setPath('appData', path.join(root, 'appdata'))
app.setPath('userData', path.join(root, 'appdata', 'ProtagonistLabs', 'SteamRadar'))
app.setPath('temp', path.join(root, 'temp'))
Object.defineProperty(app, 'isPackaged', { get: () => true })
app.setLoginItemSettings = () => {}
app.setAppUserModelId = () => {}
if (!app.getPath('userData').startsWith(root) || !app.getPath('temp').startsWith(root)) app.exit(2)
shell.openExternal = async (url) => log('OPEN', url)

// Nothing on the screen of whoever is at this PC: windows are never shown, only remembered as shown.
const proto = BrowserWindow.prototype
const onScreen = proto.isVisible
const shown = new WeakSet()
proto.show = proto.showInactive = function () { shown.add(this) }
proto.hide = function () { shown.delete(this) }
proto.isVisible = function () { return shown.has(this) }
proto.isMinimized = () => false
proto.focus = proto.moveTop = proto.restore = () => {}
nativeImage.createFromBuffer = () => nativeImage.createEmpty()

let menu = null
const setMenu = Tray.prototype.setContextMenu
Tray.prototype.setContextMenu = function (m) { menu = m; setMenu.call(this, m) }

const execFile = cp.execFile
cp.execFile = function (file, args, options, done) {
  if (!Array.isArray(args) || !args.join(' ').includes('RunAs')) return execFile.apply(this, arguments)
  log('RUN', path.basename(options.env.STEAMRADAR_SETUP))
  setImmediate(done, PHASE === 'uac-no' ? new Error('refused') : null)
}
// The "is it a good moment" question, answered without PowerShell and without its sound.
const spawn = cp.spawn
cp.spawn = function (file, args) {
  if (!Array.isArray(args) || !args.includes('-EncodedCommand')) return spawn.apply(this, arguments)
  const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter() })
  setTimeout(() => child.stdout.emit('data', 'ok'), 50)
  return child
}
syncBuiltinESMExports()
app.on('will-quit', () => log('QUIT'))

const day = 86_400_000
const epicGame = (id, title) => ({
  id, title, offerType: 'BASE_GAME', price: { totalPrice: { originalPrice: 1999, fmtPrice: { originalPrice: '19.99 €' } } },
  promotions: { promotionalOffers: [{ promotionalOffers: [{ startDate: new Date(Date.now() - day).toISOString(), endDate: new Date(Date.now() + 5 * day).toISOString(), discountSetting: { discountPercentage: 0 } }] }] }
})
const realFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = String(input)
  if (url.startsWith(FEED)) return realFetch(input, init)
  if (url.startsWith('https://api.github.com/')) return realFetch(FEED + 'latest', init)
  if (PHASE === 'deals' && url.includes('epicgames.com')) {
    return Response.json({ data: { Catalog: { searchStore: { elements: [epicGame('a', 'Lantern Harbour'), epicGame('b', 'A Very Long Game Name: The Definitive Anniversary Edition')] } } } })
  }
  if (PHASE === 'deals' && url.includes('steampowered.com')) return Response.json({ success: 1, total_count: 0, results_html: '', response: { metadata: { total_matching_records: 0, count: 0 }, store_items: [] } })
  if (PHASE === 'deals' && url.includes('gog.com')) return Response.json({ products: [], pages: 0, productCount: 0 })
  return new Response('', { status: 503 })
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const windows = (part) => BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes(part))
const main = () => windows('index.html')[0]
const js = (win, code) => win.webContents.executeJavaScript(code)
const noticeTitles = () => Promise.all(windows('notice.html').map((w) => js(w, 'document.getElementById("title").textContent')))
const click = (win, label) => js(win, `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)}).click()`)
const nav = (label) => js(main(), `[...document.querySelectorAll('.nav-item')].find(b => b.textContent.startsWith(${JSON.stringify(label)})).click()`)
const bar = async () => (main() ? js(main(), `(document.querySelector('.update-bar')?.innerText ?? '').replace(/\\n+/g, ' / ')`) : '')
const item = (start) => menu.items.find((i) => i.label.startsWith(start))
const labels = () => menu.items.map((i) => i.label).filter((l) => /^Install/.test(l)).join('|')
const feed = (mode) => realFetch(FEED + 'mode?' + mode)
const state = async (name) => log('STATE', name, JSON.stringify({ notices: await noticeTitles(), tray: labels(), bar: await bar() }))
async function shot(win, name) {
  if (!SHOTS) return
  await win.webContents.insertCSS('*, *::before, *::after { transition: none !important; animation: none !important }')
  await sleep(600)
  const picture = await win.webContents.capturePage(undefined, { stayHidden: true })
  fs.writeFileSync(path.join(SHOTS, name + '.png'), picture.toPNG())
}

async function run() {
  await app.whenReady()
  await import(pathToFileURL(path.join(repo, 'out', 'main', 'index.js')).href)
  await sleep(3000)

  if (PHASE === 'deals') {
    item('Check free games only').click()
    await sleep(6000)
    await state('deals')
    const cards = windows('notice.html')
    if (cards.length) {
      await shot(cards[0], 'notice-deal')
      await shot(cards[cards.length - 1], 'notice-deal-long')
      await js(cards[0], `document.getElementById('body').click()`)
      await sleep(500)
      await state('after-click')
      await sleep(22000)
      await state('after-20s')
    }
    return
  }
  // The first automatic check comes 8 s after start.
  await sleep(9000)

  if (PHASE === 'silent') {
    await state('silent')
  }
  if (PHASE === 'first') {
    await state('downloaded')
    main().setContentSize(1280, 800)
    await shot(main(), 'sidebar-update-bar')
    main().setContentSize(1000, 640)
    await shot(main(), 'sidebar-update-bar-smallest')
    main().setContentSize(1280, 800)
    await nav('Settings')
    await sleep(500)
    await click(main(), 'Check for updates')
    await sleep(3000)
    await state('second-check')
    await js(main(), `[...document.querySelectorAll('.card h2')].find(h => h.textContent === 'Updates').scrollIntoView()`)
    await shot(main(), 'settings-updates')
    await click(main(), 'Later')
    await sleep(800)
    await state('later')
    await shot(main(), 'sidebar-update-folded')
    await feed('down')
    await click(main(), 'Check for updates')
    await sleep(2000)
    await state('offline')
    await click(main(), 'Clear price history')
    await sleep(500)
    log('CONFIRM', await js(main(), `(() => { const d = document.querySelector('dialog.confirm'); return d?.open ? d.innerText.replace(/\\n+/g, ' / ') + ' | focus: ' + document.activeElement.textContent : '' })()`))
    await shot(main(), 'confirm-clear-history')
    await click(main(), 'Cancel')
    await sleep(300)
    log('CONFIRM-CLOSED', String(await js(main(), `!document.querySelector('dialog.confirm')`)))
    main().setContentSize(1000, 640)
    await shot(main(), 'sidebar-smallest-window')
  }
  if (PHASE === 'tamper') {
    await state('restart')
    const dir = path.join(root, 'temp', 'ProtagonistLabs', 'SteamRadar')
    const exe = path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith('.exe')))
    fs.appendFileSync(exe, 'x')
    item('Install version').click()
    await sleep(4000)
    log('FILE-SIZE', String(fs.statSync(exe).size))
    await state('after-tamper')
    item('Open SteamRadar').click()
    await sleep(2500)
    await state('window-after-tamper')
  }
  if (PHASE === 'uac-no') {
    await state('second-start')
    item('Install version').click()
    await sleep(1500)
    await state('after-no')
    item('Open SteamRadar').click()
    await sleep(2500)
    await state('window-after-no')
    main().setContentSize(1280, 800)
    await shot(main(), 'sidebar-update-not-installed')
  }
  if (PHASE === 'uac-yes') {
    await click(main(), 'Install and restart')
    await sleep(3000)
    log('STILL-RUNNING')
  }
  if (PHASE === 'whats-new') {
    item('What').click()
    await sleep(3000)
    main().setContentSize(1280, 800)
    await shot(main(), 'whats-new')
  }
  if (PHASE === 'by-hand') {
    await nav('Settings')
    await sleep(500)
    await click(main(), 'Check for updates')
    await sleep(3000)
    await state('by-hand')
    main().setContentSize(1280, 800)
    await shot(main(), 'sidebar-download-failed')
  }
}

run().then(
  () => {
    log('ON-SCREEN', String(BrowserWindow.getAllWindows().filter((w) => onScreen.call(w)).length))
    app.quit()
    setTimeout(() => app.exit(0), 3000)
  },
  (e) => { log('ERROR', e.stack); app.exit(1) }
)

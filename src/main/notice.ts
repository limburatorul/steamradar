import { app, BrowserWindow, screen } from 'electron'
import { spawn } from 'node:child_process'
import path from 'node:path'

/**
 * SteamRadar's own notices, in place of Windows' toasts: small cards above the taskbar that never take
 * the focus, wait while a full-screen game or a presentation runs, and look like the window.
 *
 * The page (renderer/notice.html) has no bridge: it gets its text in the query and answers by changing its hash.
 */
export interface Notice {
  /** A new notice with the same key replaces the old one. */
  key: string
  title: string
  body: string
  /** The first is the default one. `run` is left out for a button that only closes. */
  buttons: { label: string; run?: () => void }[]
  /** A click on the card itself. */
  open?: () => void
  /** Milliseconds on screen; left out, it stays. The pointer over it, or a drag, holds it. */
  life?: number
  /** No notification sound. */
  quiet?: boolean
}

const WIDTH = 392
const GAP = 12

type Shown = { spec: Notice; win: BrowserWindow | null; height: number; up?: boolean; moved?: boolean; timer?: NodeJS.Timeout }
const notices = new Map<string, Shown>()

/**
 * What Windows says about interrupting, and its notification sound when it is a good moment. Its "busy"
 * (2) and "app running" (7) are also said with nothing full screen, so those count only while the front
 * window covers its screen, is not maximized and is not the shell's. Anything that goes wrong answers yes.
 */
function goodMoment(quiet?: boolean): Promise<boolean> {
  // A scan posts several cards at once: one question and one sound for all of them.
  return (asking ??= ask(quiet).finally(() => (asking = null)))
}

let asking: Promise<boolean> | null = null

function ask(quiet?: boolean): Promise<boolean> {
  const script =
    `Add-Type -Namespace S -Name N -MemberDefinition '[DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int s); ` +
    `[DllImport("winmm.dll", CharSet=CharSet.Unicode)] public static extern bool PlaySound(string n, System.IntPtr h, uint f); ` +
    `[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow(); ` +
    `[DllImport("user32.dll")] public static extern System.IntPtr GetShellWindow(); ` +
    `[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint p); ` +
    `[DllImport("user32.dll")] public static extern bool IsZoomed(System.IntPtr h); ` +
    `[DllImport("user32.dll")] public static extern bool GetWindowRect(System.IntPtr h, int[] r);'; ` +
    `$s = 0; $busy = [S.N]::SHQueryUserNotificationState([ref]$s) -eq 0 -and $s -ne 5; ` +
    `if ($busy -and $s -in 2,7) { Add-Type -AssemblyName System.Windows.Forms; $h = [S.N]::GetForegroundWindow(); ` +
    `$r = New-Object int[] 4; [void][S.N]::GetWindowRect($h, $r); $b = [System.Windows.Forms.Screen]::FromHandle($h).Bounds; ` +
    `$p = [uint32]0; [void][S.N]::GetWindowThreadProcessId($h, [ref]$p); ` +
    `$q = [uint32]0; [void][S.N]::GetWindowThreadProcessId([S.N]::GetShellWindow(), [ref]$q); ` +
    `$busy = $p -ne $q -and -not [S.N]::IsZoomed($h) -and $r[0] -le $b.Left -and $r[1] -le $b.Top -and $r[2] -ge $b.Right -and $r[3] -ge $b.Bottom }; ` +
    // SND_ALIAS | SND_SYSTEM | SND_NODEFAULT, played to the end before the process leaves.
    `if ($busy) { 'busy' } else { 'ok'; [Console]::Out.Flush()` +
    (quiet ? '' : `; [void][S.N]::PlaySound('Notification.Default', [IntPtr]::Zero, 0x210002)`) +
    ` }`
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer)
      resolve(ok)
    }
    const timer = setTimeout(() => done(true), 10_000)
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
    )
    child.stdout?.on('data', (text) => done(!String(text).includes('busy')))
    child.on('error', () => done(true))
    child.on('exit', () => done(true))
  })
}

export function notice(spec: Notice) {
  const old = notices.get(spec.key)
  // The same words again (every settings save re-reports a taken hotkey): leave the one that is there.
  if (old && old.spec.title === spec.title && old.spec.body === spec.body) {
    old.spec = spec
    return
  }
  closeNotice(spec.key)
  const entry: Shown = { spec, win: null, height: 0 }
  notices.set(spec.key, entry)
  void show(entry)
}

export function closeNotice(key: string) {
  const entry = notices.get(key)
  if (!entry) return
  notices.delete(key)
  clearTimeout(entry.timer)
  entry.win?.destroy()
  stack()
}

async function show(entry: Shown) {
  const current = () => notices.get(entry.spec.key) === entry
  while (!(await goodMoment(entry.spec.quiet))) {
    // Once a minute: each look costs a process, and a game may run for hours.
    await new Promise((r) => setTimeout(r, 60_000))
    if (!current()) return
  }
  if (!current()) return

  const win = new BrowserWindow({
    width: WIDTH,
    height: 200,
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    // Out of Alt+Tab and docks, like the launcher.
    type: 'toolbar',
    alwaysOnTop: true,
    title: entry.spec.title,
    backgroundColor: '#1e2024',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  })
  entry.win = win
  win.setMenu(null)
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // Dragged by its title: it stays where it was put, inside the screen.
  win.on('will-move', () => (entry.moved = true))
  win.on('moved', () => {
    const b = win.getBounds()
    const area = screen.getDisplayMatching(b).workArea
    const x = Math.min(Math.max(b.x, area.x), area.x + area.width - b.width)
    const y = Math.min(Math.max(b.y, area.y), area.y + area.height - b.height)
    if (x !== b.x || y !== b.y) win.setPosition(x, y)
  })
  win.on('closed', () => {
    if (!current()) return
    notices.delete(entry.spec.key)
    stack()
  })
  win.webContents.on('did-navigate-in-page', (_e, url) => {
    const index = Number(new URL(url).hash.slice(1))
    // -1 is the card itself, -2 the cross, Escape or the time running out.
    const run = index === -1 ? entry.spec.open : entry.spec.buttons[index]?.run
    if (index === -1 && !run) return
    closeNotice(entry.spec.key)
    run?.()
  })
  const { title, body, buttons } = entry.spec
  const query = { n: JSON.stringify({ title, body, buttons: buttons.map((b) => b.label) }) }
  const dev = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
  if (dev) await win.loadURL(`${dev}/notice.html?${new URLSearchParams(query)}`)
  else await win.loadFile(path.join(__dirname, '../renderer/notice.html'), { query })
  if (win.isDestroyed()) return
  entry.height = Math.ceil(await win.webContents.executeJavaScript('document.getElementById("card").offsetHeight'))
  // More than the screen holds wait their turn.
  while (current() && !fits(entry)) await new Promise((r) => setTimeout(r, 1000))
  if (!current() || win.isDestroyed()) return
  entry.up = true
  stack()
  win.showInactive()
  win.moveTop()
  if (entry.spec.life) expire(entry, entry.spec.life)
}

function expire(entry: Shown, after: number) {
  entry.timer = setTimeout(() => {
    const win = entry.win
    if (!win || win.isDestroyed()) return
    const at = screen.getCursorScreenPoint()
    const b = win.getBounds()
    // The pointer is on it, or dragging it: look again shortly.
    if (at.x >= b.x && at.x < b.x + b.width && at.y >= b.y && at.y < b.y + b.height) expire(entry, 2000)
    else closeNotice(entry.spec.key)
  }, after)
}

function fits(entry: Shown): boolean {
  const taken = [...notices.values()].reduce((sum, n) => sum + (n.up && !n.moved ? n.height + GAP : 0), GAP)
  return taken + entry.height + GAP <= screen.getPrimaryDisplay().workArea.height
}

/** Bottom right of the primary screen, where Windows puts its own, newest on top. */
function stack() {
  const area = screen.getPrimaryDisplay().workArea
  let bottom = area.y + area.height - GAP
  for (const { win, height, up, moved } of notices.values()) {
    if (!win || win.isDestroyed() || !up || moved) continue
    bottom -= height
    win.setBounds({ x: area.x + area.width - WIDTH - GAP, y: Math.max(area.y, bottom), width: WIDTH, height })
    bottom -= GAP
  }
}

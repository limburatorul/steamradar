import { app } from 'electron'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import type { UpdateInfo, UpdateState } from '../shared/types'
import { checksumOk } from './checksum'
import { dataRoot } from './config'
import { noteHidden } from './startHidden'

/**
 * Auto-actualizare prin instalator, dupa tiparul din File Labs (verificarea
 * SHA-256):
 *
 *  - cum gaseste o versiune noua, descarc singur `SteamRadar-<ver>-setup.exe` in
 *    %TEMP%\ProtagonistLabs\SteamRadar, ca `.part` pana cand marimea si SHA-256-ul
 *    publicat de GitHub se potrivesc; le verific iar chiar inainte sa-l rulez.
 *    Instalarea porneste doar cand omul apasa.
 *  - de la 0.9.0 instalatorul e per-masina (Program Files\ProtagonistLabs\SteamRadar)
 *    si cere drepturi de administrator. Pornit cu CreateProcess (spawn, sau `call`
 *    dintr-un .cmd) da eroarea 740, deci il pornesc prin ShellExecute
 *    (`Start-Process -Verb RunAs`) si Windows cere UAC. Ies abia dupa ce a pornit;
 *    instalatorul inchide ce a mai ramas si, cu `--force-run`, porneste aplicatia
 *    la loc ca userul obisnuit. Daca omul refuza UAC, aplicatia merge mai departe
 *    si spune ca actualizarea nu s-a instalat.
 *  - silentios doar cand e deja instalata. Varianta portabila ruleaza din
 *    %TEMP%\<random>\, deci n-are un folder de instalare de refolosit: ea primeste
 *    o singura data instalatorul vizibil, iar datele ei se copiaza inainte in
 *    %APPDATA%, ca istoricul sa nu se piarda.
 */

const UPDATE_REPO = 'limburatorul/steamradar'
/** Ce cauta actualizarea: instalatorul. Portabilul ramane in release doar pentru versiunile vechi. */
const SETUP_PATTERN = /^SteamRadar-(\d+\.\d+\.\d+)-setup\.exe$/i
const PORTABLE_PATTERN = /^SteamRadar-(\d+\.\d+\.\d+)-portabil\.exe$/i

const USER_AGENT = 'SteamRadar-Updater'

interface GitHubRelease {
  tag_name?: string
  body?: string
  draft?: boolean
  prerelease?: boolean
  assets?: Array<{ name?: string; browser_download_url?: string; size?: number; digest?: string }>
}

/** Folderul in care sta .exe-ul portabil, sau null cand rulam instalata. */
export function portableDir(): string | null {
  const dir = process.env.PORTABLE_EXECUTABLE_DIR
  return dir && dir.trim() ? dir : null
}

/** Compara `1.10.0` cu `1.9.0` numeric, nu alfabetic. */
function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0)
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0)
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0)
  }
  return 0
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/vnd.github+json' },
      signal: controller.signal
    })
  } finally {
    clearTimeout(timer)
  }
}

/** Primul rand al notelor de release, pentru bara de actualizare. */
function firstLine(body: string | undefined): string {
  const lines = (body ?? '').split('\n').filter((l) => !l.startsWith('#'))
  const line = lines.map((l) => l.replace(/^[-*\s]+/, '').replace(/\*\*/g, '').trim()).find(Boolean) ?? ''
  return line.length > 160 ? `${line.slice(0, 157).trimEnd()}...` : line
}

/**
 * Versiunea gasita de ultima verificare din acest proces. Descarcarea foloseste
 * doar adresa si digest-ul de aici, nu ce trimite renderer-ul.
 */
let offered: Release | null = null
let offeredNotes = ''

export async function checkForUpdate(): Promise<UpdateInfo> {
  const currentVersion = app.getVersion()

  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`,
      15_000
    )
    if (!res.ok) return { available: false, currentVersion, error: `GitHub returned ${res.status}` }

    const release = (await res.json()) as GitHubRelease
    if (release.draft || release.prerelease) return { available: false, currentVersion }

    const latestVersion = (release.tag_name ?? '').replace(/^v/i, '')
    if (!latestVersion) return { available: false, currentVersion, error: 'release has no version' }
    if (compareVersions(latestVersion, currentVersion) <= 0) {
      return { available: false, currentVersion, latestVersion }
    }

    const asset = (release.assets ?? []).find((a) => a.name && SETUP_PATTERN.test(a.name))
    if (!asset?.browser_download_url) {
      return { available: false, currentVersion, latestVersion, error: 'release has no installer' }
    }
    // fara SHA-256 publicat nu avem cu ce verifica instalatorul: nu-l oferim
    if (!asset.digest) {
      return { available: false, currentVersion, latestVersion, error: 'release has no checksum' }
    }
    offered = { version: latestVersion, url: asset.browser_download_url, size: asset.size, digest: asset.digest }
    offeredNotes = firstLine(release.body)

    return {
      available: true,
      currentVersion,
      latestVersion,
      notes: release.body?.slice(0, 4000),
      downloadUrl: asset.browser_download_url,
      sizeBytes: asset.size,
      digest: asset.digest
    }
  } catch (err) {
    return {
      available: false,
      currentVersion,
      error: err instanceof Error ? err.message : 'update check failed'
    }
  }
}

/** La trecerea de la portabil: datele de langa exe merg in %APPDATA%, o singura data. */
async function migratePortableData(): Promise<void> {
  const from = dataRoot()
  const to = app.getPath('userData')
  if (from === to) return
  const exists = (f: string): Promise<boolean> =>
    fs.access(f).then(
      () => true,
      () => false
    )
  if (await exists(path.join(to, 'config.json'))) return
  await fs.mkdir(to, { recursive: true })
  for (const name of await fs.readdir(from).catch(() => [])) {
    if (name.endsWith('.json')) await fs.copyFile(path.join(from, name), path.join(to, name))
  }
}

/**
 * Porneste instalatorul prin ShellExecute, cu UAC. True cand a pornit, false cand
 * omul a refuzat sau n-a putut porni. Calea merge prin mediu, nu in comanda, ca
 * un apostrof din numele userului sa n-o rupa. Silentios: fara /D= (calea vine din
 * registry), iar `--force-run` porneste aplicatia la loc. Cel vizibil (portabilul)
 * are propriul "Run SteamRadar" la final.
 */
function startInstaller(installer: string, silent: boolean): Promise<boolean> {
  const args = silent ? " -ArgumentList '/S','--updated','--force-run'" : ''
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `try { Start-Process -FilePath $env:STEAMRADAR_SETUP${args} -Verb RunAs; exit 0 } catch { exit 1 }`
      ],
      { env: { ...process.env, STEAMRADAR_SETUP: installer }, windowsHide: true },
      (err) => resolve(!err)
    )
  })
}

/* ---------------------------------------- descarcare, apoi instalare la cerere */

interface Release {
  version: string
  url: string
  size?: number
  digest: string
}

const NOT_DOWNLOADED = "The update couldn't be downloaded. Try again later."

/** Setup-ul verificat, care asteapta apasarea pe Install. */
let ready: Release | null = null
let fetching: { release: Release; done: Promise<boolean> } | null = null
let laterVersion = ''
let problem = ''
/** O descarcare ceruta de om isi arata procentul; cea automata tace. */
let manual = false
let percent: number | undefined
let listener: (state: UpdateState) => void = () => undefined

let mainWindow: () => Electron.BrowserWindow | null = () => null

export function watchWindow(fn: () => Electron.BrowserWindow | null): void {
  mainWindow = fn
}

export function onUpdateChange(cb: (state: UpdateState) => void): void {
  listener = cb
}

export function updateState(): UpdateState {
  const release = ready ?? offered
  return {
    version: release?.version,
    notes: offeredNotes,
    ready: ready !== null,
    later: ready !== null && ready.version === laterVersion,
    percent: manual ? percent : undefined,
    problem: problem || undefined
  }
}

const publish = (): void => listener(updateState())

export function later(): void {
  laterVersion = ready?.version ?? ''
  problem = ''
  publish()
}

/** Nu in %APPDATA%: folderul ala il copiaza Backup Labs. */
const updateDir = (): string => path.join(app.getPath('temp'), 'ProtagonistLabs', 'SteamRadar')
const setupPath = (version: string): string => path.join(updateDir(), `SteamRadar-${version}-setup.exe`)

/** Marimea si SHA-256-ul publicate, citite din fisierul de pe disc. */
async function intact(release: Release): Promise<boolean> {
  const data = await fs.readFile(setupPath(release.version)).catch(() => null)
  return data !== null && (!release.size || data.length === release.size) && checksumOk(data, release.digest)
}

async function download(release: Release): Promise<boolean> {
  const target = setupPath(release.version)
  const part = `${target}.part`
  if (await intact(release)) return true
  try {
    await fs.mkdir(updateDir(), { recursive: true })
    // setup-urile altor versiuni, si cel stricat al acesteia, pleaca
    for (const name of await fs.readdir(updateDir())) {
      await fs.rm(path.join(updateDir(), name), { force: true }).catch(() => undefined)
    }
    const res = await fetchWithTimeout(release.url, 300_000)
    if (!res.ok || !res.body) throw new Error(`download returned ${res.status}`)

    const total = Number(res.headers.get('content-length')) || release.size
    const reader = res.body.getReader()
    const hash = createHash('sha256')
    const file = await fs.open(part, 'w')
    let received = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        await file.write(value)
        hash.update(value)
        received += value.byteLength
        const now = total ? Math.round((received / total) * 100) : undefined
        if (now !== percent) {
          percent = now
          if (manual) publish()
        }
      }
    } finally {
      await file.close()
    }

    // marimea prinde descarcarile trunchiate, SHA-256 restul: fisierul asta e pe
    // cale sa fie rulat ca instalator
    if (release.size && received !== release.size) {
      throw new Error(`incomplete file: ${received} of ${release.size} bytes`)
    }
    if (`sha256:${hash.digest('hex')}` !== release.digest.toLowerCase()) {
      throw new Error("the download doesn't match the checksum GitHub published for it")
    }

    await fs.rename(part, target)
    return true
  } catch (err) {
    console.error('[update]', err instanceof Error ? err.message : err)
    await fs.rm(part, { force: true }).catch(() => undefined)
    return false
  }
}

/**
 * Descarca versiunea gasita de ultima verificare (o singura descarcare odata; o
 * verificare si un clic care se suprapun o primesc pe aceeasi). `byHand` arata
 * progresul si spune ce n-a mers; descarcarea automata tace si reincearca data viitoare.
 */
export async function fetchUpdate(byHand = false): Promise<boolean> {
  const release = offered
  if (!release || !app.isPackaged) return false
  manual ||= byHand
  if (!fetching) {
    percent = 0
    fetching = { release, done: download(release) }
  }
  const job = fetching
  if (manual) publish()
  const ok = await job.done
  if (fetching !== job) return ok
  fetching = null
  const asked = manual
  manual = false
  if (ok) ready = job.release
  else if (ready?.version === job.release.version) ready = null
  // doar descarcarea ceruta de om spune ca n-a mers
  if (ok && problem === NOT_DOWNLOADED) problem = ''
  else if (!ok && asked) problem = NOT_DOWNLOADED
  publish()
  return ok
}

/**
 * Verifica iar fisierul si il porneste, apoi inchide aplicatia. Nu sterge nimic
 * din ea: instalatorul inlocuieste fisierele pe loc. Intoarce ce n-a mers.
 */
export async function installUpdate(): Promise<string | null> {
  const release = ready
  if (!release) return null
  problem = ''
  // inca o data chiar inainte de rulare: a putut sta zile intr-un folder in care scriu si altii
  if (!(await intact(release))) {
    await fs.rm(setupPath(release.version), { force: true }).catch(() => undefined)
    ready = null
    problem = 'The downloaded file had changed, so SteamRadar did not run it.'
    publish()
    void fetchUpdate()
    return problem
  }
  const portable = portableDir() !== null
  if (portable) await migratePortableData()
  publish()
  if (!(await startInstaller(setupPath(release.version), !portable))) {
    problem = 'Windows did not get permission to install it. SteamRadar keeps running.'
    publish()
    return problem
  }
  noteHidden(app.getPath('userData'), release.version, mainWindow())
  setTimeout(() => app.quit(), 800)
  return null
}

/**
 * Sterge executabilele portabile mai vechi ramase langa cel curent (de la
 * actualizarile facute de versiunile dinainte de instalator).
 *
 * Ruleaza de trei ori: imediat, apoi la 5 si 20 de secunde. Procesul inlocuit
 * poate tine inca lock pe fisierul lui in momentul pornirii noastre, iar o
 * singura incercare esueaza tacut - exact bug-ul prins in Game Browser.
 */
export function cleanupOldExecutables(): void {
  const dir = portableDir()
  if (!dir) return
  const current = app.getVersion()

  const sweep = async (): Promise<void> => {
    try {
      for (const name of await fs.readdir(dir)) {
        const match = name.match(PORTABLE_PATTERN)
        if (!match) continue
        if (compareVersions(match[1], current) >= 0) continue
        await fs.unlink(path.join(dir, name)).catch(() => undefined)
      }
    } catch {
      // folderul poate fi indisponibil momentan; reincercarile acopera cazul
    }
  }

  void sweep()
  void delay(5_000).then(sweep)
  void delay(20_000).then(sweep)
}

/* ------------------------------------------------------ verificare periodica */

let updateTimer: NodeJS.Timeout | null = null

/** Verifica si, cand exista o versiune mai noua, o descarca fara sa intrebe. */
export async function announceUpdate(): Promise<void> {
  if ((await checkForUpdate()).available) await fetchUpdate()
}

/**
 * Reverificare periodica (implicit la 60 de minute), nu doar la pornire: aplicatia sta zile intregi in
 * tray, deci o verificare facuta doar la boot ar insemna sa afli de o versiune
 * noua abia la urmatoarea repornire a calculatorului.
 */
export function scheduleUpdateChecks(minutes: number): void {
  if (updateTimer) clearInterval(updateTimer)
  updateTimer = null
  if (!minutes || minutes <= 0 || !app.isPackaged) return
  updateTimer = setInterval(() => void announceUpdate(), Math.max(15, minutes) * 60_000)
}

export function stopUpdateChecks(): void {
  if (updateTimer) clearInterval(updateTimer)
  updateTimer = null
}

export { UPDATE_REPO }

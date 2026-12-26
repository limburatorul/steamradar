import { app, Menu, nativeImage, Tray } from 'electron'
import { ICON_TRAY } from './icon'
import { isScanning, scanFree, scanFull } from './scanner'
import { tierOf } from './diff'
import { getCatalog, getEpicLive } from './store'
import { loadConfig } from './config'
import { installUpdate, updateState } from './updater'

/**
 * Aplicatia isi are rostul cand ruleaza in fundal, deci traieste in tray:
 * fereastra inchisa nu inseamna proces oprit, ci doar fereastra ascunsa.
 * Iesirea reala se face din meniul de aici sau din setari.
 */

let tray: Tray | null = null
let quitting = false

export function isQuitting(): boolean {
  return quitting
}

export function beginQuit(): void {
  quitting = true
}

export function createTray(showWindow: () => void, openWhatsNew: () => void): Tray {
  const image = nativeImage.createFromBuffer(Buffer.from(ICON_TRAY, 'base64'))
  tray = new Tray(image)
  tray.setToolTip('SteamRadar')
  tray.on('click', showWindow)
  tray.on('double-click', showWindow)
  void refreshTray(showWindow, openWhatsNew)
  return tray
}

export async function refreshTray(showWindow: () => void, openWhatsNew: () => void): Promise<void> {
  if (!tray) return
  const cfg = await loadConfig()
  const cat = await getCatalog()
  const epicFree = (await getEpicLive()).filter((g) => g.current).length

  let free = 0
  let under5 = 0
  let under10 = 0
  for (const d of cat.deals) {
    const t = tierOf(d.priceFinal, cfg)
    if (t === 'free') free++
    else if (t === 'under5') under5++
    else if (t === 'under10') under10++
  }

  tray.setToolTip(
    cat.updatedAt
      ? `SteamRadar — ${free} free, ${under5} under ${cfg.thresholdLow}, ${under10} under ${cfg.thresholdHigh}, ${epicFree} free on Epic`
      : 'SteamRadar — no scan yet'
  )

  const update = updateState()
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open SteamRadar', click: showWindow },
      {
        label: isScanning() ? 'Scanning...' : 'Scan everything now',
        enabled: !isScanning(),
        click: () => void scanFull()
      },
      {
        label: 'Check free games only',
        enabled: !isScanning(),
        click: () => void scanFree()
      },
      { type: 'separator' },
      { label: `${free} free right now`, enabled: false },
      { label: `${epicFree} free on Epic`, enabled: false },
      { label: `${under5} under ${cfg.thresholdLow}`, enabled: false },
      { label: `${under10} under ${cfg.thresholdHigh}`, enabled: false },
      { type: 'separator' },
      { label: 'What’s new', click: openWhatsNew },
      ...(update.ready ? [{ label: `Install version ${update.version}`, click: () => void installUpdate() }] : []),
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          quitting = true
          app.quit()
        }
      }
    ])
  )
}

export function destroyTray(): void {
  tray?.destroy()
  tray = null
}

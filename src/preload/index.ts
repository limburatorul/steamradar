import { contextBridge, ipcRenderer } from 'electron'
import type { DealQuery, DealQueryResult } from '../shared/query'
import type {
  AppConfig,
  Deal,
  DealEvent,
  EpicFreeGame,
  PriceSeries,
  ScanStatus,
  StatsSummary,
  Tier,
  UpdateInfo,
  UpdateState,
  WatchItem
} from '../shared/types'

/**
 * API-ul expus interfetei. Suprafata e deliberat mica si tipizata:
 * randarea nu are acces la Node, doar la operatiile de mai jos.
 */
const api = {
  config: {
    get: (): Promise<AppConfig> => ipcRenderer.invoke('config:get'),
    set: (patch: Partial<AppConfig>): Promise<AppConfig> => ipcRenderer.invoke('config:set', patch),
    dataFolder: (): Promise<string> => ipcRenderer.invoke('config:data-folder'),
    openDataFolder: (): Promise<string> => ipcRenderer.invoke('config:open-data-folder')
  },

  deals: {
    query: (q: DealQuery): Promise<DealQueryResult> => ipcRenderer.invoke('deals:query', q),
    lookup: (keys: string[]): Promise<Deal[]> => ipcRenderer.invoke('deals:lookup', keys),
    stats: (): Promise<StatsSummary> => ipcRenderer.invoke('deals:stats')
  },

  epic: {
    /** Jocurile gratuite de pe Epic, cele de acum si cele anuntate. */
    list: (): Promise<{ updatedAt: string | null; games: EpicFreeGame[] }> =>
      ipcRenderer.invoke('epic:list')
  },

  events: {
    list: (tier?: Tier | null): Promise<DealEvent[]> => ipcRenderer.invoke('events:list', tier),
    markSeen: (ids?: string[]): Promise<void> => ipcRenderer.invoke('events:mark-seen', ids),
    clear: (): Promise<void> => ipcRenderer.invoke('events:clear')
  },

  watch: {
    list: (): Promise<WatchItem[]> => ipcRenderer.invoke('watch:list'),
    add: (item: WatchItem): Promise<WatchItem[]> => ipcRenderer.invoke('watch:add', item),
    remove: (key: string): Promise<WatchItem[]> => ipcRenderer.invoke('watch:remove', key),
    update: (key: string, patch: Partial<WatchItem>): Promise<WatchItem[]> =>
      ipcRenderer.invoke('watch:update', key, patch),
    /** Cheile jocurilor urmarite pe care omul le are deja in Shelf. */
    inShelf: (): Promise<string[]> => ipcRenderer.invoke('watch:in-shelf')
  },

  /** Appid-urile Steam ale jocurilor din Shelf; gol cand Shelf nu e instalat. */
  shelfAppids: (): Promise<number[]> => ipcRenderer.invoke('ecosystem:shelf-appids'),

  /** Aplicatiile Protagonist Labs instalate pe PC, pentru "Works with". */
  sisters: (): Promise<{ installed: string[]; bought: boolean }> =>
    ipcRenderer.invoke('ecosystem:sisters'),

  scan: {
    status: (): Promise<ScanStatus> => ipcRenderer.invoke('scan:status'),
    running: (): Promise<boolean> => ipcRenderer.invoke('scan:running'),
    full: (): Promise<DealEvent[]> => ipcRenderer.invoke('scan:full'),
    free: (): Promise<DealEvent[]> => ipcRenderer.invoke('scan:free'),
    cancel: (): Promise<void> => ipcRenderer.invoke('scan:cancel'),
    /** Intoarce functia de dezabonare, ca React sa poata curata la unmount. */
    onStatus: (cb: (s: ScanStatus) => void): (() => void) => {
      const listener = (_e: unknown, s: ScanStatus): void => cb(s)
      ipcRenderer.on('scan:status', listener)
      return () => ipcRenderer.removeListener('scan:status', listener)
    }
  },

  update: {
    check: (): Promise<UpdateInfo> => ipcRenderer.invoke('update:check'),
    state: (): Promise<UpdateState> => ipcRenderer.invoke('update:state'),
    install: (): Promise<string | null> => ipcRenderer.invoke('update:install'),
    later: (): Promise<void> => ipcRenderer.invoke('update:later'),
    /** Starea barei de actualizare, la fiecare schimbare. */
    onChanged: (cb: (state: UpdateState) => void): (() => void) => {
      const listener = (_e: unknown, state: UpdateState): void => cb(state)
      ipcRenderer.on('update:changed', listener)
      return () => ipcRenderer.removeListener('update:changed', listener)
    }
  },

  history: {
    get: (key: string): Promise<PriceSeries | null> => ipcRenderer.invoke('history:get', key),
    many: (keys: string[]): Promise<Record<string, PriceSeries>> =>
      ipcRenderer.invoke('history:many', keys),
    tracked: (): Promise<string[]> => ipcRenderer.invoke('history:tracked'),
    clear: (): Promise<void> => ipcRenderer.invoke('history:clear')
  },

  whatsNew: {
    /** De aratat acum: o actualizare nevazuta sau cerut din tray. */
    pending: (): Promise<boolean> => ipcRenderer.invoke('whatsnew:pending'),
    /** Doar la inchidere: notele nevazute revin la pornirea urmatoare. */
    seen: (): Promise<void> => ipcRenderer.invoke('whatsnew:seen'),
    onOpen: (cb: () => void): (() => void) => {
      const listener = (): void => cb()
      ipcRenderer.on('whatsnew:open', listener)
      return () => ipcRenderer.removeListener('whatsnew:open', listener)
    }
  },

  version: (): Promise<string> => ipcRenderer.invoke('app:version'),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('shell:open-external', url),
  /** Pagina jocului in clientul Steam, cu pagina web ca rezerva. */
  openInSteam: (appid: number | null, fallbackUrl: string): Promise<boolean> =>
    ipcRenderer.invoke('shell:open-steam', appid, fallbackUrl)
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api

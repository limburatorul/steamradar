import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppConfig, Deal, ScanStatus, StatsSummary, Store, Tier, WatchItem } from '@shared/types'
import { STORE_LABEL, STORES } from '@shared/types'
import DashboardView from './views/DashboardView'
import DealsView from './views/DealsView'
import EpicView from './views/EpicView'
import HistoryView from './views/HistoryView'
import SettingsView from './views/SettingsView'
import WatchlistView from './views/WatchlistView'
import UpdateBanner from './components/UpdateBanner'
import GameDialog from './components/GameDialog'
import WhatsNewDialog from './components/WhatsNewDialog'
import Backdrop from './components/Backdrop'
import { clock, num } from './format'
import brandIcon from './assets/icon.png'

type Page = 'radar' | 'free' | 'under5' | 'under10' | 'top' | 'epic' | 'watch' | 'history' | 'settings'

export default function App(): React.JSX.Element {
  const [page, setPage] = useState<Page>('radar')
  // magazinul ales schimba doar paginile de praguri; Radar le arata pe toate trei
  const [store, setStore] = useState<Store>('steam')
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [status, setStatus] = useState<ScanStatus | null>(null)
  const [stats, setStats] = useState<StatsSummary | null>(null)
  const [watchlist, setWatchlist] = useState<WatchItem[]>([])
  const [version, setVersion] = useState('')
  const [selected, setSelected] = useState<Deal | null>(null)
  const [currency, setCurrency] = useState('€')
  // creste dupa fiecare scanare terminata si obliga ecranele sa reciteasca datele
  const [refreshKey, setRefreshKey] = useState(0)
  // jocurile din Shelf, recitite la fiecare ecran deschis: un joc adaugat acolo apare fara restart
  const [shelf, setShelf] = useState<Set<number>>(new Set())
  const [whatsNew, setWhatsNew] = useState(false)

  // o data dupa o actualizare, sau cerut din tray; vazut doar la inchidere
  useEffect(() => {
    void window.api.whatsNew.pending().then((p) => p && setWhatsNew(true))
    return window.api.whatsNew.onOpen(() => setWhatsNew(true))
  }, [])
  const closeWhatsNew = useCallback(() => {
    setWhatsNew(false)
    void window.api.whatsNew.seen()
  }, [])

  useEffect(() => {
    void window.api.shelfAppids().then((ids) => setShelf(new Set(ids)))
  }, [page, refreshKey])

  // butonul de pizza pulseaza la 3 s dupa prima aparitie a ferestrei, apoi la 10 s;
  // niciodata cu fereastra ascunsa in tray sau minimizata, sau cu mouse-ul pe el
  const pizza = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const nudge = (): void => {
      const b = pizza.current
      if (b && document.visibilityState === 'visible' && !b.matches(':hover')) b.classList.add('nudge')
    }
    let first = 0
    let every = 0
    const start = (): void => {
      first = window.setTimeout(() => {
        nudge()
        every = window.setInterval(nudge, 10_000)
      }, 3000)
    }
    if (document.visibilityState === 'visible') start()
    else document.addEventListener('visibilitychange', start, { once: true })
    return () => {
      document.removeEventListener('visibilitychange', start)
      window.clearTimeout(first)
      window.clearInterval(every)
    }
  }, [])

  const reloadStats = useCallback(() => void window.api.deals.stats().then(setStats), [])

  useEffect(() => {
    void window.api.config.get().then(setConfig)
    void window.api.scan.status().then(setStatus)
    void window.api.watch.list().then(setWatchlist)
    void window.api.version().then(setVersion)
    void window.api.deals.query({ limit: 1 }).then((r) => setCurrency(r.currency))
    reloadStats()

    return window.api.scan.onStatus((s) => {
      setStatus(s)
      // datele s-au schimbat doar cand scanarea s-a terminat, nu la fiecare pagina
      if (s.phase === 'idle') {
        setRefreshKey((k) => k + 1)
        reloadStats()
      }
    })
  }, [reloadStats])

  const patchConfig = (patch: Partial<AppConfig>): void => {
    void window.api.config.set(patch).then(setConfig)
  }

  const toggleWatch = (deal: Deal): void => {
    if (watchlist.some((w) => w.key === deal.key)) {
      void window.api.watch.remove(deal.key).then(setWatchlist)
      return
    }
    void window.api.watch
      .add({
        key: deal.key,
        store: deal.store,
        appid: deal.appid,
        name: deal.name,
        url: deal.url,
        image: deal.image,
        addedAt: new Date().toISOString(),
        priceAtAdd: deal.priceFinal,
        priceTextAtAdd: deal.priceText,
        targetPrice: null
      })
      .then(setWatchlist)
  }

  const updateWatch = (key: string, patch: Partial<WatchItem>): void => {
    void window.api.watch.update(key, patch).then(setWatchlist)
  }

  /** Epic n-are praguri de pret, deci schimbarea magazinului muta si pagina. */
  const pickStore = (next: Store): void => {
    setStore(next)
    if (next === 'epic') setPage('epic')
    else if (page === 'epic' || page === 'radar') setPage('free')
  }

  const watched = new Set(watchlist.map((w) => w.key))
  const scanning = status ? status.phase !== 'idle' && status.phase !== 'error' : false
  const pct =
    status && status.totalPages > 0 ? Math.round((status.page / status.totalPages) * 100) : 0
  const low = config?.thresholdLow ?? 5
  const high = config?.thresholdHigh ?? 10
  const shop = store === 'gog' ? stats?.gog : stats?.steam
  const label = STORE_LABEL[store]

  return (
    <>
      {config?.backdrop && <Backdrop refreshKey={refreshKey} />}
      <div className="app" data-glass={config?.glassStyle ?? 'glass'}>
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-mark" src={brandIcon} alt="" />
          <div>
            <div className="brand-name">SteamRadar</div>
            <div className="brand-ver">{version}</div>
          </div>
        </div>

        <nav className="nav">
          <button
            className={`nav-item${page === 'radar' ? ' active' : ''}`}
            onClick={() => setPage('radar')}
          >
            Radar
            {stats && stats.unseen > 0 && <span className="dot">{stats.unseen}</span>}
          </button>

          <div className="stores">
            {STORES.map((s) => (
              <button
                key={s}
                className={`store-tab${store === s && page !== 'radar' ? ' active' : ''}`}
                onClick={() => pickStore(s)}
              >
                {STORE_LABEL[s]}
              </button>
            ))}
          </div>

          {store === 'epic' ? (
            <>
              <div className="nav-group">Epic</div>
              <button
                className={`nav-item${page === 'epic' ? ' active' : ''}`}
                onClick={() => setPage('epic')}
              >
                Free games <span className="count">{stats?.epic.current || ''}</span>
              </button>
            </>
          ) : (
            <>
              <div className="nav-group">{label} thresholds</div>
              <button
                className={`nav-item${page === 'free' ? ' active' : ''}`}
                onClick={() => setPage('free')}
              >
                Free right now <span className="count">{shop?.free || ''}</span>
              </button>
              <button
                className={`nav-item${page === 'under5' ? ' active' : ''}`}
                onClick={() => setPage('under5')}
              >
                Under {low} <span className="count">{shop ? num(shop.under5) : ''}</span>
              </button>
              <button
                className={`nav-item${page === 'under10' ? ' active' : ''}`}
                onClick={() => setPage('under10')}
              >
                Under {high} <span className="count">{shop ? num(shop.under10) : ''}</span>
              </button>
              <button
                className={`nav-item${page === 'top' ? ' active' : ''}`}
                onClick={() => setPage('top')}
              >
                Top discounts <span className="count">{shop ? num(shop.tracked) : ''}</span>
              </button>
            </>
          )}

          <div className="nav-group">Hunting</div>
          <button
            className={`nav-item${page === 'watch' ? ' active' : ''}`}
            onClick={() => setPage('watch')}
          >
            Watchlist <span className="count">{watchlist.length || ''}</span>
          </button>
          <button
            className={`nav-item${page === 'history' ? ' active' : ''}`}
            onClick={() => setPage('history')}
          >
            Alert history
          </button>

          <div className="nav-group">App</div>
          <button
            className={`nav-item${page === 'settings' ? ' active' : ''}`}
            onClick={() => setPage('settings')}
          >
            Settings
          </button>
        </nav>

        <div className="scanbar">
          {scanning && (
            <div className="progress">
              <div style={{ width: `${pct || 3}%` }} />
            </div>
          )}
          <div className={`line${status?.error ? ' err' : ''}`} title={status?.message}>
            {status?.error ?? status?.message ?? 'Starting up'}
          </div>
          {scanning && status && status.totalPages > 0 && (
            <div className="line">
              request {status.page} of {status.totalPages} · {num(status.found)} deals
            </div>
          )}
          {!scanning && (
            <div className="line">
              last full scan {clock(status?.lastFullScan ?? null)} · free{' '}
              {clock(status?.lastFreeScan ?? null)} · Epic{' '}
              {clock(status?.lastEpicScan ?? null)}
            </div>
          )}
          {scanning ? (
            <button className="ghost" onClick={() => void window.api.scan.cancel()}>
              Stop scanning
            </button>
          ) : (
            <button className="primary" onClick={() => void window.api.scan.full()}>
              Scan now
            </button>
          )}
          <button
            ref={pizza}
            className="pizza"
            aria-label="Buy me a pizza"
            title="Optional. It goes toward code signing and a Steam listing."
            onClick={() => void window.api.openExternal('https://buymeacoffee.com/protagonistlabs')}
            onAnimationEnd={(e) => e.currentTarget.classList.remove('nudge')}
          >
            🍕 Buy me a pizza
          </button>
        </div>

        <UpdateBanner />
      </aside>

      <main className="main">
        {page === 'radar' && (
          <DashboardView
            watched={watched}
            shelf={shelf}
            onToggleWatch={toggleWatch}
            onOpen={setSelected}
            onGoTo={(s: Store, t: Tier) => {
              setStore(s)
              setPage(t)
            }}
            onGoToEpic={() => pickStore('epic')}
            lowThreshold={low}
            highThreshold={high}
            refreshKey={refreshKey}
          />
        )}
        {page === 'epic' && <EpicView refreshKey={refreshKey} />}
        {page === 'free' && (
          <DealsView
            store={store}
            tier="free"
            title={`Free right now on ${label}`}
            hint={`Nothing is at -100% on ${label} at the moment. I check every few minutes.`}
            watched={watched}
            shelf={shelf}
            onToggleWatch={toggleWatch}
            onOpen={setSelected}
            refreshKey={refreshKey}
          />
        )}
        {page === 'under5' && (
          <DealsView
            store={store}
            tier="under5"
            title={`Under ${low} on ${label}`}
            hint="No deal under the threshold. Scan, or lower the discount filter."
            watched={watched}
            shelf={shelf}
            onToggleWatch={toggleWatch}
            onOpen={setSelected}
            refreshKey={refreshKey}
          />
        )}
        {page === 'under10' && (
          <DealsView
            store={store}
            tier="under10"
            title={`Under ${high} on ${label}`}
            hint="Nothing in the band between the two thresholds."
            watched={watched}
            shelf={shelf}
            onToggleWatch={toggleWatch}
            onOpen={setSelected}
            refreshKey={refreshKey}
          />
        )}
        {page === 'top' && (
          <DealsView
            store={store}
            tier={null}
            title={`Top discounts on ${label}`}
            hint="The catalog is empty — start a scan."
            watched={watched}
            shelf={shelf}
            onToggleWatch={toggleWatch}
            onOpen={setSelected}
            refreshKey={refreshKey}
          />
        )}
        {page === 'watch' && (
          <WatchlistView
            watchlist={watchlist}
            onToggleWatch={toggleWatch}
            onOpen={setSelected}
            onUpdate={updateWatch}
            refreshKey={refreshKey}
          />
        )}
        {page === 'history' && (
          <HistoryView
            watched={watched}
            shelf={shelf}
            onToggleWatch={toggleWatch}
            onOpen={setSelected}
            refreshKey={refreshKey}
            onSeen={reloadStats}
          />
        )}
        {page === 'settings' && config && <SettingsView config={config} onChange={patchConfig} onWhatsNew={() => setWhatsNew(true)} />}
      </main>

      {selected && (
        <GameDialog
          deal={selected}
          currency={currency}
          watched={watched.has(selected.key)}
          onToggleWatch={toggleWatch}
          onClose={() => setSelected(null)}
        />
      )}
      {whatsNew && <WhatsNewDialog version={version} onClose={closeWhatsNew} />}
      </div>
    </>
  )
}

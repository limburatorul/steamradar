import { useEffect, useState } from 'react'
import type { UpdateState } from '@shared/types'

export function useUpdate(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null)
  useEffect(() => {
    void window.api.update.state().then(setState)
    return window.api.update.onChanged(setState)
  }, [])
  return state
}

/**
 * Bara de actualizare, jos in lateral. Apare doar cand o versiune noua e deja
 * descarcata si verificata (sau omul a cerut-o si se descarca); "Later" o
 * strange intr-un singur buton, care ramane pana se instaleaza.
 */
export default function UpdateBanner(): React.JSX.Element | null {
  const state = useUpdate()
  if (!state || (!state.ready && !state.problem && state.percent === undefined)) return null
  const install = (): void => void window.api.update.install()

  if (state.ready && state.later && !state.problem) {
    return (
      <div className="update-bar folded" role="status">
        <button onClick={install}>Install version {state.version}</button>
      </div>
    )
  }

  const note = state.problem ?? (state.ready ? state.notes : '')
  return (
    <div className="update-bar" role="status">
      <div className="update-title">
        {state.problem
          ? 'Update not installed'
          : state.ready
            ? `Version ${state.version} is ready`
            : `Downloading version ${state.version}… ${state.percent}%`}
      </div>
      {note && (
        <div className={state.problem ? 'update-note whole' : 'update-note'} title={note}>
          {note}
        </div>
      )}
      {state.ready && (
        <div className="update-actions">
          <button className="primary" onClick={install}>
            Install and restart
          </button>
          <button className="ghost" onClick={() => void window.api.update.later()}>
            Later
          </button>
        </div>
      )}
    </div>
  )
}

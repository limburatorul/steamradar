import { useEffect, useRef } from 'react'

interface Props {
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}

/**
 * Intrebarea aplicatiei, in locul celei de la Windows. <dialog> da Esc = renunt,
 * capcana de focus si numele pentru cititorul de ecran; focusul porneste pe
 * raspunsul sigur. Se poate trage de fundalul ei.
 */
export default function ConfirmDialog({ title, body, confirmLabel, onConfirm, onClose }: Props): React.JSX.Element {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])

  const drag = (e: React.PointerEvent): void => {
    const box = ref.current
    if (!box || (e.target as HTMLElement).closest('button')) return
    const from = box.getBoundingClientRect()
    const dx = e.clientX - from.left
    const dy = e.clientY - from.top
    const move = (m: PointerEvent): void => {
      // ramane intreg in fereastra
      box.style.margin = '0'
      box.style.left = `${Math.min(Math.max(0, m.clientX - dx), window.innerWidth - from.width)}px`
      box.style.top = `${Math.min(Math.max(0, m.clientY - dy), window.innerHeight - from.height)}px`
    }
    const up = (): void => window.removeEventListener('pointermove', move)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
  }

  return (
    <dialog ref={ref} className="confirm" aria-labelledby="confirm-title" onClose={onClose} onPointerDown={drag}>
      <h2 id="confirm-title">{title}</h2>
      <p>{body}</p>
      <div className="confirm-actions">
        <button autoFocus onClick={onClose}>
          Cancel
        </button>
        <button
          className="danger"
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

/** The notice window's page (main/notice.ts). It answers by setting the hash, which main watches. */
import './styles.css'
import brandIcon from './assets/icon.png'

const n = JSON.parse(new URLSearchParams(location.search).get('n') ?? '{}') as {
  title: string
  body: string
  buttons: string[]
}
const byId = (id: string): HTMLElement => document.getElementById(id) as HTMLElement
const answer = (index: number): void => {
  location.hash = String(index)
}

;(byId('icon') as HTMLImageElement).src = brandIcon
byId('title').textContent = n.title
byId('body').textContent = n.body
n.buttons.forEach((label, i) => {
  const button = document.createElement('button')
  button.className = i === 0 ? 'primary' : ''
  button.textContent = label
  button.autofocus = i === 0
  button.addEventListener('click', () => answer(i))
  // The default one sits at the right.
  byId('buttons').prepend(button)
})
byId('close').addEventListener('click', () => answer(-2))
byId('card').addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('button')) answer(-1)
})
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') answer(-2)
})

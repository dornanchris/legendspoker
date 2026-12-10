/**
 * The choice when the account's campaign save was written by another device
 * since this one last looked (online/cloudsave.ts): "Keep this device's save
 * or the account's?" (the owner, 9 December 2026). Each copy is shown by what
 * it holds; the one not kept is replaced by the other. Escape or a tap
 * outside decides nothing: it is asked again at the next launch.
 */
import type { SaveSummary } from '../../server/src/saves'
import { formatChips, h } from '../dom.js'

export type SaveChoice = 'device' | 'account' | 'later'

const QUESTION = 'Keep this device’s save or the account’s?'

const plural = (n: number, one: string, many = `${one}s`) => `${formatChips(n)} ${n === 1 ? one : many}`

/** One copy in a line: who signed it and how far it has come. */
export function describeSave(s: SaveSummary): string {
  return [s.name || 'Not yet signed', `${plural(s.tablesWon, 'table')} won`, `${plural(s.beaten, 'legend')} beaten`, plural(s.hands, 'hand')].join(' · ')
}

export function chooseSave(mine: SaveSummary, theirs: SaveSummary, at: number): Promise<SaveChoice> {
  return new Promise((done) => {
    const close = (choice: SaveChoice) => {
      veil.remove()
      window.removeEventListener('keydown', onKey, true)
      done(choice)
    }
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { ev.stopPropagation(); close('later') }
    }
    const when = new Date(at).toLocaleDateString([], { day: 'numeric', month: 'long' })
    const device = h('button', { type: 'button', class: 'primary', onclick: () => close('device') }, 'This device’s') as HTMLButtonElement
    const veil = h('div', { class: 'table-menu ask cloud-ask', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': QUESTION },
      h('div', { class: 'menu-panel' },
        h('p', null, h('b', null, QUESTION)),
        h('p', null, 'This account has played the Invitational on another device too.'),
        h('ul', { class: 'cloud-saves' },
          h('li', null, h('b', null, 'This device: '), describeSave(mine)),
          h('li', null, h('b', null, 'The account’s: '), describeSave(theirs), `, saved ${when}`)),
        h('p', { class: 'cloud-note' }, 'The one you do not keep is replaced by the other. Your settings stay as they are.'),
        h('div', { class: 'ask-actions' },
          device,
          h('button', { type: 'button', class: 'primary', onclick: () => close('account') }, 'The account’s'))))
    veil.addEventListener('click', (ev) => { if (ev.target === veil) close('later') })
    window.addEventListener('keydown', onKey, true)
    document.body.append(veil)
    device.focus()
  })
}

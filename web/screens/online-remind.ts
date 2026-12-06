/**
 * Top-up reminders on screen (web/online/remind.ts sets them):
 *
 * - The ASK (`reminderAsk`): a small box on the map's Online card, once,
 *   the first time the player's chips are under 2,000 in an app that can
 *   remind. "Remind me" brings up the phone's own permission prompt; "No
 *   thanks" is final (Settings can still turn it on). Never before the
 *   player is short: a prompt with nothing behind it is the one people
 *   refuse.
 * - SETTINGS (`reminderSetting`): the switch, in the apps only.
 */
import { h } from '../dom.js'
import { reminderAt, remindersHere, turnOff, turnOn } from '../online/remind.js'
import type { WalletView } from '../online/net.js'
import * as store from '../store.js'
import { clockTime } from './online-words.js'

const DENIED = 'Notifications are off for Legends Poker in your phone’s Settings. Turn them on there, then here.'

/** The ask, or null: not an app that can remind, asked before, or not short of 2,000. */
export function reminderAsk(w: WalletView): HTMLElement | null {
  if (!remindersHere() || store.get().settings.topUpReminders !== undefined) return null
  const at = reminderAt({ outside: w.wallet, atTable: w.atTables, debt: w.debt, next: w.nextTopUp }, Date.now())
  if (at === null) return null
  const box = h('div', { class: 'keep-box remind-box', role: 'group', 'aria-label': 'Top-up reminder' })
  const said = h('p', { class: 'keep-status', 'aria-live': 'polite' })
  const yes = h('button', { type: 'button' }, 'Remind me') as HTMLButtonElement
  const no = h('button', { type: 'button', class: 'ghost small keep-later' }, 'No thanks')
  yes.onclick = async () => {
    yes.disabled = true
    if (await turnOn()) {
      said.textContent = `Done. You will hear from the table at ${clockTime(at)}.`
      setTimeout(() => box.remove(), 1800)
    } else {
      said.textContent = DENIED
      yes.disabled = false
    }
  }
  no.onclick = () => { void turnOff(); box.remove() }
  box.append(
    h('b', null, 'Top-up reminder'),
    h('p', null, `Your chips go back up to 2,000 at ${clockTime(at)}. A note on your phone then?`),
    h('div', { class: 'keep-buttons' }, yes),
    said,
    no)
  return box
}

/** Settings: the switch, or null where nothing can remind (the browser, the Steam build). */
export function reminderSetting(): HTMLElement | null {
  if (!remindersHere()) return null
  const hint = h('small', null, 'A note on your phone when your chips are back up to 2,000, if you are under it. Never anything else.')
  const input = h('input', { type: 'checkbox', checked: store.get().settings.topUpReminders === true }) as HTMLInputElement
  input.addEventListener('change', async () => {
    if (!input.checked) { await turnOff(); return }
    input.disabled = true
    const on = await turnOn()
    input.checked = on
    input.disabled = false
    if (!on) hint.textContent = DENIED
  })
  return h('label', { class: 'setting' }, input, h('span', null, h('b', null, 'Top-up reminders'), hint))
}

/**
 * "Keep your account" on screen. web/online/keep.ts does the linking; the
 * server says what is linked and when to ask (server/src/links.ts).
 *
 * - The ASK (`keepAsk`): a small box on the map's Online card, and in the
 *   figure picker after a purchase, only when the server says there is
 *   something to lose (a figure owned, the beta Diver, chips over the
 *   top-up's 2,000) and nothing is linked. "Not now" puts it away until
 *   there is more to lose. Never a wall: it blocks nothing, and a new account
 *   has nothing to lose, so it never shows before the first hand.
 * - SETTINGS (`keepSection`): what is linked and the sign-ins this copy
 *   offers; on a device with no online account, the same buttons find the
 *   account a sign-in already has. Hidden, like the ask, in an app none of
 *   whose sign-ins is set up yet (READY in web/online/keep.ts).
 *
 * A sign-in that already belongs to another account offers the switch,
 * asked plainly, saying what is left behind. Nothing is ever merged.
 */
import { itemOf } from '../../server/src/catalog'
import { ask, formatChips, h } from '../dom.js'
import { type KeepError, type KeepOutcome, PROVIDER_NAME, keepWith, providersHere, switchTo } from '../online/keep.js'
import { type KeepReason, type LinkProvider, type Net, type WalletView, connect, existingAccount } from '../online/net.js'
import * as store from '../store.js'

/** Strongest first: "Not now" holds until a stronger reason comes along. */
const STRENGTH: KeepReason[] = ['beta', 'figure', 'chips']

export const KEEP_REFUSED: Record<KeepError, string> = {
  'email-elsewhere': 'That email address already belongs to another online account, linked by another sign-in. Sign in with that one to switch to it.',
  'popup-blocked': 'The sign-in window was blocked. Allow pop-ups for the game and try again.',
  'not-offered': 'That sign-in is not set up yet.',
  offline: 'Could not reach the sign-in. Check your connection and try again.',
  'no-steam': 'Steam is not running.',
  'steam-borrowed': 'A borrowed copy of the game (Steam Family Sharing) cannot link Steam.',
  failed: 'Could not link that sign-in just now.',
}

/** What the player would lose, in their words. */
function stake(w: WalletView): string {
  const figures = w.owned.map((id) => itemOf(id)?.name ?? (id === 'beta_tester' ? 'The Diver' : id))
  switch (w.ask) {
    case 'beta': return 'The Diver went down with this account, and it stays with it.'
    case 'figure': return figures.length === 1 ? `${figures[0]} is yours, kept with this account.` : 'Your figures are kept with this account.'
    default: return `${formatChips(w.wallet + w.atTables)} chips are kept with this account.`
  }
}

/**
 * The ask, or null when there is nothing to ask: the server says no, this
 * copy cannot link anything, or the player said "Not now" to as much.
 * `changed` runs after a link or a switch (the screen reloads its account).
 */
export function keepAsk(w: WalletView, net: Net, changed: () => void): HTMLElement | null {
  const offered = providersHere()
  if (!w.ask || !offered.length) return null
  const put = store.get().settings.keepDismissed as KeepReason | undefined
  // (a "Not now" to a reason there is no longer, the old "hands", holds nothing back)
  if (put && STRENGTH.includes(put) && STRENGTH.indexOf(w.ask) >= STRENGTH.indexOf(put)) return null
  const box = h('div', { class: 'keep-box', role: 'group', 'aria-label': 'Keep your account' })
  const later = h('button', { type: 'button', class: 'ghost small keep-later' }, 'Not now')
  later.onclick = () => {
    store.update((s) => { s.settings.keepDismissed = w.ask! })
    box.remove()
  }
  box.append(
    h('b', null, 'Keep your account'),
    h('p', null, stake(w), ' Link a sign-in, and a new phone or computer finds it again. Nothing else is shared.'),
    linkButtons(w, net, offered, changed, box),
    later)
  return box
}

/** Settings: what is linked, and the sign-ins this copy offers. Fills itself in;
 *  `changed` runs after a link, a sign-in or a switch (Settings redraws the account's ID). */
export function keepSection(changed?: () => void): HTMLElement {
  const slot = h('div', { class: 'setting stacked keep-setting' }, h('b', null, 'Keep your account'), h('small', null, 'Looking…'))
  // nothing this copy can link yet (an app whose sign-ins are not set up): no entry at all
  if (!providersHere().length) { slot.hidden = true; return slot }
  const again = () => { void fill(); changed?.() }
  const fill = async () => {
    const offered = providersHere()
    const uid = await existingAccount().catch(() => null)
    if (!uid) {
      // no online account on this device: the same buttons find one (Steam's
      // link is found when Online opens: online-card.ts)
      const signIns = offered.filter((p) => p !== 'steam')
      slot.replaceChildren(h('b', null, 'Keep your account'),
        h('small', null, signIns.length
          ? 'Play online on another phone or computer? Sign in the way you linked there, and your chips and figures are here.'
          : offered.length ? 'Open Online on the map: if your Steam account already plays here, the game offers its account back.'
            : 'Linking a sign-in is not available in this copy of the game yet.'),
        signIns.length ? linkButtons(null, null, signIns, again, slot) : '')
      return
    }
    try {
      const net = await connect()
      const w = await net.wallet()
      const linked = w.linked.length
        ? h('small', null, 'Kept with ', h('b', null, w.linked.map((p) => PROVIDER_NAME[p]).join(', ')),
          `. Sign in with ${w.linked.length === 1 ? 'it' : w.linked.length === 2 ? 'either' : 'any of them'} on a new phone or computer, and this account is there.`)
        : h('small', null, 'Link a sign-in, and a new phone or computer finds your chips and figures again. Nothing else is shared, and you can play without one.')
      const more = offered.filter((p) => !w.linked.includes(p))
      slot.replaceChildren(h('b', null, 'Keep your account'), linked,
        more.length ? linkButtons(w, net, more, again, slot)
          : offered.length ? '' : h('small', null, 'Linking a sign-in is not available in this copy of the game yet.'))
    } catch {
      slot.replaceChildren(h('b', null, 'Keep your account'), h('small', null, 'Could not reach the online server. Try again later.'))
    }
  }
  void fill()
  return slot
}

/** A button per sign-in, a line for what happened, and the switch when one is on another account. */
function linkButtons(w: WalletView | null, net: Net | null, offered: LinkProvider[], changed: () => void, host: HTMLElement): HTMLElement {
  const status = h('p', { class: 'keep-status', 'aria-live': 'polite' })
  const row = h('div', { class: 'keep-buttons' })
  const buttons = offered.map((p) => {
    const b = h('button', { type: 'button', class: `keep-${p}` }, label(p, !w)) as HTMLButtonElement
    b.onclick = async () => {
      for (const x of buttons) x.disabled = true
      status.textContent = ''
      try {
        await settle(p, await keepWith(p, net ?? undefined))
      } finally {
        if (status.isConnected) for (const x of buttons) x.disabled = false
      }
    }
    return b
  })
  row.append(...buttons)

  const settle = async (p: LinkProvider, r: KeepOutcome) => {
    if ('cancelled' in r) return
    if ('error' in r) { status.textContent = KEEP_REFUSED[r.error]; return }
    if ('done' in r) {
      status.textContent = r.done === 'linked'
        ? `Kept. Sign in with ${PROVIDER_NAME[p]} on a new phone or computer, and this account is there.`
        : `Signed in with ${PROVIDER_NAME[p]}.`
      host.classList.add('kept')
      setTimeout(changed, 1600)
      return
    }
    // already on another account: say what is left behind, and ask
    const leaving = !w ? 'Nothing is left behind on this device.'
      : w.linked.length ? `This device's account stays as it is, and you can sign back in to it with ${w.linked.map((x) => PROVIDER_NAME[x]).join(' or ')}.`
        : w.ask ? `This device's account, with ${formatChips(w.wallet + w.atTables)} chips${w.owned.length ? ' and its figures' : ''}, is left behind, and nothing links to it: there is no way back to it.`
          : "This device's account has nothing to lose: it is left as it is."
    const yes = await ask(`That ${PROVIDER_NAME[p]} sign-in already plays as another online account, with its own chips and figures. Switch this device to it? ${leaving} Nothing is merged.`, 'Switch to it', 'Stay here')
    if (!yes) { status.textContent = `${PROVIDER_NAME[p]} stays with your other account; this one is not linked.`; return }
    const s = await switchTo(p, net ?? undefined)
    if ('switched' in s) {
      status.textContent = `Switched to the account ${PROVIDER_NAME[p]} plays as.`
      host.classList.add('kept')
      setTimeout(changed, 1600)
    } else if ('error' in s) status.textContent = KEEP_REFUSED[s.error]
  }
  return h('div', { class: 'keep-actions' }, row, status)
}

function label(p: LinkProvider, signIn: boolean): string {
  if (p === 'apple' || p === 'google') return `Continue with ${PROVIDER_NAME[p]}`
  if (p === 'steam') return 'Link Steam'
  return signIn ? `Sign in with ${PROVIDER_NAME[p]}` : `Link ${PROVIDER_NAME[p]}`
}

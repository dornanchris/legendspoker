/**
 * Online play's place on the map (the owner: "the play online button needs to
 * be a place on the map"): tapping it opens this card, as every table's marker
 * opens its own. Chips and the next top-up, the stakes (server/src/stakes.ts:
 * a buy-in and blinds that never go up), the ways to a table (each goes
 * through the figure picker first: online-pick.ts), Buy chips
 * (online-store.ts), and while online play is tested, "Add 2,000 chips". It
 * was the lobby screen.
 *
 * There is no "Return to your table" (the owner): leaving the table screen
 * leaves the table, and a seat left behind by a closed app is given up here
 * (giveUpOldSeat), its chips back in the wallet, before anything else.
 */
import { itemOf } from '../../server/src/catalog'
import { STAKES, seatWith } from '../../server/src/stakes'
import { formatChips, go, h } from '../dom.js'
import { USE_EMULATORS } from '../online/config.js'
import { type Net, type WalletView, connect, switchAccount } from '../online/net.js'
import { firstName } from '../online/names.js'
import { platform } from '../online/platform.js'
import * as store from '../store.js'
import { clockTime, giveUpOldSeat } from './online-words.js'
import { reminderAsk } from './online-remind.js'
import { keepAsk } from './online-keep.js'
import { chipStore, stakeLine, stakeNamed } from './online-store.js'

/** The Steam figures are claimed once a run. */
let steamClaimed = false

export function onlineCard(close: () => void): Node[] {
  const me = firstName(store.get().player?.name ?? '') ?? 'you'
  const chips = h('p', { class: 'online-card-chips' }, 'Connecting…')
  const topup = h('p', { class: 'record-line' })
  const status = h('p', { class: 'online-card-status', 'aria-live': 'polite' })
  const who = h('p', { class: 'online-card-who' }, `At the table you are `, h('b', null, me), '.')
  const id = h('p', { class: 'online-id' })
  // the stake: a buy-in and blinds that never go up, remembered for next time
  let stake = stakeNamed(store.get().settings.onlineStake)
  const stakeNote = h('p', { class: 'online-stake-note' })
  const stakes = h('div', { class: 'online-stakes', role: 'radiogroup', 'aria-label': 'Stakes' })
  const stakeBtns = STAKES.map((k) => {
    const b = h('button', {
      type: 'button', role: 'radio', class: 'plain online-stake', 'aria-label': stakeLine(k),
      onclick: () => { stake = k; store.update((s) => { s.settings.onlineStake = k.id }); showStakes() },
    }, h('b', null, formatChips(k.buyIn)), h('small', null, `${formatChips(k.smallBlind)}/${formatChips(k.bigBlind)}`)) as HTMLButtonElement
    stakes.append(b)
    return b
  })
  let walletChips: number | null = null
  const showStakes = () => {
    STAKES.forEach((k, i) => {
      stakeBtns[i].classList.toggle('on', k === stake)
      stakeBtns[i].setAttribute('aria-checked', String(k === stake))
      stakeBtns[i].classList.toggle('short', walletChips !== null && !seatWith(k.buyIn, walletChips))
    })
    // at the smallest stake a wallet short of the buy-in sits with all it has
    const sitWith = walletChips === null ? stake.buyIn : seatWith(stake.buyIn, walletChips)
    stakeNote.textContent = !sitWith
      ? `${stakeLine(stake)}. You have ${formatChips(walletChips!)}: buy chips, or choose a smaller stake.`
      : sitWith < stake.buyIn
        ? `${stakeLine(stake)}. You have ${formatChips(sitWith)}: you sit down with all of it.`
        : `${stakeLine(stake)}. The blinds never go up.`
  }
  showStakes()
  const find = h('button', { type: 'button', class: 'primary', onclick: () => go(`/online/pick/quick/${stake.id}`) },
    'Find a table')
  const start = h('button', { type: 'button', onclick: () => go(`/online/pick/start/${stake.id}`) }, 'Start a private table')
  const code = h('input', {
    type: 'text', class: 'online-code', maxlength: '6', placeholder: 'CODE', autocomplete: 'off',
    autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Table code',
  }) as HTMLInputElement
  const join = h('form', { class: 'online-join' }, h('span', null, 'Have a code?'), code, h('button', { type: 'submit', class: 'ghost' }, 'Join'))
  join.addEventListener('submit', (ev) => {
    ev.preventDefault()
    const c = code.value.trim().toUpperCase()
    if (c.length !== 6) { status.textContent = 'A table code has six letters and numbers.'; return }
    go(`/online/pick/join/${encodeURIComponent(c)}`)
  })
  const test = h('button', { type: 'button', class: 'ghost online-test', hidden: true }, 'Add 2,000 chips') as HTMLButtonElement
  const buyChips = h('button', { type: 'button', class: 'ghost', disabled: true }, 'Buy chips') as HTMLButtonElement
  const storeSlot = h('div', { class: 'store-slot' })
  const closeBtn = h('button', { type: 'button', class: 'ghost small panel-close', 'aria-label': 'Close', onclick: close }, '✕')
  // "Keep your account", when the server says there is something to lose (online-keep.ts)
  const keepSlot = h('div', { class: 'keep-slot' })
  // a top-up reminder on the phone, asked once the first time the chips are short (online-remind.ts)
  const remindSlot = h('div', { class: 'keep-slot' })

  let net: Net | null = null
  let lastWallet: WalletView | null = null
  const showWallet = (wallet: number, atTables: number, toppedUp: number, nextTopUp: number) => {
    walletChips = wallet
    showStakes()
    chips.replaceChildren(h('b', null, formatChips(wallet)), ' chips in your wallet')
    topup.textContent = atTables > 0
      ? `${formatChips(atTables)} more at your table.`
      : toppedUp
        ? `Topped up to 2,000. Next top-up ${clockTime(nextTopUp)}.`
        : `Below 2,000? Topped up to 2,000 at ${clockTime(nextTopUp)}.`
  }
  /** The account, its chips and the ask; again after a link or a switch to another account. */
  const load = async () => {
    status.textContent = ''
    try {
      net = await connect()
      let w = await net.wallet()
      if (!chips.isConnected) return
      id.textContent = `Account ID ${net.uid}`
      if (w.seatedAt) {
        // a seat from before (the app was closed at a table): given up first
        find.disabled = start.disabled = true
        chips.textContent = ''
        w = await giveUpOldSeat(net, w, (msg) => { status.textContent = msg }, () => chips.isConnected)
        if (!chips.isConnected) return
        find.disabled = start.disabled = false
      }
      lastWallet = w
      showWallet(w.wallet, w.atTables, w.toppedUp, w.nextTopUp)
      test.hidden = !w.testing
      buyChips.disabled = false
      keepSlot.replaceChildren(keepAsk(w, net, () => void load()) ?? '')
      remindSlot.replaceChildren(reminderAsk(w) ?? '')
      void claimSteam(status, () => net, () => void load())
    } catch (e) {
      if (!chips.isConnected) return
      chips.textContent = ''
      status.textContent = USE_EMULATORS
        ? 'Could not reach the online server. (Developers: cd server && npm run emulators.)'
        : 'Could not reach the online server. Check your connection and try again.'
      console.error(e)
    }
  }
  void load()
  buyChips.onclick = () => {
    if (!net) return
    if (storeSlot.firstChild) { storeSlot.replaceChildren(); return }
    storeSlot.replaceChildren(chipStore(net, lastWallet, (w) => {
      lastWallet = w
      showWallet(w.wallet, w.atTables, w.toppedUp, w.nextTopUp)
      keepSlot.replaceChildren(keepAsk(w, net!, () => void load()) ?? '')
    }, (msg) => { status.textContent = msg }))
  }
  test.onclick = async () => {
    if (!net) return
    test.disabled = true
    try {
      const r = await net.addTestChips()
      const w = await net.wallet()
      lastWallet = w
      showWallet(w.wallet, w.atTables, w.toppedUp, w.nextTopUp)
      keepSlot.replaceChildren(keepAsk(w, net, () => void load()) ?? '')
      remindSlot.replaceChildren(reminderAsk(w) ?? '')
      status.textContent = r.error ? `Could not add chips (${r.error}).` : 'Added 2,000 chips.'
    } catch (e) {
      status.textContent = 'Could not add chips just now.'
      console.error(e)
    } finally { test.disabled = false }
  }

  return [closeBtn,
    h('p', { class: 'kicker' }, 'Real players · play money'),
    h('h2', null, 'Online'),
    h('p', { class: 'place' }, 'Up to five at a table · choose your stakes'),
    h('p', { class: 'teaser' }, 'The legends stay home. Here you sit with people, wherever they are, and Death still deals.'),
    chips, topup,
    stakes, stakeNote,
    h('div', { class: 'panel-actions' }, find, start, join, buyChips, test),
    status, storeSlot, keepSlot, remindSlot, who,
    h('p', { class: 'online-card-note' }, 'Play money only. Chips have no cash value and cannot be cashed out.'),
    id]
}

/**
 * On the Steam build, once a run: prove the copy with a Steam ticket from the
 * desktop shell (desktop/steam.cjs), and the server grants the Steam edition's
 * figures if Steam says this account owns the game. Quiet when Steam is not
 * running or nothing is new.
 */
async function claimSteam(status: HTMLElement, net: () => Net | null, switched: () => void) {
  const desk = (window as any).legendsDesktop as { steamTicket?: () => Promise<{ ticket: string; kind: string } | null> } | undefined
  const n = net()
  if (steamClaimed || platform() !== 'steam' || !desk?.steamTicket || !n) return
  steamClaimed = true
  try {
    const t = await desk.steamTicket()
    if (!t) return
    const r = await n.claimSteamItems(t.ticket, t.kind)
    if (r.granted?.length) status.textContent = `From the Steam edition: ${r.granted.map((id) => itemOf(id)?.name ?? id).join(', ')}. Choose them when you sit down.`
    if (r.error === 'steam-claimed-elsewhere') offerSwitch(status, n, desk.steamTicket, switched)
  } catch (e) { console.warn('Steam figures not claimed', e) }
}

/**
 * This Steam account is already linked to another game account (played on
 * another computer, say): offer to switch to it. The account on this device
 * is left as it is.
 */
function offerSwitch(status: HTMLElement, net: Net, steamTicket: () => Promise<{ ticket: string; kind: string } | null>, switched: () => void) {
  const go2 = h('button', { type: 'button', class: 'ghost small' }, 'Switch to it') as HTMLButtonElement
  status.replaceChildren('Your Steam account already plays as another account here, with its own chips and figures. ', go2)
  go2.onclick = async () => {
    go2.disabled = true
    try {
      const t = await steamTicket()
      const r = t ? await net.claimSteamItems(t.ticket, t.kind, true) : null
      if (!r?.token) { status.textContent = 'Could not switch accounts just now.'; return }
      await switchAccount(r.token)
      status.textContent = 'Switched to the account your Steam account plays as.'
      switched()
    } catch { status.textContent = 'Could not switch accounts just now.' }
  }
}

/**
 * Online play, Phase C: heads-up quick play against another person.
 *
 * Two parts. The LOBBY shows the player's chips and when the next top-up
 * comes, and finds a table. The TABLE draws what the server writes to
 * tables/{id} and the player's own two cards, and sends intents: it never
 * works out a hand, a pot or a winner itself (ONLINE-PLAN.md). It is the
 * campaign's plain table (the same felt, banners, cards and colour-coded
 * buttons, the raise slider that snaps to fives) without the room, the
 * figures or anyone's words: online there are no tells to read (rule 3),
 * and no chat or emotes (NOT BUILDING).
 *
 * Time moves on only when someone asks: when the table's `dueAt` passes on
 * this device's clock, the screen calls `tick` (both players' screens do;
 * the server plays it once). A clock running behind only makes that tick
 * late; one running ahead is ignored by the server and tried again.
 */
import solverPkg from 'pokersolver'
import type { Action, PublicHand } from '../../server/src/hand'
import { formatChips, h } from '../dom.js'
import { drawTower } from '../fx.js'
import { USE_EMULATORS } from '../online/config.js'
import { type Net, type PrivateCards, type TableDoc, connect } from '../online/net.js'
import * as sound from '../sound.js'
import { header } from './shared.js'
import { cardEl } from './table.js'

const { Hand } = solverPkg as any

/** server/src/hand.ts TURN_MS: only for drawing the clock. The server keeps time. */
const TURN_MS = 30_000
const SUITS: Record<string, 'clubs' | 'diamonds' | 'hearts' | 'spades'> = { c: 'clubs', d: 'diamonds', h: 'hearts', s: 'spades' }
const card = (code: string | null) => cardEl(code ? ({ rank: code[0], suit: SUITS[code[1]] } as Parameters<typeof cardEl>[0]) : null)
const clockTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** "a pair of Kings", from the cards a showdown turned over. */
function handName(cards: string[], board: string[]): string {
  try {
    const d: string = Hand.solve([...cards, ...board]).descr
    return d.replace(/^Pair, (.*)'s$/, 'a pair of $1s').replace(/^Two Pair, /, 'two pair, ')
  } catch { return 'a hand' }
}

const REFUSED: Record<string, string> = {
  'too-late': 'Too late: your time ran out.',
  'not-your-turn': 'It is not your turn.',
  stale: 'The table moved on; try again.',
  'bad-amount': 'That bet size is not allowed.',
  insufficient: 'Not enough chips for a seat.',
  'refund-debt': 'Your account has an unpaid refund; contact support.',
  'no-hand': 'No hand is being played.',
}

export function onlineScreen(root: HTMLElement): () => void {
  let alive = true
  let net: Net | null = null
  let table: TableDoc | null = null
  let mine: PrivateCards | null = null
  let watching: (() => void)[] = []
  let pending = false
  let lastTick = 0
  let leaveArmed = 0
  let prev: PublicHand | null = null
  const screen = h('div', { class: 'online-root' })
  root.append(screen)

  // ---- The lobby ----------------------------------------------------------------

  async function lobby(note = '') {
    stopWatching()
    table = null
    const status = h('p', { class: 'online-note', 'aria-live': 'polite' }, note || 'Connecting…')
    const chips = h('div', { class: 'online-chips' })
    const topup = h('p', { class: 'online-note' })
    const find = h('button', { type: 'button', class: 'menu-item primary', disabled: true }, h('span', null, 'Find a table'), h('small', null, 'Heads up · 2,000 chips · blinds 10/20'))
    screen.replaceChildren(h('div', { class: 'screen online-lobby' },
      header('Play online', '/'),
      h('section', { class: 'online-panel' }, chips, topup, find, status,
        h('p', { class: 'online-note small' }, 'Play money only. Chips have no cash value and cannot be cashed out.'))))
    try {
      net = await connect()
      const w = await net.wallet()
      if (!alive) return
      chips.replaceChildren(h('b', null, formatChips(w.wallet)), h('span', null, ' chips'))
      topup.textContent = w.atTables > 0
        ? `${formatChips(w.atTables)} at your table.`
        : w.toppedUp
          ? `Topped up to 2,000. Next top-up ${clockTime(w.nextTopUp)}.`
          : `Below 2,000? You are topped up to 2,000 at ${clockTime(w.nextTopUp)}.`
      find.disabled = false
      if (w.atTables > 0) (find.firstChild as HTMLElement).textContent = 'Return to your table'
      if (!note) status.textContent = ''
      find.onclick = () => seat(status, find)
    } catch (e) {
      if (!alive) return
      status.textContent = USE_EMULATORS
        ? 'Could not reach the online server. (Developers: cd server && npm run emulators.)'
        : 'Could not reach the online server. Check your connection and try again.'
      console.error(e)
    }
  }

  async function seat(status: HTMLElement, button: HTMLButtonElement) {
    if (!net) return
    button.disabled = true
    status.textContent = 'Finding a table…'
    try {
      const r = await net.quickSeat()
      if (!alive) return
      if (r.error) {
        const w = await net.wallet()
        status.textContent = r.error === 'insufficient'
          ? `A seat costs 2,000 chips; you have ${formatChips(w.wallet)}. Below 2,000, you are topped up to 2,000 at ${clockTime(w.nextTopUp)}.`
          : REFUSED[r.error] ?? `Could not sit down (${r.error}).`
        button.disabled = false
        return
      }
      enter(r.tableId!)
    } catch (e) {
      status.textContent = 'Could not reach the online server.'
      button.disabled = false
      console.error(e)
    }
  }

  // ---- The table ------------------------------------------------------------------

  const els = {
    where: h('span', { class: 'meta' }),
    leave: h('button', { type: 'button', class: 'ghost small leave' }, 'Leave'),
    opponents: h('section', { class: 'opponents', 'aria-label': 'Opponent' }),
    oppName: h('span', { class: 'seat-name' }, 'Opponent'),
    oppDealer: h('span', { class: 'dealer-btn', hidden: true, title: 'Dealer' }, 'D'),
    oppCards: h('div', { class: 'cards' }),
    oppStack: h('span', { class: 'stack' }),
    oppTower: h('span', { class: 'pile tower', 'aria-hidden': 'true' }),
    oppBet: h('div', { class: 'bet empty' }, h('span', { class: 'pile' }), h('span', { class: 'amt' })),
    oppLast: h('div', { class: 'last' }),
    clock: h('div', { class: 'online-clock', hidden: true }, h('i')),
    clockText: h('div', { class: 'online-status', 'aria-live': 'polite' }),
    board: h('div', { class: 'board', 'aria-label': 'Community cards' }),
    pot: h('span', { class: 'pot-value' }, '0'),
    youDealer: h('span', { class: 'dealer-btn', hidden: true, title: 'Dealer' }, 'D'),
    youStack: h('span', { class: 'stack' }),
    youTower: h('span', { class: 'pile tower', 'aria-hidden': 'true' }),
    youCards: h('div', { class: 'you-cards', 'aria-label': 'Your cards' }),
    youBet: h('div', { class: 'bet empty' }, h('span', { class: 'pile' }), h('span', { class: 'amt' })),
    prompt: h('div', { class: 'prompt' }),
    buttons: h('div', { class: 'buttons' }),
    raiseRow: h('div', { class: 'raise-row', hidden: true }),
    slider: h('input', { type: 'range', class: 'raise-slider', 'aria-label': 'Bet size' }) as HTMLInputElement,
    sliderWrap: h('div', { class: 'raise-slider-wrap' }),
    sliderTicks: h('div', { class: 'raise-ticks', 'aria-hidden': 'true' }),
    sliderTag: h('span', { class: 'raise-tag', 'aria-hidden': 'true' }),
    quick: h('div', { class: 'quick-sizes' }),
    raiseConfirm: h('button', { type: 'button', class: 'act-bet' }, 'Confirm'),
    raiseCancel: h('button', { type: 'button', class: 'ghost', title: 'Cancel', 'aria-label': 'Cancel' }, '✕'),
    over: h('div', { class: 'online-over', hidden: true }),
  }
  els.sliderWrap.append(els.sliderTicks, els.slider, els.sliderTag)
  els.raiseRow.append(els.quick, els.sliderWrap, els.raiseConfirm, els.raiseCancel)
  els.opponents.append(h('div', { class: 'seat' },
    h('div', { class: 'seat-head banner' }, els.oppDealer, els.oppName),
    h('div', { class: 'hand-row' }, els.oppCards, h('div', { class: 'purse' }, els.oppTower, els.oppStack), els.oppBet),
    els.oppLast))
  const tableView = h('div', { class: 'table-screen online-table' },
    h('header', { class: 'table-bar' }, els.leave, h('div', { class: 'where' }, h('b', null, 'Online'), h('span', { class: 'tag' }, 'heads up'), els.where), h('span')),
    h('main', { class: 'felt' },
      els.opponents,
      h('section', { class: 'middle' }, els.clock, els.clockText, els.board,
        h('div', { class: 'pot' }, h('span', { class: 'label' }, 'POT'), ' ', els.pot)),
      h('section', { class: 'you' },
        h('div', { class: 'you-info' }, h('div', { class: 'you-tag banner' }, els.youDealer, h('span', { class: 'you-name' }, 'You')),
          h('div', { class: 'purse' }, els.youTower, els.youStack)),
        els.youCards, els.youBet),
      h('section', { class: 'controls', 'aria-label': 'Your actions' }, els.prompt, els.buttons, els.raiseRow),
      els.over))

  function enter(tableId: string) {
    stopWatching()
    prev = null
    mine = null
    screen.replaceChildren(tableView)
    els.over.hidden = true
    watching.push(net!.watchTable(tableId, (t) => { table = t; render() }))
    watching.push(net!.watchCards(tableId, (c) => { mine = c; render() }))
  }

  function stopWatching() {
    for (const stop of watching) stop()
    watching = []
  }

  const myChair = () => (table && net ? table.seats.findIndex((s) => s?.uid === net!.uid) : -1)

  function setBet(el: HTMLElement, n: number) {
    el.classList.toggle('empty', !n)
    ;(el.lastChild as HTMLElement).textContent = n ? formatChips(n) : ''
  }

  function render() {
    if (!alive || !table || !net) return
    const t = table
    const me = myChair()
    if (t.closed || me < 0) return finished(t, me)
    const hand = t.hand && t.handId === t.hand.handId ? t.hand : null
    const live = hand && !hand.result ? hand : null
    const opp = t.seats.findIndex((s, i) => s && i !== me)
    els.where.textContent = ` · hand ${t.handNo || '–'} · blinds ${t.smallBlind}/${t.bigBlind}`
    const seatOf = (i: number) => (live ? live.seats[i] : null)
    const stackOf = (i: number) => seatOf(i)?.stack ?? t.seats[i]?.stack ?? 0
    const total = t.seats.reduce((a, s) => a + (s?.stack ?? 0), 0) || 4000

    // The opponent.
    els.opponents.hidden = opp < 0
    if (opp >= 0) {
      els.oppStack.textContent = formatChips(stackOf(opp))
      drawTower(els.oppTower, stackOf(opp), total, 3)
      setBet(els.oppBet, seatOf(opp)?.bet ?? 0)
      els.oppDealer.hidden = !hand || hand.button !== opp
      const shown = hand?.result?.shown.find((x) => x.seat === opp)
      const s = hand?.seats[opp]
      els.oppCards.replaceChildren(...(shown ? shown.cards.map(card) : live && s && !s.folded ? [card(null), card(null)] : []))
      els.oppLast.textContent = s?.folded ? 'Folded' : live && s?.allIn ? 'All in' : t.seats[opp]?.leaving ? 'Leaving' : ''
      ;(els.opponents.firstChild as HTMLElement).classList.toggle('acting', live?.toAct === opp)
    }
    // You.
    els.youStack.textContent = formatChips(stackOf(me))
    drawTower(els.youTower, stackOf(me), total, 4)
    setBet(els.youBet, seatOf(me)?.bet ?? 0)
    els.youDealer.hidden = !hand || hand.button !== me
    const myCards = mine && hand && mine.handId === hand.handId ? mine.cards : []
    els.youCards.replaceChildren(...(hand?.seats[me]?.folded ? [] : myCards.map(card)))
    // The middle.
    els.board.replaceChildren(...(hand?.board ?? []).map(card))
    els.pot.textContent = formatChips(live ? live.pot + live.seats.reduce((a, s) => a + (s?.bet ?? 0), 0) : 0)

    sounds(hand, me)
    prev = hand
    controls(t, hand, live, me, opp)
  }

  /** Card, chip and turn sounds from what changed since the last view. */
  function sounds(hand: PublicHand | null, me: number) {
    if (!hand) return
    if (!prev || prev.handId !== hand.handId) { sound.shuffle(); sound.deal(0.4); sound.deal(0.55) }
    else if (hand.version > prev.version || (hand.result && !prev.result)) {
      const bets = (v: PublicHand) => v.seats.reduce((a, s) => a + (s?.bet ?? 0), 0) + v.pot
      const folded = hand.seats.some((s, i) => s?.folded && !prev!.seats[i]?.folded)
      if (folded) sound.muck()
      else if (bets(hand) > bets(prev)) sound.chips(Math.max(1, Math.round((bets(hand) - bets(prev)) / 50)))
      else if (!hand.result) sound.knock()
      if (hand.board.length > prev.board.length) sound.flip(0.2)
      if (hand.result && !prev.result) sound.sweep(4, 0.5)
    }
    if (!hand.result && hand.toAct === me && (!prev || prev.toAct !== me || prev.version !== hand.version || prev.handId !== hand.handId)) sound.yourTurn()
  }

  function controls(t: TableDoc, hand: PublicHand | null, live: PublicHand | null, me: number, opp: number) {
    const leaving = t.seats[me]?.leaving
    els.buttons.replaceChildren()
    const myTurn = !!live && live.toAct === me && !pending
    if (!myTurn) closeRaise()
    if (leaving) {
      els.prompt.textContent = 'You leave after this hand. Your turns check, or fold.'
    } else if (opp < 0) {
      els.prompt.textContent = 'Waiting for an opponent…'
    } else if (hand?.result) {
      els.prompt.textContent = resultText(hand, me)
    } else if (live && live.toAct !== me) {
      els.prompt.textContent = 'Your opponent is thinking.'
    } else if (live && myTurn) {
      turn(live, me)
    } else if (!live) {
      els.prompt.textContent = 'Shuffling…'
    }
  }

  function resultText(hand: PublicHand, me: number): string {
    const r = hand.result!
    const won = r.net[me]
    const mineShown = r.shown.find((x) => x.seat === me)
    const theirs = r.shown.find((x) => x.seat !== me)
    const what = (x: typeof mineShown) => (x ? ` with ${handName(x.cards, r.board)}` : '')
    if (won > 0) return `You win ${formatChips(won)}${what(mineShown)}.`
    if (won < 0) return r.shown.length ? `Your opponent wins${what(theirs)}.` : 'Your opponent takes the pot.'
    return r.shown.length ? `Split pot${what(mineShown)}.` : 'Hand over.'
  }

  function turn(v: PublicHand, me: number) {
    const s = v.seats[me]!
    const top = Math.max(...v.seats.map((x) => x?.bet ?? 0))
    const toCall = Math.max(0, top - s.bet)
    const legal = v.legal!
    els.prompt.textContent = toCall > 0 ? `${formatChips(Math.min(toCall, s.stack))} to call` : 'Check or bet'
    const b = (label: string, cls: string, fn: () => void) => h('button', { type: 'button', class: cls, onclick: fn }, label)
    if (legal.actions.includes('fold') && !legal.actions.includes('check')) els.buttons.append(b('Fold', 'act-fold', () => send(v, 'fold')))
    if (legal.actions.includes('check')) els.buttons.append(b('Check', 'act-stay', () => send(v, 'check')))
    if (legal.actions.includes('call')) {
      const amount = Math.min(toCall, s.stack)
      els.buttons.append(b(amount >= s.stack ? `Call all in (${formatChips(amount)})` : `Call ${formatChips(amount)}`, 'act-stay', () => send(v, 'call')))
    }
    const raise: Action | null = legal.actions.includes('raise') ? 'raise' : legal.actions.includes('bet') ? 'bet' : null
    if (raise && legal.max! >= legal.min!) els.buttons.append(b(raise === 'bet' ? 'Bet…' : 'Raise…', 'act-bet', () => openRaise(v, me, raise, toCall)))
  }

  function closeRaise() {
    els.raiseRow.hidden = true
    els.buttons.hidden = false
  }

  /** The campaign's raise panel (table.ts openRaise): "raise to" sizes,
   *  snapping to fives, the least raise and all in reachable exactly. */
  function openRaise(v: PublicHand, me: number, action: Action, toCall: number) {
    const min = v.legal!.min!, max = v.legal!.max!
    const s = els.slider
    els.raiseRow.hidden = false
    els.buttons.hidden = true
    s.min = String(min)
    s.max = String(max)
    s.step = '1'
    const clamp = (x: number) => Math.min(max, Math.max(min, Math.round(x)))
    const snap = (x: number) => (x >= max ? max : clamp(Math.round(x / 5) * 5))
    const pot = v.pot + v.seats.reduce((a, x) => a + (x?.bet ?? 0), 0)
    const to = (frac: number) => clamp(v.seats[me]!.bet + toCall + frac * (pot + toCall))
    const sizes: [string, number][] = [['½ pot', snap(to(0.5))], ['Pot', snap(to(1))], ['All in', max]]
    s.value = String(snap(to(0.6)))
    const verb = action === 'raise' ? 'Raise to' : 'Bet'
    const at = (x: number) => (x - min) / Math.max(1, max - min)
    let last = Number(s.value)
    const sync = () => {
      const x = snap(Number(s.value))
      s.value = String(x)
      const p = at(x)
      els.sliderWrap.style.setProperty('--p', `${(p * 100).toFixed(2)}%`)
      els.sliderWrap.style.setProperty('--f', p.toFixed(4))
      els.sliderWrap.style.setProperty('--fill', `hsl(${(140 - 125 * p).toFixed(0)} 62% ${(44 + 8 * Math.sin(Math.PI * p)).toFixed(0)}%)`)
      els.sliderWrap.classList.toggle('all-in', x >= max)
      els.sliderTag.textContent = formatChips(x)
      els.raiseConfirm.textContent = x >= max ? `All in ${formatChips(x)}` : `${verb} ${formatChips(x)}`
      els.raiseConfirm.classList.toggle('all-in', x >= max)
      for (const q of els.quick.children) q.classList.toggle('on', Number((q as HTMLElement).dataset.v) === x)
      if (x !== last) sound.tick()
      last = x
    }
    els.quick.replaceChildren(...sizes.map(([label, x]) =>
      h('button', { type: 'button', class: 'ghost small', dataset: { v: String(x) }, onclick: () => { s.value = String(x); sync() } }, label)))
    els.sliderTicks.replaceChildren(...sizes.slice(0, 2).filter(([, x]) => x > min && x < max)
      .map(([, x]) => h('i', { style: `left:${(at(x) * 100).toFixed(2)}%` })))
    s.oninput = sync
    s.onkeydown = (ev) => {
      const d = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 5 : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -5 : 0
      if (!d) return
      ev.preventDefault()
      s.value = String(snap(Number(s.value) + d))
      sync()
    }
    els.raiseConfirm.onclick = () => send(v, action, Number(s.value))
    els.raiseCancel.onclick = closeRaise
    sync()
    s.focus()
  }

  async function send(v: PublicHand, action: Action, amount?: number) {
    if (!net || !table || pending) return
    pending = true
    closeRaise()
    els.buttons.replaceChildren()
    els.prompt.textContent = '…'
    try {
      const r = await net.act(table.id, { handId: v.handId, action, expectedVersion: v.version, ...(amount !== undefined ? { amount } : {}) })
      if (r.error) els.clockText.textContent = REFUSED[r.error] ?? `Refused (${r.error}).`
    } catch (e) {
      els.clockText.textContent = 'Could not reach the server; trying again shortly.'
      console.error(e)
    } finally {
      pending = false
      render()
    }
  }

  /** The table closed, or this player is no longer at it. */
  function finished(t: TableDoc, me: number) {
    stopWatching()
    els.clock.hidden = true
    els.clockText.textContent = ''
    els.prompt.textContent = ''
    // A table that closes at the end of a hand closes in the same step that
    // settles it: show how that hand ended before saying so.
    const hand = t.hand
    const chair = hand?.result && net ? hand.seats.findIndex((s) => s?.uid === net!.uid) : -1
    let ending: HTMLElement | null = null
    if (hand?.result && chair >= 0) {
      const opp = hand.seats.findIndex((s, i) => s && i !== chair)
      const shown = hand.result.shown.find((x) => x.seat === opp)
      els.board.replaceChildren(...hand.result.board.map(card))
      if (shown) els.oppCards.replaceChildren(...shown.cards.map(card))
      els.pot.textContent = '0'
      setBet(els.youBet, 0)
      setBet(els.oppBet, 0)
      els.youStack.textContent = formatChips(hand.seats[chair]!.stack)
      if (opp >= 0) els.oppStack.textContent = formatChips(hand.seats[opp]!.stack)
      ending = h('p', { class: 'online-ending' }, resultText(hand, chair))
    }
    const why = me >= 0 ? 'The table has closed.' : t.closed ? 'The table has closed; your chips are back in your wallet.' : 'You have left the table; your chips are back in your wallet.'
    els.over.replaceChildren(h('div', { class: 'online-over-box' },
      ending,
      h('p', null, why),
      h('button', { type: 'button', class: 'menu-item primary', onclick: () => lobby() }, h('span', null, 'Back to the lobby'))))
    els.over.hidden = false
    closeRaise()
    els.buttons.replaceChildren()
  }

  els.leave.onclick = async () => {
    if (!net || !table) return lobby()
    const inHand = table.hand && !table.hand.result && table.hand.seats[myChair()] && !table.hand.seats[myChair()]!.folded
    if (inHand && Date.now() - leaveArmed > 5000) {
      leaveArmed = Date.now()
      els.leave.textContent = 'Leave? Tap again'
      setTimeout(() => { els.leave.textContent = 'Leave' }, 5000)
      return
    }
    els.leave.textContent = 'Leave'
    const r = await net.leave(table.id).catch(() => ({ error: 'offline' }))
    if (r.error === 'not-seated') lobby()
  }

  // ---- The clock: draw the turn's time, tick when something is due -------------------

  const clock = setInterval(() => {
    if (!alive || !table || !net || table.closed) return
    const now = Date.now()
    const live = table.hand && !table.hand.result ? table.hand : null
    if (live?.deadline) {
      const left = Math.max(0, live.deadline - now)
      els.clock.hidden = false
      ;(els.clock.firstChild as HTMLElement).style.width = `${(100 * left / TURN_MS).toFixed(1)}%`
      els.clock.classList.toggle('urgent', left < 8000)
      const mineToAct = live.toAct === myChair()
      els.clockText.textContent = `${mineToAct ? 'Your turn' : 'Opponent'} · ${Math.ceil(left / 1000)}s`
    } else {
      els.clock.hidden = true
      els.clockText.textContent = table.nextHandAt && table.hand?.result
        ? `Next hand in ${Math.max(0, Math.ceil((table.nextHandAt - now) / 1000))}`
        : ''
    }
    if (table.dueAt && now >= table.dueAt + 250 && now - lastTick > 2500) {
      lastTick = now
      net.tick(table.id).catch((e) => console.error(e))
    }
  }, 250)

  const keys = (ev: KeyboardEvent) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target instanceof HTMLInputElement && ev.key !== 'Escape') return
    if (ev.key === 'Escape') { closeRaise(); return }
    const byKey: Record<string, string> = { f: 'act-fold', c: 'act-stay', r: 'act-bet' }
    const cls = byKey[ev.key.toLowerCase()]
    const btn = cls ? els.buttons.querySelector<HTMLButtonElement>(`.${cls}`) : null
    if (btn && !els.buttons.hidden) { ev.preventDefault(); btn.click() }
  }
  document.addEventListener('keydown', keys)

  lobby()

  return () => {
    alive = false
    clearInterval(clock)
    stopWatching()
    document.removeEventListener('keydown', keys)
  }
}

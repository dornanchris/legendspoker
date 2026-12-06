/**
 * Online play: a table of two to five people.
 *
 * Routes: `#/online/pick/quick|start/STAKE` and `#/online/pick/join/CODE` are the figure picker
 * (online-pick.ts), which every way to a table goes through from the map's
 * Online card (online-card.ts); once seated, the table is shown here and the
 * address becomes `#/online`, which a reload opens straight back at the
 * player's seat. There is no "return to your table" anywhere else: leaving
 * this screen leaves the table, and a player whose screen stops checking in
 * (`here`, every HERE_MS) is taken off it by the server after 90 seconds
 * (server/src/tables.ts, ABSENT_MS), so nobody waits on an empty chair.
 *
 * The TABLE draws what the server writes to tables/{id} and the player's own
 * two cards, and sends intents: it never works out a hand, a pot or a winner
 * itself (ONLINE-PLAN.md). It is the campaign's table: the room, Death
 * dealing, banners, cards and chips, the colour-coded buttons and the raise
 * slider that snaps to fives. No tells (rule 3) and no chat or emotes (NOT
 * BUILDING). Each player is shown by the first name they signed the
 * invitation with (online/names.ts), or a guest name.
 *
 * Every snapshot is PRESENTED, not just drawn: the screen keeps what it shows
 * (`shown`) apart from what the server says, and plays the difference out on
 * its own clock, as the campaign's presentation queue does: cards fly out of
 * Death's deck, bets slide from a stack to the felt, each street is raked into
 * the pot, the board is dealt and turned, hands turn over at a showdown and
 * the pot slides to the winner. Snapshots that arrive while it plays are
 * caught up quicker. The player's own move is shown the moment it is made
 * (their chips go in at once) and the server's answer only confirms it; a
 * refusal puts the table back as the server has it.
 *
 * Time moves on only when someone asks: when the table's `dueAt` passes on
 * the server's clock (as near as this device can tell from the replies), one
 * screen calls `tick`, the others a moment later if nothing happened; the
 * server plays it once.
 *
 * A table that breaks up (everyone else left) cashes the last player out;
 * their screen looks for another table at once, unless they chose to leave.
 *
 * Out of chips, the seat is held for a minute (tables.ts REBUY_MS): the
 * controls offer to buy back in for the table's buy-in from the wallet, to
 * buy chips first (online-store.ts), or to leave. The blinds never change at
 * a table (server/src/stakes.ts); the bar says them and the buy-in.
 */
import solverPkg from 'pokersolver'
import type { Action, PublicHand } from '../../server/src/hand'
import { formatChips, go, h } from '../dom.js'
import { centre, chipCount, chipDisc, drawPile, drawTower, flightColours, flipOver, fly, type Pt } from '../fx.js'
import { type Net, type PrivateCards, type TableDoc, connect } from '../online/net.js'
import { seatNames } from '../online/names.js'
import { noteStack, remindersHere } from '../online/remind.js'
import * as telemetry from '../online/telemetry.js'
import { PUPPETS, ROOMS } from '../puppet/cast.js'
import { DEALER, PRIO, type Prio, type SeatSpot, Stage } from '../puppet/stage.js'
import * as sound from '../sound.js'
import * as store from '../store.js'
import { type How, pickScreen } from './online-pick.js'
import { REFUSED, clockTime, puppetOf, seatAs, shareCode } from './online-words.js'
import { chipStore } from './online-store.js'
import { seatWith } from '../../server/src/stakes'
import { cardEl } from './table.js'

/** The room online tables are staged in: the tour's first, so it gives
 *  nothing away. One line to change. */
const ONLINE_ROOM = 'white_house'
/** Which of the room's four chairs the others sit in, by how many there are,
 *  so they spread round Death (rooms draw spots only for four). One: the
 *  chair right of Death, as the campaign's heads-up table seats its opponent. */
const CHAIRS: Record<number, number[]> = { 0: [], 1: [2], 2: [1, 2], 3: [0, 1, 3], 4: [0, 1, 2, 3] }
/** Heads up, the player is SEEN, as in the campaign (table.ts headsUp): their
 *  own figure in the room's second chair, across Death from the one other.
 *  Drawn in the colour their seat keeps, so they see what the other sees. */
const YOU_CHAIR = 1

const { Hand } = solverPkg as any

/** server/src/hand.ts TURN_MS: only for drawing the clock. The server keeps time. */
const TURN_MS = 30_000
/** server/src/tables.ts REBUY_MS: how long a busted seat is held, for its countdown. */
const REBUY_MS = 60_000
/** How long a broken-up table's message stays before looking for another. */
const REQUEUE_MS = 2_500
/** The screen that asks first when something is due, and the rest after it. */
const TICK_FIRST_MS = 120
const TICK_BACKUP_MS = 1_300
/** How often a seated screen tells the server its player is still here. The
 *  server takes a player off after 90 s without one (tables.ts ABSENT_MS). */
const HERE_MS = 20_000
/** The presentation clock (ms), a little brisker than the campaign's: a hand
 *  online waits on people, and the motion should never add to that. */
const MOVE = {
  dealFlight: 240, dealGap: 55, flip: 220, chips: 300, sweep: 320, muck: 300,
  boardFlight: 260, boardGap: 60, flopGap: 140, runout: 650, reveal: 380, collect: 520,
}
/** Snapshots that pile up while one plays are shown this much quicker. */
const HURRY = 0.35

const SUITS: Record<string, 'clubs' | 'diamonds' | 'hearts' | 'spades'> = { c: 'clubs', d: 'diamonds', h: 'hearts', s: 'spades' }
const card = (code: string | null) => cardEl(code ? ({ rank: code[0], suit: SUITS[code[1]] } as Parameters<typeof cardEl>[0]) : null)
const nudge = (p: Pt, by: number): Pt => ({ x: p.x + (Math.random() * 2 - 1) * by, y: p.y + (Math.random() * 2 - 1) * by })
const sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, Math.max(0, ms)))
const sum = (xs: number[]) => xs.reduce((a, b) => a + (b || 0), 0)

const MANY: Record<string, string> = { A: 'Aces', K: 'Kings', Q: 'Queens', J: 'Jacks', T: 'Tens', 9: 'Nines', 8: 'Eights', 7: 'Sevens', 6: 'Sixes', 5: 'Fives', 4: 'Fours', 3: 'Threes', 2: 'Twos' }
const ONE: Record<string, string> = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: 'Ten', 9: 'Nine', 8: 'Eight', 7: 'Seven', 6: 'Six', 5: 'Five', 4: 'Four', 3: 'Three', 2: 'Two' }

/** "a pair of Kings", "a flush, Ace high", from the cards a showdown turned
 *  over (pokersolver says "Pair, K's" and "Flush, Ah High"). */
function handName(cards: string[], board: string[]): string {
  try {
    const words = (Hand.solve([...cards, ...board]).descr as string)
      .replace(/\b([2-9TJQKA])'s/g, (_, r) => MANY[r])
      .replace(/\b([2-9TJQKA])[cdhs]? High/g, (_, r) => `${ONE[r]} high`)
      .replace(/ & /g, ' and ')
    const [kind, rest = ''] = words.split(/, (.+)/)
    switch (kind) {
      case 'Pair': return `a pair of ${rest}`
      case 'Two Pair': return `two pair, ${rest}`
      case 'Three of a Kind': return `three ${rest}`
      case 'Straight': return `a straight, ${rest}`
      case 'Flush': return `a flush, ${rest}`
      case 'Full House': return `a full house, ${rest}`
      case 'Four of a Kind': return `four ${rest}`
      case 'Straight Flush': return `a straight flush, ${rest}`
      case 'Royal Flush': return 'a royal flush'
      default: return words // high card: "Ace high"
    }
  } catch { return 'a hand' }
}

/** One opponent's plate: the campaign's seat markup. */
type SeatEls = { root: HTMLElement; name: HTMLElement; dealer: HTMLElement; cards: HTMLElement; purse: HTMLElement; stack: HTMLElement; tower: HTMLElement; bet: HTMLElement; last: HTMLElement }

function betSpot(): HTMLElement {
  return h('div', { class: 'bet empty' }, h('span', { class: 'pile' }), h('span', { class: 'amt' }))
}

function seatEls(): SeatEls {
  const s: SeatEls = {
    root: h('div', { class: 'seat' }),
    name: h('span', { class: 'seat-name' }),
    dealer: h('span', { class: 'dealer-btn', hidden: true, title: 'Dealer' }, 'D'),
    cards: h('div', { class: 'cards' }),
    purse: h('div', { class: 'purse' }),
    stack: h('span', { class: 'stack' }),
    tower: h('span', { class: 'pile tower', 'aria-hidden': 'true' }),
    bet: betSpot(),
    last: h('div', { class: 'last' }),
  }
  s.purse.append(s.tower, s.stack)
  s.root.append(
    h('div', { class: 'seat-head banner' }, s.dealer, s.name),
    h('div', { class: 'hand-row' }, s.cards, s.purse, s.bet),
    s.last)
  return s
}

/** What the screen shows of the hand, kept apart from what the server says. */
type Shown = {
  handId: string | null
  version: number
  stacks: number[]
  bets: number[]
  pot: number
  board: string[]
  folded: Set<number>
  /** Chairs with cards in front of them (face down, or turned over). */
  dealt: Set<number>
  result: boolean
}
const blank = (): Shown => ({ handId: null, version: -1, stacks: [], bets: [], pot: 0, board: [], folded: new Set(), dealt: new Set(), result: false })

export function onlineScreen(root: HTMLElement, params: string[]): () => void {
  let alive = true
  let net: Net | null = null
  /** The latest table the server wrote: the truth. */
  let table: TableDoc | null = null
  let mine: PrivateCards | null = null
  let watching: (() => void)[] = []
  /** This player's move is on its way: no buttons until the server has it. */
  let pending: { handId: string; version: number } | null = null
  let lastTick = 0
  let leaveArmed = 0
  /** This player asked to leave: when the table lets them go, back to the map. */
  let leftOnPurpose = false
  /** The name each player was last shown under at this table, for once they have gone. */
  const shownAs = new Map<string, string>()
  let requeue: ReturnType<typeof setTimeout> | null = null
  let pickDone: (() => void) | null = null
  /** A snapshot of this table has been presented: from then on, new hands are dealt in front of the player. */
  let seenTable = false
  /** The stake of the table last seen: a broken-up table's player is seated again at the same one. */
  let stakeId: string | undefined
  /** This player was out of chips at the last look: if the seat goes, that is why. */
  let wasBusted = false
  /** The wallet, read when the player busts (for the buy-back-in offer). */
  let bank: Awaited<ReturnType<Net['wallet']>> | null = null
  let bankFor = ''
  /** A line in the status row that the clock leaves alone until it expires (a refusal, "Copied"). */
  let noticeUntil = 0
  const notice = (msg: string) => { els.clockText.textContent = msg; noticeUntil = Date.now() + 4500 }
  const plates = new Map<number, SeatEls>()
  const screen = h('div', { class: 'online-root' })
  root.append(screen)

  if (!store.get().player) { go('/invite'); return () => {} }

  // ---- Which page --------------------------------------------------------------

  if (params[0] === 'pick') {
    const how = (['quick', 'start', 'join'].includes(params[1]) ? params[1] : 'quick') as How
    const arg = params[2] ?? ''
    pickDone = pickScreen(screen, how, how === 'join' ? arg.toUpperCase() : '', how === 'join' ? undefined : arg || store.get().settings.onlineStake, (n, tableId) => {
      net = n
      pickDone?.()
      pickDone = null
      // the table's own address: a reload comes straight back to this seat
      history.replaceState(null, '', '#/online')
      enter(tableId)
    })
  } else void rejoin()

  /** `#/online`: back to the seat this player has, or to the map's Online card. */
  async function rejoin() {
    screen.replaceChildren(h('div', { class: 'screen online-wait' }, h('p', { class: 'online-note' }, 'Finding your seat…')))
    try {
      net = await connect()
      const w = await net.wallet()
      if (!alive) return
      if (w.seatedAt) enter(w.seatedAt)
      else go('/tour/online')
    } catch (e) {
      console.error(e)
      if (alive) screen.replaceChildren(h('div', { class: 'screen online-wait' },
        h('p', { class: 'online-note' }, 'Could not reach the online server. Check your connection and try again.'),
        h('button', { type: 'button', class: 'ghost', onclick: () => go('/tour/online') }, 'Back to the map')))
    }
  }

  /** Straight to another quick-play table (the last one broke up), as the same figure. */
  async function seatAgain(note: HTMLElement) {
    if (!net) return
    try {
      const r = await net.quickSeat(seatAs(), stakeId)
      if (!alive) return
      if (r.error) { note.textContent = r.error === 'insufficient' ? 'Not enough chips for another seat at these stakes.' : REFUSED[r.error] ?? `Could not sit down (${r.error}).`; return }
      if (!r.reconnected) telemetry.track('online_queue', { outcome: 'seated', waitMs: 0 })
      enter(r.tableId!)
    } catch (e) {
      note.textContent = 'Could not reach the online server.'
      console.error(e)
    }
  }

  // ---- The table ------------------------------------------------------------------

  const els = {
    where: h('span', { class: 'meta' }),
    kind: h('span', { class: 'tag' }, 'quick play'),
    share: h('button', { type: 'button', class: 'ghost small online-share-btn', hidden: true }, 'Share code'),
    leave: h('button', { type: 'button', class: 'ghost small leave' }, 'Leave'),
    opponents: h('section', { class: 'opponents', 'aria-label': 'Other players' }),
    clock: h('div', { class: 'online-clock', hidden: true }, h('i')),
    clockText: h('div', { class: 'online-status', 'aria-live': 'polite' }),
    board: h('div', { class: 'board', 'aria-label': 'Community cards' }),
    handName: h('div', { class: 'hand-name', 'aria-hidden': 'true' }),
    pot: h('span', { class: 'pot-value' }, '0'),
    potPile: h('span', { class: 'pile', 'aria-hidden': 'true' }),
    youDealer: h('span', { class: 'dealer-btn', hidden: true, title: 'Dealer' }, 'D'),
    youName: h('span', { class: 'you-name' }, 'You'),
    youStack: h('span', { class: 'stack' }),
    youTower: h('span', { class: 'pile tower', 'aria-hidden': 'true' }),
    youPurse: h('div', { class: 'purse' }),
    youCards: h('div', { class: 'you-cards', 'aria-label': 'Your cards' }),
    youBet: betSpot(),
    youLast: h('div', { class: 'last you-last' }),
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
    /** The chip packs, over the table (online-store.ts). */
    store: h('div', { class: 'online-over', hidden: true }),
    fx: h('div', { class: 'fx', 'aria-hidden': 'true' }),
    stageCanvas: h('canvas', { class: 'stage', 'aria-hidden': 'true' }) as HTMLCanvasElement,
    dealer: h('div', { class: 'dealer' }, h('span', { class: 'dealer-name' }, 'Death'), h('span', { class: 'dealer-role' }, 'deals')),
    /** Where Death's deck lies: cards fly out of it, and back into it. */
    deck: h('span', { class: 'deck-spot', 'aria-hidden': 'true' }),
  }
  els.youPurse.append(els.youTower, els.youStack)
  els.sliderWrap.append(els.sliderTicks, els.slider, els.sliderTag)
  els.raiseRow.append(els.quick, els.sliderWrap, els.raiseConfirm, els.raiseCancel)
  const tableView = h('div', { class: 'table-screen online-table' },
    h('header', { class: 'table-bar' }, els.leave,
      h('div', { class: 'where' }, h('b', null, 'Online'), els.kind, els.where), els.share),
    h('main', { class: 'felt' },
      els.opponents,
      h('section', { class: 'middle' }, els.board, els.handName,
        h('div', { class: 'pot' }, els.potPile, h('span', { class: 'label' }, 'POT'), ' ', els.pot)),
      h('section', { class: 'you' },
        h('div', { class: 'you-info' }, h('div', { class: 'you-tag banner' }, els.youDealer, els.youName), els.youPurse),
        els.youCards, els.youBet, els.youLast),
      h('section', { class: 'controls', 'aria-label': 'Your actions' }, els.clock, els.clockText, els.prompt, els.buttons, els.raiseRow),
      els.fx,
      els.store,
      els.over))
  const felt = tableView.querySelector<HTMLElement>('.felt')!

  function enter(tableId: string) {
    stopWatching()
    shown = blank()
    seenTable = false
    mine = null
    pending = null
    leftOnPurpose = false
    plates.clear()
    words.clear()
    shownAs.clear()
    els.opponents.replaceChildren()
    els.board.replaceChildren()
    els.youCards.replaceChildren()
    els.fx.replaceChildren()
    screen.replaceChildren(tableView)
    els.over.hidden = true
    stageFailed = false
    net!.here(tableId).catch((e) => console.warn(e))
    // the wallet after the buy-in, for the top-up reminder (remind.ts): then the stack as it changes
    if (remindersHere()) net!.wallet().catch((e) => console.warn(e))
    watching.push(net!.watchTable(tableId, (t) => {
      table = t
      const seat = t?.seats.find((s) => s?.uid === net!.uid)
      if (seat) noteStack(seat.stack)
      if (t) stakeId = t.stake ?? stakeId
      if (t) seatNames(t.seats).forEach((name, i) => { if (t.seats[i]) shownAs.set(t.seats[i]!.uid, name) })
      if (t?.hand && pending && (t.hand.handId !== pending.handId || t.hand.version > pending.version || t.hand.result)) pending = null
      if (t) { queued = t; if (presenting) hurry = true; void pump() }
    }))
    watching.push(net!.watchCards(tableId, (c) => { mine = c; showMine() }))
  }

  // ---- The figures --------------------------------------------------------------------
  // Everything below reads the public table and chance, never a card: the
  // figures cannot give anything away (rule 3).

  let stage: Stage | null = null
  let stageReady = false
  /** How many others the room is laid out for: its own spots for that many
   *  (as the campaign seats a table), so a change of count rebuilds it. */
  let stageCount = -1
  /** The room's art would not load: the plain table, and no more tries at this table. */
  let stageFailed = false
  /** The others in turn order from this player: the room's seats 1, 2, ... */
  let order: number[] = []
  /** Who is drawn in each of the room's seats. */
  const drawn = new Map<number, string>()
  const resized = new ResizeObserver(() => layout())
  const later = (fn: () => void, ms: number) => setTimeout(() => { if (alive && stage && stageReady) fn() }, ms)

  function stageUp(count = 0) {
    stageDown()
    const room = ROOMS[ONLINE_ROOM]
    if (!room || !Stage.fits(room, count, CHAIRS[count])) return
    const settings = store.get().settings
    stage = new Stage(els.stageCanvas, room, count, CHAIRS[count])
    stageCount = count
    stage.accent = table?.seats[myChair()]?.colour ?? settings.accent
    const all = Object.values(room.data.seats).reduce((a, b) => (b.length > a.length ? b : a), [])
    stage.youAt = count === 1 ? all[YOU_CHAIR] ?? null : null
    stage.youAs = puppetOf(table?.seats[myChair()]?.figure)
    stage.setStill(settings.reduceMotion)
    stage.setPresence(null)
    felt.prepend(els.stageCanvas)
    els.opponents.after(els.dealer)
    els.dealer.after(els.deck)
    felt.classList.add('staged')
    tableView.classList.add('staged')
    stage.onReady = () => { stageReady = true; drawn.clear(); if (table) { syncFigures(table, myChair()); paint(); layout() } }
    stage.load([null]).catch(() => { stageFailed = true; stageDown() })
    resized.observe(els.stageCanvas)
    ;(window as any).__stage = stage
  }

  /** Back to the plain table: leaving, or the room's art did not load. */
  function stageDown() {
    stage?.destroy()
    stage = null
    stageReady = false
    stageCount = -1
    drawn.clear()
    resized.disconnect()
    els.stageCanvas.remove()
    els.dealer.remove()
    els.deck.remove()
    felt.classList.remove('staged')
    tableView.classList.remove('staged')
    for (const p of plates.values()) p.root.removeAttribute('style')
    felt.querySelector<HTMLElement>('.middle')?.removeAttribute('style')
  }

  /** The room's seat for table chair i (0: the player, drawn only heads up). */
  const roomSeat = (i: number) => {
    const k = order.indexOf(i)
    return i === myChair() ? 0 : k >= 0 ? k + 1 : -1
  }
  /** The player's own figure is in the room (heads up). */
  const youSeen = () => !!stage?.youAt

  /** A figure for each other player, in turn order and in their colour;
   *  the room laid out afresh when the number at the table changes. */
  function syncFigures(t: TableDoc, me: number) {
    order = othersFrom(t, me).slice(0, 4)
    if (!stageFailed && (!stage || order.length !== stageCount)) return stageUp(order.length)
    if (!stage || !stageReady) return
    order.forEach((i, j) => {
      const s = t.seats[i]!
      const key = `${s.uid}:${s.colour ?? 'teal'}:${s.figure ?? ''}`
      if (drawn.get(j + 1) === key) return
      stage!.seat(j + 1, puppetOf(s.figure), s.colour ?? 'teal')
      drawn.set(j + 1, key)
    })
  }

  /** A figure acts something out: the others always, the player only where they are seen. */
  function fig(i: number, clip: string, prio: Prio = PRIO.act) {
    if (!stage || !stageReady) return
    if (i === myChair() && !youSeen()) return
    const k = roomSeat(i)
    if (k >= 0) stage.cue(k, clip, prio)
  }
  const death = (clip: string) => { if (stage && stageReady) stage.cue(DEALER, clip, PRIO.act) }

  /** Small business at random, as the campaign's figures have: never tied to anything. */
  const fidgets = setInterval(() => {
    if (!stage || !stageReady) return
    for (const k of [...drawn.keys(), ...(youSeen() ? [0] : [])]) {
      const list = PUPPETS[k === 0 ? stage.youAs : puppetOf(table?.seats[order[k - 1]]?.figure)]?.anim.fidgets ?? []
      if (!list.length || Math.random() > 0.022) continue
      stage.cue(k, list[Math.floor(Math.random() * list.length)], PRIO.idle, true)
      break
    }
    if (Math.random() < 0.012) stage.cue(DEALER, Math.random() < 0.5 ? 'weary' : 'look_up', PRIO.idle)
  }, 1300)

  /** The game's pieces grow with the screen (table.ts scaleGame). */
  function scale(): number {
    const s = Math.max(1, Math.min(4, window.innerHeight / 385))
    tableView.style.setProperty('--s', s.toFixed(3))
    tableView.style.setProperty('--s2', (1 + (s - 1) / 2).toFixed(3))
    return 1 + (s - 1) / 2
  }

  /**
   * The campaign's layoutStage (table.ts), trimmed: each plate on the felt in
   * front of its figure, spread so none overlap and kept on screen; Death's
   * plate and his deck; the board under it and under any plate it would
   * reach, moved right where it would lie on your own cards.
   */
  function layout() {
    const s2 = scale()
    const t = table
    if (!stage || !stageReady || !t) return
    const me = myChair()
    if (me < 0) return
    const g = stage.geometry()
    const width = els.stageCanvas.clientWidth
    const xs = [1, 2, 3, 4].flatMap((k) => (g.seats.has(k) ? [g.seats.get(k)!.x] : [])).sort((a, b) => a - b)
    const gap = Math.min(...xs.slice(1).map((x, i) => x - xs[i]))
    let plate = Math.max(104, Math.min(158 * s2, gap - 10))
    for (const p of plates.values()) plate = Math.max(plate, (p.cards.parentElement as HTMLElement).offsetWidth, (p.name.parentElement as HTMLElement).offsetWidth)
    els.opponents.style.setProperty('--plate', `${plate}px`)
    const place = (el: HTMLElement, at: SeatSpot, below: number) => {
      const top = at.line + below * g.k
      el.style.left = `${at.x}px`
      el.style.top = `${top}px`
      el.style.setProperty('--lift', `${Math.max(0, top - at.head)}px`)
      el.dataset.side = at.side
    }
    const lo = plate / 2 + 4, hi = width - plate / 2 - 4
    const spot = (i: number) => g.seats.get(roomSeat(i))
    const row = [...plates.keys()].filter((i) => spot(i)).sort((a, b) => spot(a)!.x - spot(b)!.x)
    const spread = row.map((i) => Math.max(lo, Math.min(hi, spot(i)!.x)))
    for (let j = 1; j < spread.length; j++) spread[j] = Math.max(spread[j], spread[j - 1] + plate + 6)
    if (spread.length) spread[spread.length - 1] = Math.min(spread[spread.length - 1], hi)
    for (let j = spread.length - 2; j >= 0; j--) spread[j] = Math.min(spread[j], spread[j + 1] - plate - 6)
    row.forEach((i, j) => place(plates.get(i)!.root, { ...spot(i)!, x: spread[j] }, 18))
    const d = g.seats.get(DEALER)!
    place(els.dealer, d, 64)
    const mid = felt.querySelector<HTMLElement>('.middle')!
    const below = els.dealer.offsetTop + els.dealer.offsetHeight + 6 * s2
    let under = 0
    for (const p of plates.values()) {
      if (Math.abs(p.root.offsetLeft - d.x) < plate * 1.6) under = Math.max(under, p.root.offsetTop + p.root.offsetHeight + 4)
    }
    let midX = d.x
    let midTop = Math.max(d.line + 128 * g.k, below, under)
    // Heads up, the one plate across sits beside Death and would push the
    // board off the bottom of a 16:9 screen: stay under Death and step aside
    // from that plate instead (measured with five cards on the board).
    const probes = Array.from({ length: Math.max(0, 5 - els.board.children.length) }, () => {
      const c = card(null)
      c.style.visibility = 'hidden'
      return c
    })
    els.board.append(...probes)
    const half = els.board.offsetWidth / 2 + 8 * s2
    const floor = felt.clientHeight - mid.offsetHeight - 6 * s2
    if (midTop > floor) {
      midTop = Math.max(Math.min(midTop, floor), d.line + 128 * g.k, below)
      for (const p of plates.values()) {
        const r = p.root, l = r.offsetLeft - r.offsetWidth / 2, rt = r.offsetLeft + r.offsetWidth / 2
        if (r.offsetTop + r.offsetHeight < midTop || l > midX + half || rt < midX - half) continue
        midX = r.offsetLeft > d.x ? Math.min(midX, l - half) : Math.max(midX, rt + half)
      }
      midX = Math.max(half + 4, Math.min(width - half - 4, midX))
    }
    mid.style.left = `${midX}px`
    mid.style.top = `${midTop}px`
    // ... and clear of your own cards, as the campaign's table keeps it: with
    // five cards on the board, however many lie there now
    const you = (els.youCards.parentElement as HTMLElement).getBoundingClientRect()
    const at = els.board.getBoundingClientRect()
    if (at.width && at.bottom > you.top - 4 && at.left < you.right + 10) {
      const room = width - 8 - (mid.getBoundingClientRect().right - felt.getBoundingClientRect().left)
      mid.style.left = `${midX + Math.min(you.right + 10 - at.left, Math.max(0, room))}px`
    }
    for (const c of probes) c.remove()
    // cards leave his deck from just under his plate, never across it
    els.deck.style.left = `${g.deck.x}px`
    els.deck.style.top = `${Math.max(g.deck.y, els.dealer.offsetHeight > 12 ? below + 14 * s2 : 0)}px`
  }

  function stopWatching() {
    for (const stop of watching) stop()
    watching = []
    if (requeue) { clearTimeout(requeue); requeue = null }
  }

  const myChair = () => (table && net ? table.seats.findIndex((s) => s?.uid === net!.uid) : -1)

  /** The other chairs, in the order play goes round from this player. */
  function othersFrom(t: TableDoc, me: number): number[] {
    const out: number[] = []
    for (let k = 1; k < t.size; k++) {
      const i = (me + k) % t.size
      if (t.seats[i]) out.push(i)
    }
    return out
  }

  // ---- Where things are on the felt ------------------------------------------------

  /** The chair the player sits in for the hand on screen (the hand keeps its own chairs). */
  let handMe = -1
  const isMe = (i: number) => i === handMe || (handMe < 0 && i === myChair())
  const purseEl = (i: number): HTMLElement | null => (isMe(i) ? els.youPurse : plates.get(i)?.purse ?? null)
  const betEl = (i: number): HTMLElement | null => (isMe(i) ? els.youBet : plates.get(i)?.bet ?? null)
  const cardBox = (i: number): HTMLElement | null => (isMe(i) ? els.youCards : plates.get(i)?.cards ?? null)
  const deckEl = (): HTMLElement => (stage && stageReady && els.deck.isConnected ? els.deck : els.board)
  const at = (el: Element) => centre(el, felt)

  // ---- The presentation -----------------------------------------------------------

  let shown: Shown = blank()
  /** The last action each chair took, on its plate ("Call 40"). */
  const words = new Map<number, string>()
  /** The newest snapshot not yet presented (older ones are skipped: the
   *  difference from what is shown is played out all the same). */
  let queued: TableDoc | null = null
  let presenting = false
  /** A snapshot arrived while one was playing: play the rest quicker. */
  let hurry = false
  const reduced = () => !!store.get().settings.reduceMotion
  const dur = (ms: number) => (reduced() ? 0 : ms * (hurry ? HURRY : 1))

  async function pump() {
    if (presenting) return
    presenting = true
    try {
      while (alive && queued) {
        const t = queued
        queued = null
        await present(t)
      }
    } catch (e) {
      console.error('online presentation', e)
      if (table) jump(table)
    } finally {
      presenting = false
      hurry = false
    }
    if (alive && table && !table.closed && myChair() >= 0) settle(table)
  }

  /** Everything that is not motion: names, stacks, labels, the controls. */
  function settle(t: TableDoc) {
    paint()
    controls(t)
    layout()
  }

  async function present(t: TableDoc) {
    const me = myChair()
    const hand = t.hand && t.handId === t.hand.handId ? t.hand : null
    if (t.closed || me < 0) {
      // A table that closes at the end of a hand closes in the same step that
      // settles it: play out how that hand ended before saying so.
      const chair = hand && net ? hand.seats.findIndex((s) => s?.uid === net!.uid) : -1
      if (hand?.result && chair >= 0 && hand.handId === shown.handId && !shown.result) {
        handMe = chair
        await showdown(hand)
      }
      return finished(t)
    }
    syncSeats(t, me)
    if (!hand) { clearFelt(t); seenTable = true; return }
    handMe = hand.seats.findIndex((s) => s?.uid === net!.uid)
    if (hand.handId !== shown.handId) await newHand(t, hand)
    if (hand.result) { if (!shown.result) await showdown(hand) }
    else await moves(hand)
    shown.version = hand.version
    seenTable = true
  }

  /** Who sits where: a plate for each other player, their figure in the room. */
  function syncSeats(t: TableDoc, me: number) {
    const others = othersFrom(t, me)
    for (const [i, p] of plates) if (!others.includes(i)) { p.root.remove(); plates.delete(i) }
    others.forEach((i, k) => {
      let p = plates.get(i)
      if (!p) { p = seatEls(); plates.set(i, p); p.cards.replaceChildren(...(shown.dealt.has(i) ? [card(null), card(null)] : [])) }
      if (els.opponents.children[k] !== p.root) els.opponents.insertBefore(p.root, els.opponents.children[k] ?? null)
    })
    syncFigures(t, me)
    paint()
    layout()
  }

  /** No hand: an empty felt, everyone's stack as the table has it. */
  function clearFelt(t: TableDoc) {
    for (const i of shown.dealt) cardBox(i)?.replaceChildren()
    els.board.replaceChildren()
    els.handName.classList.remove('show')
    clearWinners()
    shown = { ...blank(), stacks: t.seats.map((s) => s?.stack ?? 0) }
    words.clear()
    paint()
  }

  /** Draw a hand as it stands, without motion: a first look, or a catch-up after a fault. */
  function jump(t: TableDoc) {
    const hand = t.hand && t.handId === t.hand.handId ? t.hand : null
    els.fx.replaceChildren()
    if (!hand) return clearFelt(t)
    els.handName.classList.remove('show')
    clearWinners()
    handMe = net ? hand.seats.findIndex((s) => s?.uid === net!.uid) : -1
    shown = {
      handId: hand.handId, version: hand.version,
      stacks: hand.seats.map((s, i) => s?.stack ?? t.seats[i]?.stack ?? 0),
      bets: hand.seats.map((s) => s?.bet ?? 0),
      pot: hand.pot, board: [...hand.board],
      folded: new Set(hand.seats.flatMap((s, i) => (s?.folded ? [i] : []))),
      dealt: new Set(), result: !!hand.result,
    }
    hand.seats.forEach((s, i) => {
      const box = cardBox(i)
      if (!box) return
      const turned = hand.result?.shown.find((x) => x.seat === i)
      if (s && !s.folded && !isMe(i)) {
        box.replaceChildren(...(turned ? turned.cards.map(card) : [card(null), card(null)]))
        shown.dealt.add(i)
      } else if (s && !s.folded && isMe(i)) {
        shown.dealt.add(i)
        box.replaceChildren(card(null), card(null))
      } else box.replaceChildren()
    })
    if (handMe >= 0 && hand.seats[handMe] && !hand.seats[handMe]!.folded) showMine(true)
    els.board.replaceChildren(...hand.board.map(card))
    for (let i = 0; i < t.size; i++) drawBet(i)
    drawPot()
    if (hand.result) {
      markWinners(hand)
      const r = hand.result
      const best = r.net.map((n, i) => (n > 0 ? r.shown.find((x) => x.seat === i) : undefined)).find(Boolean)
      if (best) {
        els.handName.textContent = handName(best.cards, r.board)
        els.handName.classList.add('show')
      }
    }
    paint()
  }

  /** The player's own two cards, turned up where they lie, once both the deal and the cards are here. */
  function showMine(now = false) {
    if (!mine || mine.handId !== shown.handId || handMe < 0 || shown.folded.has(handMe)) return
    const backs = [...els.youCards.children].filter((c) => c.classList.contains('back') && (c as HTMLElement).style.visibility !== 'hidden') as HTMLElement[]
    if (backs.length < 2) return
    const ms = now ? 0 : dur(MOVE.flip)
    mine.cards.forEach((c, i) => {
      void flipOver(backs[i], card(c), ms, i * ms * 0.5)
      if (ms > 0) sound.flip((i * ms * 0.5 + ms / 2) / 1000)
    })
  }

  /** A new hand: last hand's cards back to Death, two cards to everyone dealt in. */
  async function newHand(t: TableDoc, hand: PublicHand) {
    // a first look at a hand under way (a reload, a seat mid-hand): no replay of what was missed
    const fresh = seenTable || hand.version === 0
    if (!fresh || hand.result || hand.pot > 0 || hand.board.length) return jump(t)
    clearWinners()
    els.handName.classList.remove('show')
    const out = dur(MOVE.muck)
    for (const i of shown.dealt) muck(i, out)
    if (els.board.children.length) {
      const to = at(deckEl())
      for (const c of [...els.board.children]) if (out > 0) void fly(els.fx, card(null), at(c), to, out, { to: 0.45, fade: true })
      els.board.replaceChildren()
    }
    words.clear()
    shown = {
      handId: hand.handId, version: -1,
      // stacks before the blinds: the blinds go in as chips, below
      stacks: hand.seats.map((s, i) => (s ? s.stack + s.bet : t.seats[i]?.stack ?? 0)),
      bets: hand.seats.map(() => 0),
      pot: 0, board: [], folded: new Set(), dealt: new Set(), result: false,
    }
    for (let i = 0; i < t.size; i++) drawBet(i)
    drawPot()
    paint()
    if (out > 0) await sleep(out * 0.6)
    // dealt clockwise from the chair after the button, two rounds
    const seated = hand.seats.flatMap((s, i) => (s ? [i] : []))
    const first = Math.max(0, seated.findIndex((i) => i > hand.button))
    const round = [...seated.slice(first), ...seated.slice(0, first)]
    const slots = new Map<number, HTMLElement[]>()
    for (const i of seated) {
      const box = cardBox(i)
      if (!box) continue
      const backs = [card(null), card(null)]
      box.replaceChildren(...backs)
      slots.set(i, backs)
      shown.dealt.add(i)
    }
    layout()
    death(t.handNo % 2 ? 'deal_left' : 'deal_right')
    sound.shuffle()
    const flight = dur(MOVE.dealFlight)
    const gap = dur(MOVE.dealGap)
    if (flight > 0) {
      for (const backs of slots.values()) for (const b of backs) b.style.visibility = 'hidden'
      const from = at(deckEl())
      const order2 = [...round, ...round]
      await Promise.all(order2.map((i, k) => {
        const target = slots.get(i)?.[k < round.length ? 0 : 1]
        if (!target) return Promise.resolve()
        const delay = k * gap
        sound.deal((delay + flight * 0.6) / 1000)
        return fly(els.fx, card(null), from, at(target), flight, { delay, from: 0.55, arc: 10, spin: (Math.random() - 0.5) * 70 })
          .then(() => { target.style.visibility = '' })
      }))
    }
    showMine()
    // each of them looks at what they were dealt, in their own time
    for (const i of seated) later(() => fig(i, 'peek', PRIO.tell), 200 + Math.random() * 1400)
  }

  /** Chips from someone's stack to the felt in front of them. */
  function chipsIn(i: number, amount: number, ms: number, delay = 0): Promise<void> {
    shown.stacks[i] = (shown.stacks[i] ?? 0) - amount
    shown.bets[i] = (shown.bets[i] ?? 0) + amount
    paintStack(i)
    return pushChips(purseEl(i), betEl(i), amount, ms, delay).then(() => { drawBet(i); drawPot() })
  }

  /** Someone's cards back to Death. */
  function muck(i: number, ms: number) {
    const box = cardBox(i)
    shown.dealt.delete(i)
    if (!box) return
    const to = at(deckEl())
    for (const c of [...box.children]) {
      if (ms > 0) void fly(els.fx, card(null), at(c), to, ms, { to: 0.45, fade: true, spin: (Math.random() - 0.5) * 50 })
    }
    box.replaceChildren()
  }

  /** What changed in a hand under way: chips in, folds, a street ended, cards on the board. */
  async function moves(hand: PublicHand) {
    const ms = dur(MOVE.chips)
    let busy = false
    const moved = hand.version > shown.version
    const last = moved ? hand.last ?? null : null
    hand.seats.forEach((s, i) => {
      if (!s) return
      const put = Math.max(0, (shown.stacks[i] ?? s.stack) - s.stack)
      if (put > 0) {
        void chipsIn(i, put, ms)
        sound.chips(chipCount(put, hand.bigBlind) + (s.stack === 0 ? 4 : 0), ms / 1000)
        busy = true
        if (last?.seat === i) words.set(i, s.stack === 0 ? 'All in' : actionWords(last.action, put, last.amount))
      }
      if (s.folded && !shown.folded.has(i)) {
        shown.folded.add(i)
        muck(i, dur(MOVE.muck))
        sound.muck()
        words.set(i, last?.seat === i && last.auto ? 'Folded (time)' : 'Folded')
        busy = true
      }
    })
    // the player's own move was shown as they made it
    const own = !!last && isMe(last.seat) && actedOut === `${hand.handId}:${hand.version - 1}`
    if (last && last.action === 'check' && !own) {
      sound.knock()
      words.set(last.seat, last.auto ? 'Checked (time)' : 'Check')
    }
    // the figure whose move it was
    if (last && !own) {
      const s = hand.seats[last.seat]
      fig(last.seat, last.action === 'fold' ? 'fold' : last.action === 'check' ? 'check' : s?.stack === 0 ? 'all_in' : last.action === 'call' ? 'call' : 'bet')
    }
    paint()
    if (busy) await sleep(ms)
    // the street is over: every bet into the middle, then the next cards
    const fresh = hand.board.slice(shown.board.length)
    if (fresh.length || hand.pot > shown.pot) {
      await rake(hand.pot)
      for (const [i, w] of words) if (w !== 'Folded' && w !== 'All in' && !w.startsWith('Folded')) words.delete(i)
      paint()
    }
    if (fresh.length) await dealBoard(fresh)
    // bets as they stand (normally drawn already) and every stack
    hand.seats.forEach((s, i) => {
      if (!s) return
      if (shown.bets[i] !== s.bet) { shown.bets[i] = s.bet; drawBet(i) }
      shown.stacks[i] = s.stack
    })
    drawPot()
  }

  /** "Call 40", "Raise to 120", from the move and the chips it put in. */
  function actionWords(action: Action, put: number, amount?: number): string {
    switch (action) {
      case 'call': return `Call ${formatChips(put)}`
      case 'bet': return `Bet ${formatChips(amount ?? put)}`
      case 'raise': return `Raise to ${formatChips(amount ?? put)}`
      case 'check': return 'Check'
      default: return 'Folded'
    }
  }

  /** Every bet in front of a seat slides into the middle. */
  async function rake(pot: number) {
    const ms = dur(MOVE.sweep)
    const moving = shown.bets.map((b, i) => [i, b] as const).filter(([, b]) => b > 0)
    for (const [i, b] of moving) {
      shown.bets[i] = 0
      drawBet(i)
      void pushChips(betEl(i), els.potPile, b, ms)
    }
    shown.pot = pot
    if (moving.length) {
      sound.sweep(moving.length, (ms / 1000) * 0.6)
      await sleep(ms)
    }
    drawPot()
  }

  /** New board cards: face down out of Death's hands, then turned, the flop one at a time. */
  async function dealBoard(cards: string[]) {
    death(cards.length >= 3 ? 'flop' : 'turn')
    shown.board.push(...cards)
    const flight = dur(MOVE.boardFlight)
    const flipMs = dur(MOVE.flip)
    const backs = cards.map(() => card(null))
    els.board.append(...backs)
    layout()
    if (flight <= 0) { backs.forEach((b, i) => b.replaceWith(card(cards[i]))); return }
    for (const b of backs) b.style.visibility = 'hidden'
    const from = at(deckEl())
    const gap = dur(MOVE.boardGap)
    const turnGap = dur(MOVE.flopGap)
    await Promise.all(backs.map((b, i) => {
      const delay = i * gap
      sound.deal((delay + flight * 0.6) / 1000)
      return fly(els.fx, card(null), from, at(b), flight, { delay, from: 0.6, arc: 12, spin: (Math.random() - 0.5) * 40 })
        .then(() => { b.style.visibility = '' })
    }))
    await Promise.all(backs.map((b, i) => {
      sound.flip((i * turnGap + flipMs / 2) / 1000)
      return flipOver(b, card(cards[i]), flipMs, i * turnGap)
    }))
  }

  /**
   * The end of a hand: the last chips in, everything raked, an all-in's hands
   * turned over FIRST and the board run out a street at a time, then the pot
   * to whoever won it (each winner's share: what they won plus what they put in).
   */
  async function showdown(hand: PublicHand) {
    const r = hand.result!
    const put = r.put && r.put.length === hand.seats.length ? r.put : null
    const ms = dur(MOVE.chips)
    let busy = false
    const last = hand.last ?? null
    hand.seats.forEach((s, i) => {
      if (!s) return
      if (s.folded && !shown.folded.has(i)) {
        shown.folded.add(i)
        muck(i, dur(MOVE.muck))
        sound.muck()
        words.set(i, last?.seat === i && last.auto ? 'Folded (time)' : 'Folded')
        busy = true
      }
      if (!put) return
      // what this stack was before the pot was paid: the last chips in show as a bet first
      const before = s.stack - r.net[i] - put[i]
      const p = Math.max(0, (shown.stacks[i] ?? before) - before)
      if (p > 0) {
        void chipsIn(i, p, ms)
        sound.chips(chipCount(p, hand.bigBlind), ms / 1000)
        if (last?.seat === i) words.set(i, before === 0 ? 'All in' : actionWords(last.action, p, last.amount))
        busy = true
      }
    })
    const own = !!last && isMe(last.seat) && actedOut === `${hand.handId}:${hand.version - 1}`
    if (last?.action === 'check' && !own) { sound.knock(); words.set(last.seat, 'Check') }
    if (last && !own) {
      const s = hand.seats[last.seat]
      if (last.action !== 'fold') fig(last.seat, last.action === 'check' ? 'check' : s && put && s.stack - r.net[last.seat] - put[last.seat] === 0 ? 'all_in' : last.action === 'call' ? 'call' : 'bet')
      else fig(last.seat, 'fold')
    }
    paint()
    if (busy) await sleep(ms)
    await rake(put ? sum(put) : shown.pot + sum(shown.bets))
    for (const [i, w] of words) if (!w.startsWith('Folded') && w !== 'All in') words.delete(i)
    paint()
    const rest = r.board.slice(shown.board.length)
    const turnOver = async () => {
      const flipMs = dur(MOVE.flip)
      for (const x of r.shown) {
        if (isMe(x.seat)) continue
        const box = cardBox(x.seat)
        if (!box) continue
        const backs = [...box.children] as HTMLElement[]
        if (backs.length < 2) { box.replaceChildren(...x.cards.map(card)); continue }
        x.cards.forEach((c, k) => { void flipOver(backs[k], card(c), flipMs, k * flipMs * 0.4) })
        fig(x.seat, 'show')
      }
      if (r.shown.length) sound.flip(0.05)
      await sleep(dur(MOVE.reveal))
    }
    if (rest.length && r.shown.length) {
      // all in: the hands first, then the board a street at a time
      await turnOver()
      const groups = shown.board.length === 0 ? [rest.slice(0, 3), rest.slice(3, 4), rest.slice(4, 5)]
        : shown.board.length === 3 ? [rest.slice(0, 1), rest.slice(1, 2)] : [rest]
      for (const g of groups.filter((x) => x.length)) {
        await dealBoard(g)
        await sleep(dur(MOVE.runout))
      }
    } else {
      if (rest.length) await dealBoard(rest)
      if (r.shown.length) await turnOver()
    }
    // the winning hand named on the felt
    const winners = r.net.map((n, i) => [i, n] as const).filter(([, n]) => n > 0)
    const best = winners.map(([i]) => r.shown.find((x) => x.seat === i)).find(Boolean)
    if (best) {
      els.handName.textContent = handName(best.cards, r.board)
      els.handName.classList.add('show')
    }
    // the pot to its winners
    const takes = hand.seats.map((s, i) => (s ? Math.max(0, put ? r.net[i] + put[i] : r.net[i]) : 0))
    const collect = dur(MOVE.collect)
    const w = takes.findIndex((x) => x > 0)
    if (w >= 0) {
      const side = isMe(w) && !youSeen() ? 'you' : stage?.geometry().seats.get(roomSeat(w))?.side === 'r' ? 'right' : 'left'
      death(`push_${side}`)
    }
    let k = 0
    await Promise.all(takes.map((x, i) => {
      if (x <= 0) return Promise.resolve()
      sound.chips(chipCount(x, hand.bigBlind) + 2, (k * collect * 0.2 + collect) / 1000)
      return pushChips(els.potPile, purseEl(i), x, collect, k++ * collect * 0.2).then(() => {
        shown.stacks[i] = hand.seats[i]!.stack
        paintStack(i)
      })
    }))
    shown.pot = 0
    shown.bets = shown.bets.map(() => 0)
    hand.seats.forEach((s, i) => { if (s) shown.stacks[i] = s.stack })
    shown.result = true
    drawPot()
    markWinners(hand)
    // and how they take it
    later(() => {
      r.net.forEach((n, i) => {
        const s = hand.seats[i]
        if (!s) return
        const start = s.stack - n
        if (n > 0) fig(i, n >= start * 0.5 ? 'win_big' : 'win_small', PRIO.tell)
        else if (n < 0 && r.shown.some((x) => x.seat === i)) fig(i, -n >= start * 0.5 ? 'lose_big' : 'lost_pot', PRIO.tell)
      })
    }, 200)
    paint()
  }

  function markWinners(hand: PublicHand) {
    const r = hand.result!
    r.net.forEach((n, i) => {
      if (n > 0) words.set(i, `Wins ${formatChips(n)}`)
      plates.get(i)?.root.classList.toggle('winner', n > 0)
    })
  }
  function clearWinners() {
    for (const p of plates.values()) p.root.classList.remove('winner')
  }

  /**
   * A stream of chips from one place to another. How many fly scales with the
   * amount in big blinds, so a limp ticks and a shove pours (table.ts pushChips).
   */
  function pushChips(from: Element | null, to: Element | null, amount: number, ms: number, delay = 0): Promise<void> {
    if (!from || !to || amount <= 0 || ms <= 0) return Promise.resolve()
    const a = at(from)
    const b = at(to)
    const n = chipCount(amount, table?.bigBlind ?? 20)
    const gap = Math.min(30, ms * 0.1)
    return Promise.all(flightColours(amount, n).map((colour, i) =>
      fly(els.fx, chipDisc(colour), nudge(a, 5), nudge(b, 4), ms, { delay: delay + i * gap, arc: 14 + Math.random() * 12 }),
    )).then(() => {})
  }

  function drawBet(i: number) {
    const el = betEl(i)
    if (!el) return
    const v = shown.bets[i] ?? 0
    el.classList.toggle('empty', v <= 0)
    drawPile(el.firstElementChild as HTMLElement, v, 2, 5)
    el.lastElementChild!.textContent = v > 0 ? formatChips(v) : ''
  }

  function drawPot() {
    const total = shown.pot + sum(shown.bets)
    drawPile(els.potPile, shown.pot, 3, 7)
    els.pot.textContent = formatChips(total)
  }

  /** One stack as the screen has it: the number and the tower. */
  function paintStack(i: number) {
    const t = table
    if (!t) return
    const total = t.seats.reduce((a, s) => a + (s?.stack ?? 0), 0) || 2000
    // once a finished hand has played out, the table's stacks are the truth
    // (a player who bought back in has chips again before the next deal)
    const v = shown.handId && shown.stacks[i] !== undefined && !(shown.result && !presenting) ? shown.stacks[i] : t.seats[i]?.stack ?? 0
    if (isMe(i)) {
      els.youStack.textContent = formatChips(v)
      drawTower(els.youTower, v, total, 4)
    } else {
      const p = plates.get(i)
      if (!p) return
      p.stack.textContent = formatChips(v)
      drawTower(p.tower, v, total, 3)
    }
  }

  /** Names, stacks, the button, who is acting and each plate's last word. */
  function paint() {
    const t = table
    if (!t || !net) return
    const me = myChair()
    if (me < 0) return
    const hand = t.hand && t.handId === t.hand.handId ? t.hand : null
    const live = hand && !hand.result ? hand : null
    const names = seatNames(t.seats)
    els.kind.textContent = `${t.kind === 'private' ? `private · code ${t.code}` : 'quick play'} · buy-in ${formatChips(t.buyIn)}`
    els.share.hidden = t.kind !== 'private' || !t.code
    els.where.textContent = `${t.seated} of ${t.size} · hand ${t.handNo || '–'} · blinds ${t.smallBlind}/${t.bigBlind}`
    for (const [i, p] of plates) {
      const s = hand?.seats[i] ?? null
      p.name.textContent = names[i]
      paintStack(i)
      p.dealer.hidden = !hand || hand.button !== i
      p.last.textContent = t.seats[i]?.leaving ? 'Leaving' : busted(t, i) && !s ? 'Out of chips' : live && !s ? 'Next hand' : words.get(i) ?? ''
      p.root.classList.toggle('acting', !presenting && live?.toAct === i)
      p.root.classList.toggle('folded', !!s?.folded)
    }
    els.youName.textContent = names[me] || 'You'
    paintStack(me)
    els.youDealer.hidden = !hand || hand.button !== me
    els.youLast.textContent = handMe >= 0 ? words.get(handMe) ?? '' : ''
  }

  // ---- Your turn ------------------------------------------------------------------

  function controls(t: TableDoc) {
    const me = myChair()
    const hand = t.hand && t.handId === t.hand.handId ? t.hand : null
    const live = hand && !hand.result ? hand : null
    const others = othersFrom(t, me).length
    const leaving = t.seats[me]?.leaving
    els.buttons.replaceChildren()
    const myTurn = !!live && live.toAct === me && !pending
    if (!myTurn) closeRaise()
    wasBusted = busted(t, me)
    if (!wasBusted) els.store.hidden = true
    // others out of chips, deciding: nobody to play until they do
    const deciding = othersFrom(t, me).filter((i) => busted(t, i))
    const ready = t.seats.filter((x) => x && x.stack > 0 && !x.leaving).length
    const waitWord = deciding.length && ready < 2 && !wasBusted
      ? ` Waiting for ${deciding.map((i) => seatNames(t.seats)[i]).join(' and ')} to buy back in…` : ''
    if (leaving) {
      els.prompt.textContent = 'You leave after this hand. Your turns check, or fold.'
    } else if (wasBusted && !(live && live.seats[me])) {
      rebuyOffer(t)
    } else if (others === 0) {
      const share = h('button', { type: 'button', class: 'ghost small', onclick: () => void shareCode(t.code ?? '', notice) }, 'Share code')
      els.prompt.replaceChildren(...(t.kind === 'private'
        ? ['Waiting for friends. Their code: ', h('b', { class: 'online-share' }, t.code ?? ''), ' ', share]
        : ['Waiting for players…']))
    } else if (hand?.result) {
      els.prompt.textContent = resultText(hand, me) + waitWord
    } else if (pending) {
      els.prompt.textContent = ''
    } else if (live && !live.seats[me]) {
      els.prompt.textContent = 'You are dealt in from the next hand.'
    } else if (live && live.toAct !== me) {
      els.prompt.textContent = `${seatNames(t.seats)[live.toAct!] || 'Someone'} is thinking.`
    } else if (live && myTurn) {
      turn(live, me)
    } else if (!live) {
      els.prompt.textContent = waitWord.trim() || 'Shuffling…'
    }
    if (myTurn && (!prevTurn || prevTurn !== `${live!.handId}:${live!.version}`)) {
      prevTurn = `${live!.handId}:${live!.version}`
      sound.yourTurn()
    }
  }
  let prevTurn = ''

  /** Out of chips and still seated: the seat is held while they decide (tables.ts REBUY_MS). */
  function busted(t: TableDoc, i: number): boolean {
    const x = t.seats[i]
    return !!x && x.stack === 0 && !x.leaving && !!x.bustedAt
  }

  /**
   * Busted: buy back in for the table's buy-in from the wallet (the bankroll),
   * buy chips first, or leave. The wallet is read once per bust (a busted
   * player with an empty wallet is topped up by that read, if this window's
   * top-up is unused: ledger.ts).
   */
  function rebuyOffer(t: TableDoc) {
    const me = myChair()
    const key = `${t.id}:${t.seats[me]!.bustedAt}`
    if (bankFor !== key) {
      bankFor = key
      bank = null
      net!.wallet().then((w) => { if (alive && bankFor === key) { bank = w; if (table) controls(table) } }).catch((e) => console.warn(e))
    }
    // at the smallest stake a wallet short of the buy-in buys back in with all it has
    const take = bank ? seatWith(t.buyIn, bank.wallet) : 0
    const can = take > 0
    const b = (label: string, cls: string, fn: () => void, disabled = false) =>
      h('button', { type: 'button', class: cls, onclick: fn, disabled }, label) as HTMLButtonElement
    els.prompt.replaceChildren(h('b', null, 'Out of chips. '), !bank
      ? 'Checking your wallet…'
      : take === t.buyIn
        ? `Buy back in for ${formatChips(t.buyIn)}? You have ${formatChips(bank.wallet)} in your wallet.`
      : can
        ? `Buy back in with the ${formatChips(take)} in your wallet?`
        : `Buying back in costs ${formatChips(t.buyIn)}; you have ${formatChips(bank.wallet)}.${bank.wallet < 2000 ? ` Topped up to 2,000 at ${clockTime(bank.nextTopUp)}.` : ''}`)
    els.buttons.append(
      b(`Buy back in · ${formatChips(can ? take : t.buyIn)}`, 'act-bet', () => void rebuy(), !can),
      b('Buy chips', 'ghost', openStore, !bank),
      b('Leave the table', 'ghost', () => void leaveNow()),
    )
  }

  async function rebuy() {
    if (!net || !table) return
    const id = table.id
    const take = bank ? seatWith(table.buyIn, bank.wallet) : 0
    for (const x of els.buttons.querySelectorAll('button')) (x as HTMLButtonElement).disabled = true
    try {
      const r = await net.rebuy(id)
      if (r.error) {
        notice(r.error === 'insufficient' ? 'Not enough chips in your wallet.' : REFUSED[r.error] ?? `Could not buy back in (${r.error}).`)
        bankFor = ''
        if (table) controls(table)
      } else {
        sound.chips(8, 0.4)
        notice(take ? `Back in for ${formatChips(take)}.` : 'Back in.')
      }
    } catch (e) {
      notice('Could not reach the server; try again.')
      console.error(e)
      if (table) controls(table)
    }
  }

  function openStore() {
    if (!net) return
    const close = h('button', { type: 'button', class: 'ghost', onclick: () => { els.store.hidden = true } }, 'Close')
    const said = h('p', { class: 'online-note', 'aria-live': 'polite' })
    els.store.replaceChildren(h('div', { class: 'online-over-box online-store-box' },
      chipStore(net, bank, (w) => {
        bank = w
        if (table) controls(table)
        if (table && w.wallet >= table.buyIn) setTimeout(() => { els.store.hidden = true }, 900)
      }, (msg) => { said.textContent = msg }),
      said, close))
    els.store.hidden = false
  }

  /** Who won what: "You win 120 with a flush", or every winner of a
   *  multi-way pot, side pots and splits included, from the server's net. */
  function resultText(hand: PublicHand, me: number): string {
    const r = hand.result!
    const withHand = (i: number) => {
      const x = r.shown.find((s) => s.seat === i)
      return x ? ` with ${handName(x.cards, r.board)}` : ''
    }
    const winners = r.net.map((n, i) => [i, n] as const).filter(([, n]) => n > 0)
    if (!winners.length) return 'Hand over.'
    const said = winners.map(([i, n]) => i === me
      ? `You win ${formatChips(n)}${withHand(i)}`
      : `${nameIn(hand, i)} wins ${formatChips(n)}${withHand(i)}`)
    return `${said.join('; ')}.`
  }

  /** The name of whoever sat in chair i for this hand (they may have left the
   *  table since: then the name they were last shown under). */
  function nameIn(hand: PublicHand, i: number): string {
    const s = hand.seats[i]
    const t = table
    if (t && s && t.seats[i]?.uid === s.uid) return seatNames(t.seats)[i]
    return s ? shownAs.get(s.uid) ?? seatNames([{ uid: s.uid }])[0] : 'Someone'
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
    const atP = (x: number) => (x - min) / Math.max(1, max - min)
    let lastV = Number(s.value)
    const sync = () => {
      const x = snap(Number(s.value))
      s.value = String(x)
      const p = atP(x)
      els.sliderWrap.style.setProperty('--p', `${(p * 100).toFixed(2)}%`)
      els.sliderWrap.style.setProperty('--f', p.toFixed(4))
      els.sliderWrap.style.setProperty('--fill', `hsl(${(140 - 125 * p).toFixed(0)} 62% ${(44 + 8 * Math.sin(Math.PI * p)).toFixed(0)}%)`)
      els.sliderWrap.classList.toggle('all-in', x >= max)
      els.sliderTag.textContent = formatChips(x)
      els.raiseConfirm.textContent = x >= max ? `All in ${formatChips(x)}` : `${verb} ${formatChips(x)}`
      els.raiseConfirm.classList.toggle('all-in', x >= max)
      for (const q of els.quick.children) q.classList.toggle('on', Number((q as HTMLElement).dataset.v) === x)
      if (x !== lastV) sound.tick()
      lastV = x
    }
    els.quick.replaceChildren(...sizes.map(([label, x]) =>
      h('button', { type: 'button', class: 'ghost small', dataset: { v: String(x) }, onclick: () => { s.value = String(x); sync() } }, label)))
    els.sliderTicks.replaceChildren(...sizes.slice(0, 2).filter(([, x]) => x > min && x < max)
      .map(([, x]) => h('i', { style: `left:${(atP(x) * 100).toFixed(2)}%` })))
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

  /** The player's own move, acted out for the hand and version it was made at. */
  let actedOut = ''

  /**
   * Send a move, and show it at once: the chips go in, the cards go back, the
   * figure acts, before the server has answered. The server's snapshot then
   * finds nothing left to show for this player. A refusal puts the table back
   * as the server has it.
   */
  async function send(v: PublicHand, action: Action, amount?: number) {
    if (!net || !table || pending) return
    const me = handMe
    pending = { handId: v.handId, version: v.version }
    closeRaise()
    els.buttons.replaceChildren()
    els.prompt.textContent = ''
    const s = v.seats[me]
    if (s) {
      const top = Math.max(...v.seats.map((x) => x?.bet ?? 0))
      const put = action === 'call' ? Math.min(top - s.bet, s.stack)
        : action === 'bet' || action === 'raise' ? Math.min((amount ?? 0) - s.bet, s.stack) : 0
      const ms = dur(MOVE.chips)
      if (put > 0) {
        void chipsIn(me, put, ms)
        sound.chips(chipCount(put, v.bigBlind) + (put >= s.stack ? 4 : 0), ms / 1000)
        words.set(me, put >= s.stack ? 'All in' : actionWords(action, put, amount))
      } else if (action === 'fold') {
        shown.folded.add(me)
        muck(me, dur(MOVE.muck))
        sound.muck()
        words.set(me, 'Folded')
      } else if (action === 'check') {
        sound.knock()
        words.set(me, 'Check')
      }
      actedOut = `${v.handId}:${v.version}`
      fig(me, action === 'fold' ? 'fold' : action === 'check' ? 'check' : put >= s.stack ? 'all_in' : action === 'call' ? 'call' : 'bet')
      paint()
    }
    try {
      const r = await net.act(table.id, { handId: v.handId, action, expectedVersion: v.version, ...(amount !== undefined ? { amount } : {}) })
      if (r.error) {
        notice(REFUSED[r.error] ?? `Refused (${r.error}).`)
        pending = null
        actedOut = ''
        if (table) { jump(table); settle(table) }
      } else {
        // the server has it; its snapshot is on the way (should it never come, give the table back)
        const was = pending
        setTimeout(() => { if (alive && pending === was) { pending = null; if (table) { jump(table); settle(table) } } }, 5000)
      }
    } catch (e) {
      notice('Could not reach the server; trying again shortly.')
      console.error(e)
      pending = null
      actedOut = ''
      if (table) { jump(table); settle(table) }
    }
  }

  // ---- The end of a table ------------------------------------------------------------

  /** The table closed, or this player is no longer at it. */
  function finished(t: TableDoc) {
    stopWatching()
    els.clock.hidden = true
    els.clockText.textContent = ''
    els.prompt.textContent = ''
    closeRaise()
    els.buttons.replaceChildren()
    const hand = t.hand
    const chair = hand?.result && net ? hand.seats.findIndex((s) => s?.uid === net!.uid) : -1
    const ending = hand?.result && chair >= 0 ? h('p', { class: 'online-ending' }, resultText(hand, chair)) : null
    // Only a quick-play table breaks up under someone; a private one closes
    // when its last player leaves.
    els.store.hidden = true
    const broke = t.closed && !leftOnPurpose && t.kind !== 'private' && !wasBusted
    const why = leftOnPurpose
      ? 'You have left the table; your chips are back in your wallet.'
      : wasBusted
        ? 'You were out of chips and did not buy back in, so your seat was given up.'
        : t.closed
        ? 'Everyone else has gone, so the table has closed; your chips are back in your wallet.'
        : 'You were taken off the table: you were away for a while, or your time ran out twice in a row. Your chips are back in your wallet.'
    const back = h('button', { type: 'button', class: 'menu-item', onclick: () => go('/tour/online') }, h('span', null, 'Back to the map'))
    const finding = h('p', { class: 'online-note' })
    els.over.replaceChildren(h('div', { class: 'online-over-box' }, ending, h('p', null, why), finding, back))
    els.over.hidden = false
    if (broke) {
      // Straight on to another table, unless they would rather not.
      finding.textContent = 'Finding you another table…'
      requeue = setTimeout(() => { requeue = null; if (alive) void seatAgain(finding) }, REQUEUE_MS)
    } else if (leftOnPurpose) {
      requeue = setTimeout(() => { requeue = null; if (alive) go('/tour/online') }, REQUEUE_MS)
    }
  }

  els.leave.onclick = async () => {
    if (!net || !table) return go('/tour/online')
    const me = myChair()
    const inHand = table.hand && !table.hand.result && table.hand.seats[me] && !table.hand.seats[me]!.folded
    if (inHand && Date.now() - leaveArmed > 5000) {
      leaveArmed = Date.now()
      els.leave.textContent = 'Leave? Tap again'
      setTimeout(() => { els.leave.textContent = 'Leave' }, 5000)
      return
    }
    els.leave.textContent = 'Leave'
    await leaveNow()
  }

  async function leaveNow() {
    if (!net || !table) return go('/tour/online')
    leftOnPurpose = true
    const r = await net.leave(table.id).catch(() => ({ error: 'offline' }))
    if (r.error === 'not-seated') go('/tour/online')
    else if (r.error) { leftOnPurpose = false; notice(`Could not leave (${r.error}).`) }
  }

  els.share.onclick = () => { if (table?.code) void shareCode(table.code, notice) }

  // ---- The clock: draw the turn's time, tick when something is due -------------------

  const clock = setInterval(() => {
    if (!alive || !table || !net || table.closed) return
    const now = net.serverNow()
    const live = table.hand && !table.hand.result ? table.hand : null
    const left = live?.deadline ? Math.max(0, live.deadline - now) : 0
    els.clock.hidden = !live?.deadline
    if (live?.deadline) {
      ;(els.clock.firstChild as HTMLElement).style.width = `${(100 * left / TURN_MS).toFixed(1)}%`
      els.clock.classList.toggle('urgent', left < 8000)
    }
    // a refusal or "Copied" stays a moment before the clock takes the line back
    if (Date.now() >= noticeUntil) {
      const who = live && (live.toAct === myChair() ? 'Your turn' : seatNames(table.seats)[live.toAct!] || 'Someone')
      const mine = table.seats[myChair()]
      els.clockText.textContent = live?.deadline && !(mine && busted(table, myChair())) ? `${who} · ${Math.ceil(left / 1000)}s`
        : mine && busted(table, myChair()) ? `Your seat is held · ${Math.max(0, Math.ceil((mine.bustedAt! + REBUY_MS - now) / 1000))}s`
        : table.nextHandAt && table.hand?.result && table.seats.filter((x) => x && !x.leaving).length > 1 ? `Next hand in ${Math.max(0, Math.ceil((table.nextHandAt - now) / 1000))}` : ''
    }
    // One screen asks first (the first chair still playing); the others back it
    // up a moment later, in case that one has gone quiet.
    const first = table.seats.findIndex((s) => s && !s.leaving)
    const lead = first === myChair() ? TICK_FIRST_MS : TICK_BACKUP_MS
    if (table.dueAt && now >= table.dueAt + lead && Date.now() - lastTick > 1500) {
      lastTick = Date.now()
      net.tick(table.id).catch((e) => console.error(e))
    }
  }, 200)

  // ---- Still here: the server takes off anyone whose screen goes quiet -------------

  const beat = () => {
    if (alive && net && table && !table.closed && myChair() >= 0) net.here(table.id).catch((e) => console.warn(e))
  }
  const heartbeat = setInterval(beat, HERE_MS)
  // back from the background (a phone suspends timers there): say so at once
  const onVisible = () => { if (document.visibilityState === 'visible') beat() }
  document.addEventListener('visibilitychange', onVisible)

  const keys = (ev: KeyboardEvent) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target instanceof HTMLInputElement && ev.key !== 'Escape') return
    if (ev.key === 'Escape') { closeRaise(); return }
    const byKey: Record<string, string> = { f: 'act-fold', c: 'act-stay', r: 'act-bet' }
    const cls = byKey[ev.key.toLowerCase()]
    const btn = cls ? els.buttons.querySelector<HTMLButtonElement>(`.${cls}`) : null
    if (btn && !els.buttons.hidden) { ev.preventDefault(); btn.click() }
  }
  document.addEventListener('keydown', keys)

  return () => {
    // Leaving this screen leaves the table (the chips come back once any hand
    // they are in is over); a reload never gets here, so it keeps the seat.
    if (net && table && !table.closed && myChair() >= 0 && !table.seats[myChair()]!.leaving && !leftOnPurpose) {
      const n = net, id = table.id
      void n.leave(id).catch((e) => console.warn(e))
    }
    alive = false
    pickDone?.()
    clearInterval(clock)
    clearInterval(fidgets)
    clearInterval(heartbeat)
    document.removeEventListener('visibilitychange', onVisible)
    stopWatching()
    stageDown()
    document.removeEventListener('keydown', keys)
  }
}

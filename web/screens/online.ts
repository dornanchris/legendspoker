/**
 * Online play: quick play against other people, two to five at a table.
 *
 * Two parts. The LOBBY shows the player's chips and when the next top-up
 * comes, and finds a seat. The TABLE draws what the server writes to
 * tables/{id} and the player's own two cards, and sends intents: it never
 * works out a hand, a pot or a winner itself (ONLINE-PLAN.md). It is the
 * campaign's plain table (the same felt, banners, cards and colour-coded
 * buttons, the raise slider that snaps to fives) without the room, the
 * figures or anyone's words: online there are no tells to read (rule 3),
 * and no chat or emotes (NOT BUILDING). Each player is shown by a guest
 * name (online/names.ts) until accounts have display names.
 *
 * Time moves on only when someone asks: when the table's `dueAt` passes on
 * this device's clock, the screen calls `tick` (every player's screen does;
 * the server plays it once). A clock running behind only makes that tick
 * late; one running ahead is ignored by the server and tried again.
 *
 * A table that breaks up (everyone else left) cashes the last player out;
 * their screen looks for another table at once, unless they chose to leave.
 */
import solverPkg from 'pokersolver'
import { CATALOG, type Item, itemOf, wearable } from '../../server/src/catalog'
import type { Action, PublicHand } from '../../server/src/hand'
import { formatChips, h } from '../dom.js'
import { drawTower } from '../fx.js'
import { USE_EMULATORS } from '../online/config.js'
import { guestName } from '../online/names.js'
import { platform } from '../online/platform.js'
import * as telemetry from '../online/telemetry.js'
import { type Net, type PrivateCards, type TableDoc, connect, switchAccount } from '../online/net.js'
import { PUPPETS, ROOMS } from '../puppet/cast.js'
import { DEALER, PRIO, type Prio, type SeatSpot, Stage } from '../puppet/stage.js'
import * as sound from '../sound.js'
import * as store from '../store.js'
import { header } from './shared.js'
import { cardEl } from './table.js'

/** The room online tables are staged in: the tour's first, so it gives
 *  nothing away. One line to change. */
const ONLINE_ROOM = 'white_house'
/** How every other player is drawn: the Stranger, in their own colour. No
 *  tells (rule 3); it acts out only what the table already shows. */
const FIGURE = 'stranger'
/** Which of the room's four chairs the others sit in, by how many there are,
 *  so they spread round Death (rooms draw spots only for four). One: the
 *  chair right of Death, as the campaign's heads-up table seats its opponent. */
const CHAIRS: Record<number, number[]> = { 0: [], 1: [2], 2: [1, 2], 3: [0, 1, 3], 4: [0, 1, 2, 3] }
/** The puppet a seat's catalogue figure is drawn as: the Stranger until its art is built. */
const puppetOf = (figure: string | undefined) => {
  const p = itemOf(figure)?.puppet
  return p && PUPPETS[p] ? p : FIGURE
}
/** Heads up, the player is SEEN, as in the campaign (table.ts headsUp): their
 *  own Stranger in the room's second chair, across Death from the one other.
 *  Drawn in the colour their seat keeps, so they see what the other sees. */
const YOU_CHAIR = 1

const { Hand } = solverPkg as any

/** server/src/hand.ts TURN_MS: only for drawing the clock. The server keeps time. */
const TURN_MS = 30_000
/** The Steam figures are claimed once a run (claimSteam in the lobby). */
let steamClaimed = false
/** How long a broken-up table's message stays before looking for another. */
const REQUEUE_MS = 2_500
const SUITS: Record<string, 'clubs' | 'diamonds' | 'hearts' | 'spades'> = { c: 'clubs', d: 'diamonds', h: 'hearts', s: 'spades' }
const card = (code: string | null) => cardEl(code ? ({ rank: code[0], suit: SUITS[code[1]] } as Parameters<typeof cardEl>[0]) : null)
const clockTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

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

const COLLECTION: Record<Item['collection'], string> = { base: 'Everyone’s', fortune: 'Fortune', steam: 'Steam edition' }
const BUY_REFUSED: Record<string, string> = {
  insufficient: 'Not enough chips in your wallet for that one.',
  owned: 'You already own it.',
  'not-for-sale': 'That one is not sold for chips.',
  'refund-debt': 'Not while a refund is still owed.',
  offline: 'Could not reach the online server.',
}

const REFUSED: Record<string, string> = {
  'too-late': 'Too late: your time ran out.',
  'not-your-turn': 'It is not your turn.',
  stale: 'The table moved on; try again.',
  'bad-amount': 'That bet size is not allowed.',
  insufficient: 'Not enough chips for a seat.',
  'refund-debt': 'Your account has an unpaid refund; contact support.',
  'no-hand': 'No hand is being played.',
  'no-table': 'No table has that code. Check it with whoever gave it to you.',
  'table-full': 'That table is full.',
  'try-again': 'Could not set up a table just now; try again.',
}

/** One opponent's plate: the campaign's seat markup. */
type SeatEls = { root: HTMLElement; name: HTMLElement; dealer: HTMLElement; cards: HTMLElement; stack: HTMLElement; tower: HTMLElement; bet: HTMLElement; last: HTMLElement }

function seatEls(): SeatEls {
  const s: SeatEls = {
    root: h('div', { class: 'seat' }),
    name: h('span', { class: 'seat-name' }),
    dealer: h('span', { class: 'dealer-btn', hidden: true, title: 'Dealer' }, 'D'),
    cards: h('div', { class: 'cards' }),
    stack: h('span', { class: 'stack' }),
    tower: h('span', { class: 'pile tower', 'aria-hidden': 'true' }),
    bet: h('div', { class: 'bet empty' }, h('span', { class: 'pile' }), h('span', { class: 'amt' })),
    last: h('div', { class: 'last' }),
  }
  s.root.append(
    h('div', { class: 'seat-head banner' }, s.dealer, s.name),
    h('div', { class: 'hand-row' }, s.cards, h('div', { class: 'purse' }, s.tower, s.stack), s.bet),
    s.last)
  return s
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
  /** This player asked to leave: when the table lets them go, back to the lobby. */
  let leftOnPurpose = false
  let requeue: ReturnType<typeof setTimeout> | null = null
  let prev: PublicHand | null = null
  const plates = new Map<number, SeatEls>()
  const screen = h('div', { class: 'online-root' })
  root.append(screen)

  const nameOf = (uid: string | undefined) => (!uid ? '' : uid === net?.uid ? 'You' : guestName(uid))

  // ---- The lobby ----------------------------------------------------------------

  async function lobby(note = '') {
    stopWatching()
    stageDown()
    table = null
    const status = h('p', { class: 'online-note', 'aria-live': 'polite' }, note || 'Connecting…')
    const chips = h('div', { class: 'online-chips' })
    const topup = h('p', { class: 'online-note' })
    const who = h('p', { class: 'online-note small' })
    const find = h('button', { type: 'button', class: 'menu-item primary', disabled: true },
      h('span', null, 'Find a table'), h('small', null, 'Up to five players · 2,000 chips · blinds 10/20'))
    const start = h('button', { type: 'button', class: 'menu-item', disabled: true },
      h('span', null, 'Start a private table'), h('small', null, 'Friends join with its code · the same 2,000 buy-in'))
    const code = h('input', {
      type: 'text', class: 'online-code', maxlength: '6', placeholder: 'CODE', autocomplete: 'off',
      autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Table code',
    }) as HTMLInputElement
    const join = h('button', { type: 'submit', class: 'ghost', disabled: true }, 'Join')
    const joinRow = h('form', { class: 'online-join' }, h('span', null, 'Have a code?'), code, join)
    const figures = h('section', { class: 'online-panel online-figures', 'aria-label': 'Figures' })
    screen.replaceChildren(h('div', { class: 'screen online-lobby' },
      header('Play online', '/'),
      h('section', { class: 'online-panel' }, chips, topup, find, start, joinRow, status, who,
        h('p', { class: 'online-note small' }, 'Play money only. Chips have no cash value and cannot be cashed out.')),
      figures))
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
      who.replaceChildren(`At the table you are ${guestName(net.uid)}. `, h('span', { class: 'online-id' }, `Account ID ${net.uid}`))
      shop(figures, w.wallet, w.owned, w.figure, status)
      void claimSteam(status)
      find.disabled = start.disabled = join.disabled = false
      if (w.atTables > 0) {
        // Seated somewhere already: one table at a time.
        (find.firstChild as HTMLElement).textContent = 'Return to your table'
        start.hidden = joinRow.hidden = true
      }
      if (!note) status.textContent = ''
      find.onclick = () => seat(status, find, 'quick')
      start.onclick = () => seat(status, start, 'start')
      joinRow.onsubmit = (ev) => {
        ev.preventDefault()
        const c = code.value.trim().toUpperCase()
        if (c.length !== 6) { status.textContent = 'A table code has six letters and numbers.'; return }
        seat(status, join, 'join', c)
      }
    } catch (e) {
      if (!alive) return
      status.textContent = USE_EMULATORS
        ? 'Could not reach the online server. (Developers: cd server && npm run emulators.)'
        : 'Could not reach the online server. Check your connection and try again.'
      console.error(e)
    }
  }

  /**
   * The figures: the Stranger, the Fortune skins bought with chips, the Steam
   * edition's characters. Wear one you own; buy a Fortune skin (asked twice,
   * the server charges once). Cosmetic: nothing here touches a hand.
   */
  function shop(panel: HTMLElement, wallet: number, owned: string[], worn: string, status: HTMLElement) {
    const here = platform()
    let armed = ''
    let armedAt = 0
    const has = (i: Item) => i.source === 'free' || owned.includes(i.id)
    const row = (i: Item) => {
      const btn = h('button', { type: 'button', class: 'ghost' }) as HTMLButtonElement
      const note = h('small', null)
      if (has(i) && !wearable(i, here)) { btn.textContent = 'Worn on Steam'; btn.disabled = true }
      else if (has(i)) {
        btn.textContent = i.id === worn ? 'Worn' : 'Wear'
        btn.disabled = i.id === worn
        btn.onclick = async () => {
          btn.disabled = true
          const r = await net!.chooseFigure(i.id).catch(() => ({ error: 'offline', figure: worn }))
          lobby(r.error ? `Could not change figure (${r.error}).` : `You sit down as ${i.name} from your next table.`)
        }
      } else if (i.source === 'chips') {
        btn.textContent = `${formatChips(i.price!)} chips`
        btn.disabled = wallet < i.price!
        btn.onclick = async () => {
          if (armed !== i.id || Date.now() - armedAt > 5000) {
            armed = i.id
            armedAt = Date.now()
            btn.textContent = `Buy for ${formatChips(i.price!)}? Tap again`
            return
          }
          btn.disabled = true
          const r = await net!.buy(i.id).catch(() => ({ error: 'offline' }) as { error: string })
          lobby(r.error ? (BUY_REFUSED[r.error] ?? `Could not buy ${i.name} (${r.error}).`) : `${i.name} is yours. Wear it below.`)
        }
      } else { btn.textContent = i.source === 'steam_bonus' ? 'Steam launch bonus' : 'With the Steam edition'; btn.disabled = true }
      if (!PUPPETS[i.puppet]) note.textContent = 'Drawn as the Stranger until its art is finished.'
      else if (i.source === 'free') note.textContent = 'In your colour.'
      return h('li', { class: `online-figure${i.id === worn ? ' worn' : ''}` },
        h('span', null, h('b', null, i.name), h('small', null, COLLECTION[i.collection]), note), btn)
    }
    panel.replaceChildren(
      h('h3', null, 'Your figure'),
      h('p', { class: 'online-note small' }, 'How the others see you at the table. Bought with chips won at the tables; kept for good.'),
      h('ul', { class: 'online-figure-list' }, ...CATALOG.map(row)))
    void status
  }

  /**
   * On the Steam build, once a run: prove the copy with a Steam ticket from
   * the desktop shell (desktop/steam.cjs), and the server grants the Steam
   * edition's figures if Steam says this account owns the game. Quiet when
   * Steam is not running or nothing is new.
   */
  async function claimSteam(status: HTMLElement) {
    const desk = (window as any).legendsDesktop as { steamTicket?: () => Promise<{ ticket: string; kind: string } | null> } | undefined
    if (steamClaimed || platform() !== 'steam' || !desk?.steamTicket || !net) return
    steamClaimed = true
    try {
      const t = await desk.steamTicket()
      if (!t) return
      const r = await net.claimSteamItems(t.ticket, t.kind)
      if (alive && r.granted?.length) lobby(`From the Steam edition: ${r.granted.map((id) => itemOf(id)?.name ?? id).join(', ')}. Wear them below.`)
      if (alive && r.error === 'steam-claimed-elsewhere') offerSwitch(status, desk.steamTicket)
    } catch (e) { console.warn('Steam figures not claimed', e) }
  }

  /**
   * This Steam account is already linked to another game account (played on
   * another computer, say): offer to switch to it. The account on this
   * device is left as it is.
   */
  function offerSwitch(status: HTMLElement, steamTicket: () => Promise<{ ticket: string; kind: string } | null>) {
    const go = h('button', { type: 'button', class: 'ghost' }, 'Switch to it') as HTMLButtonElement
    status.replaceChildren('Your Steam account already plays as another account here, with its own chips and figures. ', go)
    go.onclick = async () => {
      go.disabled = true
      try {
        const t = await steamTicket()
        const r = t && net ? await net.claimSteamItems(t.ticket, t.kind, true) : null
        if (!r?.token) { status.textContent = 'Could not switch accounts just now.'; return }
        await switchAccount(r.token)
        net = null
        lobby('Switched to the account your Steam account plays as.')
      } catch { status.textContent = 'Could not switch accounts just now.' }
    }
  }

  async function seat(status: HTMLElement, button: HTMLButtonElement | null, how: 'quick' | 'start' | 'join' = 'quick', code = '') {
    if (!net) return
    if (button) button.disabled = true
    status.textContent = how === 'start' ? 'Setting up your table…' : how === 'join' ? 'Looking for that table…' : 'Finding a table…'
    try {
      const colour = store.get().settings.accent
      const asked = Date.now()
      const r = how === 'start' ? await net.createPrivate(colour) : how === 'join' ? await net.joinPrivate(code, colour) : await net.quickSeat(colour)
      if (!alive) return
      if (r.error) {
        const w = await net.wallet()
        const msg = r.error === 'insufficient'
          ? `A seat costs 2,000 chips; you have ${formatChips(w.wallet)}. Below 2,000, you are topped up to 2,000 at ${clockTime(w.nextTopUp)}.`
          : REFUSED[r.error] ?? `Could not sit down (${r.error}).`
        if (button) { status.textContent = msg; button.disabled = false } else lobby(msg)
        return
      }
      if (!r.reconnected) telemetry.track('online_queue', { outcome: 'seated', waitMs: Date.now() - asked })
      enter(r.tableId!)
    } catch (e) {
      status.textContent = 'Could not reach the online server.'
      if (button) button.disabled = false
      console.error(e)
    }
  }

  // ---- The table ------------------------------------------------------------------

  const els = {
    where: h('span', { class: 'meta' }),
    kind: h('span', { class: 'tag' }, 'quick play'),
    leave: h('button', { type: 'button', class: 'ghost small leave' }, 'Leave'),
    opponents: h('section', { class: 'opponents', 'aria-label': 'Other players' }),
    clock: h('div', { class: 'online-clock', hidden: true }, h('i')),
    clockText: h('div', { class: 'online-status', 'aria-live': 'polite' }),
    board: h('div', { class: 'board', 'aria-label': 'Community cards' }),
    pot: h('span', { class: 'pot-value' }, '0'),
    youDealer: h('span', { class: 'dealer-btn', hidden: true, title: 'Dealer' }, 'D'),
    youName: h('span', { class: 'you-name' }, 'You'),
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
    stageCanvas: h('canvas', { class: 'stage', 'aria-hidden': 'true' }) as HTMLCanvasElement,
    dealer: h('div', { class: 'dealer' }, h('span', { class: 'dealer-name' }, 'Death'), h('span', { class: 'dealer-role' }, 'deals')),
  }
  els.sliderWrap.append(els.sliderTicks, els.slider, els.sliderTag)
  els.raiseRow.append(els.quick, els.sliderWrap, els.raiseConfirm, els.raiseCancel)
  const tableView = h('div', { class: 'table-screen online-table' },
    h('header', { class: 'table-bar' }, els.leave, h('div', { class: 'where' }, h('b', null, 'Online'), els.kind, els.where), h('span')),
    h('main', { class: 'felt' },
      els.opponents,
      h('section', { class: 'middle' }, els.board,
        h('div', { class: 'pot' }, h('span', { class: 'label' }, 'POT'), ' ', els.pot)),
      h('section', { class: 'you' },
        h('div', { class: 'you-info' }, h('div', { class: 'you-tag banner' }, els.youDealer, els.youName),
          h('div', { class: 'purse' }, els.youTower, els.youStack)),
        els.youCards, els.youBet),
      h('section', { class: 'controls', 'aria-label': 'Your actions' }, els.clock, els.clockText, els.prompt, els.buttons, els.raiseRow),
      els.over))

  function enter(tableId: string) {
    stopWatching()
    prev = null
    mine = null
    leftOnPurpose = false
    plates.clear()
    els.opponents.replaceChildren()
    screen.replaceChildren(tableView)
    els.over.hidden = true
    stageFailed = false
    watching.push(net!.watchTable(tableId, (t) => { table = t; render() }))
    watching.push(net!.watchCards(tableId, (c) => { mine = c; render() }))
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
  const felt = tableView.querySelector<HTMLElement>('.felt')!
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
    felt.classList.add('staged')
    tableView.classList.add('staged')
    stage.onReady = () => { stageReady = true; drawn.clear(); render() }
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
    felt.classList.remove('staged')
    tableView.classList.remove('staged')
    for (const p of plates.values()) p.root.removeAttribute('style')
    felt.querySelector<HTMLElement>('.middle')?.removeAttribute('style')
  }

  /** The room's seat for table chair i (0: the player, drawn only heads up). */
  const chairOf = (_t: TableDoc, _me: number, i: number) => order.indexOf(i) + 1
  /** The player's own figure is in the room (heads up). */
  const youSeen = () => !!stage?.youAt

  /** A Stranger for each other player, in turn order and in their colour;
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

  /** What the figures act out, from what changed in the public view. */
  function cueFigures(t: TableDoc, me: number, before: PublicHand | null, hand: PublicHand | null) {
    if (!stage || !stageReady || !hand) return
    const fig = (i: number, clip: string, prio: Prio = PRIO.act) => { if (i !== me || youSeen()) stage?.cue(chairOf(t, me, i), clip, prio) }
    if (!before || before.handId !== hand.handId) {
      stage.cue(DEALER, t.handNo % 2 ? 'deal_left' : 'deal_right', PRIO.act)
      hand.seats.forEach((s, i) => { if (s) later(() => fig(i, 'peek', PRIO.tell), 300 + Math.random() * 1600) })
      return
    }
    // The player whose turn it was: chips in, or folded, as everyone saw.
    if (hand.version > before.version && before.toAct !== null) {
      const a = before.toAct, was = before.seats[a], now = hand.seats[a]
      if (was && now) {
        const put = was.stack - now.stack
        const top = Math.max(...before.seats.map((s) => s?.bet ?? 0))
        fig(a, now.folded ? 'fold' : put === 0 ? 'check' : now.stack === 0 ? 'all_in' : put === top - was.bet ? 'call' : 'bet')
      }
    }
    if (hand.board.length > before.board.length) stage.cue(DEALER, hand.board.length - before.board.length >= 3 ? 'flop' : 'turn', PRIO.act)
    if (hand.result && !before.result) {
      const r = hand.result
      for (const x of r.shown) fig(x.seat, 'show')
      later(() => {
        r.net.forEach((n, i) => {
          const s = hand.seats[i]
          if (!s) return
          const start = s.stack - n
          if (n > 0) fig(i, n >= start * 0.5 ? 'win_big' : 'win_small', PRIO.tell)
          else if (n < 0 && r.shown.some((x) => x.seat === i)) fig(i, -n >= start * 0.5 ? 'lose_big' : 'lost_pot', PRIO.tell)
        })
        const w = r.net.findIndex((n) => n > 0)
        if (w < 0) return
        const side = w === me && !youSeen() ? 'you' : stage!.geometry().seats.get(chairOf(t, me, w))?.side === 'r' ? 'right' : 'left'
        stage!.cue(DEALER, `push_${side}`, PRIO.act)
      }, 900)
    }
  }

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
   * plate; the board under it and under any plate it would reach, moved
   * right where it would lie on your own cards.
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
    const spot = (i: number) => g.seats.get(chairOf(t, me, i))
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
    mid.style.left = `${d.x}px`
    mid.style.top = `${Math.max(d.line + 128 * g.k, below, under)}px`
    const you = (els.youCards.parentElement as HTMLElement).getBoundingClientRect()
    const at = els.board.getBoundingClientRect()
    if (at.width && at.bottom > you.top - 4 && at.left < you.right + 10) {
      const room = width - 8 - (mid.getBoundingClientRect().right - felt.getBoundingClientRect().left)
      mid.style.left = `${d.x + Math.min(you.right + 10 - at.left, Math.max(0, room))}px`
    }
  }

  function stopWatching() {
    for (const stop of watching) stop()
    watching = []
    if (requeue) { clearTimeout(requeue); requeue = null }
  }

  const myChair = () => (table && net ? table.seats.findIndex((s) => s?.uid === net!.uid) : -1)

  function setBet(el: HTMLElement, n: number) {
    el.classList.toggle('empty', !n)
    ;(el.lastChild as HTMLElement).textContent = n ? formatChips(n) : ''
  }

  /** The other chairs, in the order play goes round from this player. */
  function othersFrom(t: TableDoc, me: number): number[] {
    const out: number[] = []
    for (let k = 1; k < t.size; k++) {
      const i = (me + k) % t.size
      if (t.seats[i]) out.push(i)
    }
    return out
  }

  function render() {
    if (!alive || !table || !net) return
    const t = table
    const me = myChair()
    if (t.closed || me < 0) return finished(t, me)
    const hand = t.hand && t.handId === t.hand.handId ? t.hand : null
    const live = hand && !hand.result ? hand : null
    const others = othersFrom(t, me)
    els.kind.textContent = t.kind === 'private' ? `private · code ${t.code}` : 'quick play'
    els.where.textContent = ` · ${t.seated} of ${t.size} · hand ${t.handNo || '–'} · blinds ${t.smallBlind}/${t.bigBlind}`
    const seatOf = (i: number) => (live ? live.seats[i] : null)
    const stackOf = (i: number) => seatOf(i)?.stack ?? t.seats[i]?.stack ?? 0
    const total = t.seats.reduce((a, s) => a + (s?.stack ?? 0), 0) || 2000

    // The others, round the table from this player.
    for (const [i, p] of plates) if (!others.includes(i)) { p.root.remove(); plates.delete(i) }
    others.forEach((i, k) => {
      let p = plates.get(i)
      if (!p) { p = seatEls(); plates.set(i, p) }
      if (els.opponents.children[k] !== p.root) els.opponents.insertBefore(p.root, els.opponents.children[k] ?? null)
      const uid = t.seats[i]!.uid
      const s = hand?.seats[i] ?? null
      const shown = hand?.result?.shown.find((x) => x.seat === i)
      p.name.textContent = guestName(uid)
      p.stack.textContent = formatChips(stackOf(i))
      drawTower(p.tower, stackOf(i), total, 3)
      setBet(p.bet, seatOf(i)?.bet ?? 0)
      p.dealer.hidden = !hand || hand.button !== i
      p.cards.replaceChildren(...(shown ? shown.cards.map(card) : live && s && !s.folded ? [card(null), card(null)] : []))
      p.last.textContent = t.seats[i]!.leaving ? 'Leaving'
        : live && !s ? 'Next hand'
        : s?.folded ? 'Folded'
        : live && s?.allIn ? 'All in'
        : hand?.result && hand.result.net[i] > 0 ? `Wins ${formatChips(hand.result.net[i])}` : ''
      p.root.classList.toggle('acting', live?.toAct === i)
    })
    // You.
    els.youName.textContent = 'You'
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
    syncFigures(t, me)
    cueFigures(t, me, prev, hand)
    prev = hand
    controls(t, hand, live, me, others.length)
    layout()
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

  function controls(t: TableDoc, hand: PublicHand | null, live: PublicHand | null, me: number, others: number) {
    const leaving = t.seats[me]?.leaving
    els.buttons.replaceChildren()
    const myTurn = !!live && live.toAct === me && !pending
    if (!myTurn) closeRaise()
    if (leaving) {
      els.prompt.textContent = 'You leave after this hand. Your turns check, or fold.'
    } else if (others === 0) {
      els.prompt.replaceChildren(...(t.kind === 'private'
        ? ['Waiting for friends. Give them this code: ', h('b', { class: 'online-share' }, t.code ?? '')]
        : ['Waiting for players…']))
    } else if (hand?.result) {
      els.prompt.textContent = resultText(hand, me)
    } else if (live && !live.seats[me]) {
      els.prompt.textContent = 'You are dealt in from the next hand.'
    } else if (live && live.toAct !== me) {
      els.prompt.textContent = `${nameOf(t.seats[live.toAct!]?.uid)} is thinking.`
    } else if (live && myTurn) {
      turn(live, me)
    } else if (!live) {
      els.prompt.textContent = 'Shuffling…'
    }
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
      : `${guestName(hand.seats[i]!.uid)} wins ${formatChips(n)}${withHand(i)}`)
    return `${said.join('; ')}.`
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
    closeRaise()
    els.buttons.replaceChildren()
    // A table that closes at the end of a hand closes in the same step that
    // settles it: show how that hand ended before saying so.
    const hand = t.hand
    const chair = hand?.result && net ? hand.seats.findIndex((s) => s?.uid === net!.uid) : -1
    let ending: HTMLElement | null = null
    if (hand?.result && chair >= 0) {
      els.board.replaceChildren(...hand.result.board.map(card))
      for (const [i, p] of plates) {
        const shown = hand.result.shown.find((x) => x.seat === i)
        if (shown) p.cards.replaceChildren(...shown.cards.map(card))
        setBet(p.bet, 0)
        if (hand.seats[i]) p.stack.textContent = formatChips(hand.seats[i]!.stack)
      }
      els.pot.textContent = '0'
      setBet(els.youBet, 0)
      els.youStack.textContent = formatChips(hand.seats[chair]!.stack)
      ending = h('p', { class: 'online-ending' }, resultText(hand, chair))
    }
    // Only a quick-play table breaks up under someone; a private one closes
    // when its last player leaves.
    const broke = t.closed && !leftOnPurpose && t.kind !== 'private'
    const why = leftOnPurpose
      ? 'You have left the table; your chips are back in your wallet.'
      : t.closed
        ? 'Everyone else has gone, so the table has closed; your chips are back in your wallet.'
        : 'Your time ran out twice in a row, so you were taken off the table; your chips are back in your wallet.'
    const back = h('button', { type: 'button', class: 'menu-item', onclick: () => lobby() }, h('span', null, 'Back to the lobby'))
    const finding = h('p', { class: 'online-note' })
    els.over.replaceChildren(h('div', { class: 'online-over-box' }, ending, h('p', null, why), finding, back))
    els.over.hidden = false
    if (broke) {
      // Straight on to another table, unless they would rather not.
      finding.textContent = 'Finding you another table…'
      requeue = setTimeout(() => { requeue = null; if (alive) seat(finding, null) }, REQUEUE_MS)
    } else if (leftOnPurpose) {
      requeue = setTimeout(() => { requeue = null; if (alive) lobby() }, REQUEUE_MS)
    }
  }

  els.leave.onclick = async () => {
    if (!net || !table) return lobby()
    const me = myChair()
    const inHand = table.hand && !table.hand.result && table.hand.seats[me] && !table.hand.seats[me]!.folded
    if (inHand && Date.now() - leaveArmed > 5000) {
      leaveArmed = Date.now()
      els.leave.textContent = 'Leave? Tap again'
      setTimeout(() => { els.leave.textContent = 'Leave' }, 5000)
      return
    }
    els.leave.textContent = 'Leave'
    leftOnPurpose = true
    const r = await net.leave(table.id).catch(() => ({ error: 'offline' }))
    if (r.error === 'not-seated') lobby()
    else if (r.error) { leftOnPurpose = false; els.clockText.textContent = `Could not leave (${r.error}).` }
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
      const who = live.toAct === myChair() ? 'Your turn' : nameOf(table.seats[live.toAct!]?.uid)
      els.clockText.textContent = `${who} · ${Math.ceil(left / 1000)}s`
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
    clearInterval(fidgets)
    stopWatching()
    stageDown()
    document.removeEventListener('keydown', keys)
  }
}

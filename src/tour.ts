/**
 * The tour's rules: what is unlocked, how respect is earned, and what a
 * finished table changes. Pure functions over a Save -- no DOM, no storage --
 * so they can be checked from node.
 *
 * Progression is RESPECT, per table, and it is diegetic (design doc: "Respect
 * IS the progression system -- no XP, no levels"). There is no number on
 * screen. What the player sees is what the table CALLS them, which changes
 * as they climb, and is announced explicitly when it flips.
 */
import { TABLES, TOUR, TABLE_BY_ID, ROSTER, GUESTS, CHARACTERS, fullCast, ledgerId, type TableData, type CharacterData } from './content.js'
import { characterRecord, tableRecord, type Save } from './save.js'

export type TableState = 'sealed' | 'open' | 'cleared'

export function tableState(save: Save, id: string): TableState {
  const t = TABLE_BY_ID[id]
  // The Phoenix's table is open only while its gauntlet holds it open, and
  // sealed (off the map) the rest of the time, beaten or not.
  if (t?.kind === 'hidden') return save.phoenix?.open ? 'open' : 'sealed'
  if (save.tables[id]?.cleared) return 'cleared'
  if (!t) return 'sealed'
  if (t.kind === 'tour') {
    if (t.position === 1) return 'open'
    const prev = TOUR.find((x) => x.position === t.position - 1)
    return prev && save.tables[prev.id]?.cleared ? 'open' : 'sealed'
  }
  if (t.id === 'champions_1') return tourComplete(save) ? 'open' : 'sealed'
  const prev = TABLES.find((x) => x.position === t.position - 1)
  return prev && save.tables[prev.id]?.cleared ? 'open' : 'sealed'
}

/**
 * Whether the map shows a table at all. The finale stays off the map until it
 * is open: the misdirection is that the tour appears to climb toward the
 * grandest room, and a locked ninth door marked "Death" would spend the
 * ending on the first screen.
 */
export function isVisible(save: Save, id: string): boolean {
  const t = TABLE_BY_ID[id]
  if (!t) return false
  // (the Pyre is off the map unless its gauntlet holds it open, beaten or not;
  // the finale, once won, stays on it after the tour begins again)
  if (t.kind === 'hidden') return tableState(save, id) !== 'sealed'
  if (t.kind === 'finale') return tableState(save, id) !== 'sealed' || everCleared(save, id)
  return true
}

/**
 * Whether the player has ever cleared this table: on this tour, or on one
 * before they began again (beginAgain keeps `firstClearedAt`). What was opened
 * stays open: the table's open game, its room in the book.
 */
export function everCleared(save: Save, id: string): boolean {
  const r = save.tables[id]
  return !!r && (r.cleared || r.firstClearedAt !== null)
}

/** Whether the book may show this table's room and people: open on this tour, or cleared on any. */
export function tableKnown(save: Save, id: string): boolean {
  return tableState(save, id) !== 'sealed' || everCleared(save, id)
}

export function tourComplete(save: Save): boolean {
  return TOUR.every((t) => save.tables[t.id]?.cleared)
}

/** Where the tour goes next: the first open table not yet cleared. */
export function nextTable(save: Save): TableData | null {
  return TABLES.find((t) => tableState(save, t.id) === 'open') ?? null
}

// ---------------------------------------------------------------- respect

/**
 * Points needed for each tier. Earned at the table by winning pots worth
 * something, winning showdowns (the table SAW your cards), and knocking
 * players out. Tuned so a table you win usually reaches tier 3 near its end,
 * and a table you lose leaves you somewhere in the middle for the rematch.
 */
export const RESPECT_THRESHOLDS = [0, 4, 10, 18]

export const RESPECT_POINTS = {
  /** Net gain in a hand of at least 10 big blinds. */
  pot: 1,
  /** ...and again for 30 or more. */
  bigPot: 1,
  showdownWin: 1,
  knockout: 3,
}

export function tierFor(points: number): number {
  let tier = 0
  RESPECT_THRESHOLDS.forEach((t, i) => { if (points >= t) tier = i })
  return tier
}

// ---------------------------------------------------------------- open tables

/** Chairs at an open table, besides the player's: the room's four. */
export const OPEN_TABLE_CHAIRS = 4

function shuffled<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Who the player may seat at an open table (the owner: "characters that have
 * been played against at the tables"): everyone they have sat down with, from
 * any table, champions included once they have taken a chair -- so a late
 * champion never met (Odysseus, skipped) is not here. Each half of a two-man
 * chair counts on his own, and a second look (the Green Knight bare, Holmes in
 * his deerstalker) comes in by his mark. A guest comes in by meeting him too,
 * except the Phoenix, which has to be beaten (unlockedBy). In tour order,
 * table by table and chair by chair, each look beside its man, guests last.
 */
export function openTablePool(save: Save): string[] {
  const met = (id: string) => !!save.characters[id]?.met
  const open = (c: CharacterData) =>
    c.lookOf ? !!save.marks[c.lookOf.mark]
      : c.role === 'guest' ? (c.unlockedBy === 'beaten' ? !!save.characters[c.id]?.beaten : met(c.id))
      : c.role !== 'dealer' && met(c.id)
  const order: string[] = []
  const add = (id: string | undefined) => {
    if (!id || order.includes(id)) return
    order.push(id)
    for (const l of CHARACTERS[id]?.looks ?? []) order.push(l.id)
  }
  for (const t of TABLES) for (const id of fullCast(t)) { add(id); add(CHARACTERS[id]?.other?.character) }
  for (const c of [...ROSTER, ...GUESTS]) add(c.id)
  const pool = order.filter((id) => CHARACTERS[id] && open(CHARACTERS[id]))
  const guest = (id: string) => CHARACTERS[id].role === 'guest'
  return [...pool.filter((id) => !guest(id)), ...pool.filter(guest)]
}

/**
 * Whether these opponents can sit down together at an open table: one to
 * four of them (heads up against anyone is allowed), nobody twice, all from
 * the pool. Both halves of a two-man chair may sit at once, and a man beside
 * his own second look (the owner: "that's all perfectly fine").
 */
export function isOpenCast(save: Save, ids: string[]): boolean {
  const pool = openTablePool(save)
  return ids.length >= 1 && ids.length <= OPEN_TABLE_CHAIRS && new Set(ids).size === ids.length &&
    ids.every((id) => pool.includes(id))
}

/**
 * A table dealt at random, for a player who would rather not choose (the
 * picker's "Deal me a table"): a full table from the pool. One chair goes to
 * someone from this room, so its own banter and player-directed lines still
 * have a speaker; the others draw from everyone the player has played
 * against, this room included, so early in the tour, with few met, the table
 * looks much as it always did.
 */
export function openTableCast(table: TableData, save: Save, rng: () => number): string[] {
  const pool = openTablePool(save)
  const room = fullCast(table)
  // Fall back on the room's own chairs if nobody from it has been met (a check run's fresh save).
  const locals = shuffled(room.some((id) => pool.includes(id)) ? room.filter((id) => pool.includes(id)) : table.seats, rng)
  const host = locals.slice(0, 1)
  const rest = shuffled(pool.filter((id) => !host.includes(id)), rng)
  for (const id of locals) if (!rest.includes(id) && !host.includes(id)) rest.push(id)
  return shuffled([...host, ...rest].slice(0, OPEN_TABLE_CHAIRS), rng)
}

export function canPlayOpenTable(save: Save, table: TableData): boolean {
  return table.kind === 'tour' && everCleared(save, table.id)
}

// ---------------------------------------------------------------- results

export type TableOutcome = {
  table: string
  mode: 'tour' | 'open'
  won: boolean
  place: number
  hands: number
  /** Everyone who sat at the table during the sitting, arrivals included. */
  sat: string[]
  /** Late arrivals who never sat down because the table ended first. */
  missed: string[]
  respectTier: number
  respectPoints: number
}

export type OutcomeEffects = {
  /** First-time beaten: these legends are now closed in the ledger. */
  newlyBeaten: string[]
  firstClear: boolean
  /** A table the win opened on the map. */
  unlocked: TableData | null
  /**
   * The Phoenix's gauntlet, when this sitting moved it: 'stirring' (the last
   * second place it needed), 'open' (it has come), 'reset' (it was lost to,
   * and every second place is forgotten), 'beaten'.
   */
  phoenix: 'stirring' | 'open' | 'reset' | 'beaten' | null
}

// ---------------------------------------------------------------- the Phoenix

/** The table where the gauntlet ends: the last story table. */
export const GAUNTLET_END = () => TOUR[TOUR.length - 1]

/**
 * The Phoenix's hidden gauntlet (the owner's design: "a hidden grind, and a
 * very rare character to unlock"). Finish SECOND at every story table, then
 * win the eighth, and the Phoenix opens its table: one heads-up sitting.
 * Beat it and it is unlocked; lose and the gauntlet resets -- every second
 * place forgotten. Seconds count in tour sittings only, and in any order;
 * once it is beaten the gauntlet is over for good.
 */
function advanceGauntlet(save: Save, o: TableOutcome, table: TableData | undefined): OutcomeEffects['phoenix'] {
  const g = save.phoenix
  if (!table || o.mode !== 'tour') return null
  if (table.kind === 'hidden') {
    g.attempts++
    g.open = false
    if (o.won) return 'beaten'
    g.seconds = []
    return 'reset'
  }
  if (table.kind !== 'tour' || save.characters[GAUNTLET_PHOENIX]?.beaten) return null
  const all = () => TOUR.every((t) => g.seconds.includes(t.id))
  if (o.place === 2 && !g.seconds.includes(table.id)) {
    g.seconds.push(table.id)
    if (all()) return 'stirring'
  }
  if (o.won && table.id === GAUNTLET_END().id && all() && !g.open) {
    g.open = true
    return 'open'
  }
  return null
}

const GAUNTLET_PHOENIX = 'phoenix'

/**
 * Apply a finished sitting to the save. Winning a table beats everyone who
 * sat at it -- you ended holding every chip they brought. A champion who
 * never sat down (Odysseus, if you clear Athens before he arrives) is NOT
 * beaten: the design doc's deliberate, visible cost.
 */
export function applyOutcome(save: Save, o: TableOutcome, now = new Date().toISOString()): OutcomeEffects {
  const before = new Set(TABLES.filter((t) => tableState(save, t.id) !== 'sealed').map((t) => t.id))
  const rec = tableRecord(save, o.table)
  const table = TABLE_BY_ID[o.table]
  const effects: OutcomeEffects = { newlyBeaten: [], firstClear: false, unlocked: null, phoenix: null }

  if (o.mode === 'tour') {
    rec.attempts++
    rec.bestPlace = rec.bestPlace === null ? o.place : Math.min(rec.bestPlace, o.place)
  }
  // Respect never goes backwards, and open tables earn it too: it is the
  // same room and the same people.
  rec.respectTier = Math.max(rec.respectTier, o.respectTier)
  rec.respectPoints = Math.max(rec.respectPoints, o.respectPoints)

  if (o.won) {
    if (o.mode === 'tour') {
      rec.wins++
      if (!rec.cleared) {
        rec.cleared = true
        rec.firstClearedAt = now
        effects.firstClear = true
      }
      rec.fastestWin = rec.fastestWin === null ? o.hands : Math.min(rec.fastestWin, o.hands)
      rec.respectTier = Math.max(rec.respectTier, 3)
      rec.respectPoints = Math.max(rec.respectPoints, RESPECT_THRESHOLDS[3])
    }
    // a second look's man is beaten under his own name (ledgerId)
    for (const id of new Set(o.sat.map(ledgerId))) {
      const c = characterRecord(save, id)
      if (!c.beaten) {
        c.beaten = now
        effects.newlyBeaten.push(id)
      }
    }
    save.record.tablesWon++
    if (table?.kind === 'finale') save.record.deathWins++
  } else {
    if (o.mode === 'tour') rec.losses++
    save.record.tablesLost++
    if (table?.kind === 'finale') save.record.deathLosses++
  }

  effects.phoenix = advanceGauntlet(save, o, table)
  const after = TABLES.filter((t) => tableState(save, t.id) !== 'sealed')
  effects.unlocked = after.find((t) => !before.has(t.id)) ?? null
  return effects
}

/** Everyone on the roster the player has beaten at least once. */
export function beatenCount(save: Save): number {
  return ROSTER.filter((c) => save.characters[c.id]?.beaten).length
}

// ---------------------------------------------------------------- beginning again

/** The losses at a table on this tour: Death's welcome back goes by these, the ledger by the whole tally. */
export function lossesThisTour(save: Save, id: string): number {
  const r = save.tables[id]
  return r ? Math.max(0, r.losses - (r.priorLosses ?? 0)) : 0
}

/** Begin again is offered once the finale is won on this tour (the owner's prestige: finish first). */
export function canBeginAgain(save: Save): boolean {
  return tableState(save, 'finale') === 'cleared'
}

/**
 * Back to the first table (the owner: "never remove a player's characters
 * they have unlocked or paid for or anything like that. It should just reset
 * the campaign back to table 1"). Only the TOUR starts over: every table
 * sealed again behind the White House, respect back to a stranger's, a seat
 * at a tour table given up. Everything won stays won: who has been met and
 * beaten (so every figure and every open-table chair), the marks and the
 * looks they earn, the career record and each table's tally, the open tables
 * themselves (everCleared), the Phoenix's gauntlet, the settings (but the
 * figure: the new tour is played as the Revenant, which it earns). Online
 * chips and purchases live on the server and are never touched. Returns
 * false, changing nothing, unless the finale has been won on this tour.
 */
export function beginAgain(save: Save): boolean {
  if (!canBeginAgain(save)) return false
  for (const r of Object.values(save.tables)) {
    r.cleared = false
    r.respectTier = 0
    r.respectPoints = 0
    r.priorLosses = r.losses
  }
  // an open table is not the tour's: its seat is kept
  if (save.active?.mode === 'tour') save.active = null
  save.prestige++
  // the tour is played through as the Revenant, the Stranger come back (the
  // owner): the figure it earns (web/screens/shared.ts REVENANT), chosen for
  // the player; the Ledger's Your figure can change it like any other
  save.settings.avatar = 'revenant'
  return true
}

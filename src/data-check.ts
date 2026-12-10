/**
 * CONTENT CHECK: every character, table, line of dialogue and mark in data/
 * is well-formed and consistent with the rest.
 *
 * Content is data (non-negotiable #1 pushes all personality there, and the
 * dialogue was always data), which means a typo in a JSON file is a bug the
 * type checker cannot see. This is the type checker for content. It also
 * enforces the design doc's rules that CAN be checked mechanically: one
 * dealer plant per table, speakers who are actually in the room, placeholders
 * the game knows how to fill, and the copyright tripwires.
 *
 *   npm run check:data
 */
import { BASIC, CHARACTERS, TABLES, TABLE_BY_ID, DIALOGUE, DEALER, MARKS, STORY, UNINVITED, fullCast, tableSpeakers, type Line } from './content.js'
import { QUIRKS } from './quirks.js'
import { CONDITION_TYPES, conditionErrors } from './marks.js'
import { CALLOUT_ACTIONS, SHOWDOWN_POOLS, HAND_POOLS, RERAISED, BEAT_PREFIX, isStage } from './chatter.js'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { LEGENDS } from '../server/src/catalog.js'
import { fileURLToPath } from 'node:url'

const errors: string[] = []
const warnings: string[] = []
const err = (where: string, msg: string) => errors.push(`${where}: ${msg}`)
const warn = (where: string, msg: string) => warnings.push(`${where}: ${msg}`)

const TODO = (v: unknown) => v === 'TODO' || (Array.isArray(v) && v.includes('TODO'))

// ---------------------------------------------------------------- characters

/** Everyone with a character file: the second looks (SECOND_LOOKS) are copies, checked on their own below. */
const PEOPLE = Object.values(CHARACTERS).filter((c) => !c.lookOf)
const DIALS = ['aggression', 'tightness', 'bluffFrequency', 'tiltSensitivity', 'adaptivity', 'betRespect', 'skill', 'noise'] as const
const CORRELATES = new Set(['strong', 'weak', 'bluffing', 'tilted'])
const PROFILE = ['ledger', 'ledger_beaten', 'history', 'at_the_table', 'look', 'prop', 'public_domain'] as const

for (const c of PEOPLE) {
  const w = `character ${c.id}`
  if (c.role === 'guest') {
    // On a table, he would be on the map, in the intro and in the ledger.
    // ...or to a hidden table, which is off the map until it opens.
    if (c.table !== null && TABLES.find((t) => t.id === c.table)?.kind !== 'hidden') {
      err(w, 'a guest belongs to no table, or to a hidden one: "table" must be null')
    }
    if (c.arrives) err(w, 'a guest is not a late arrival')
  } else if (!TABLES.some((t) => t.id === c.table)) err(w, `unknown table "${c.table}"`)
  if (!['he', 'she', 'it', 'they'].includes(c.pronoun)) err(w, `bad pronoun "${c.pronoun}"`)
  for (const d of DIALS) {
    const v = c.dials?.[d]
    if (typeof v !== 'number' || v < 0 || v > 1) err(w, `dial ${d} must be a number in 0..1 (got ${v})`)
  }
  for (const q of c.quirks ?? []) if (!QUIRKS[q.type]) err(w, `unknown quirk "${q.type}"`)
  if (c.role !== 'dealer' && (c.quirks ?? []).length === 0) warn(w, 'no quirk: dials alone converge on same-y bots')
  const signals = new Set<string>()
  for (const t of c.tells ?? []) {
    if (!t.signal || !t.text) err(w, 'a tell needs a signal and text')
    if (signals.has(t.signal)) err(w, `duplicate tell signal "${t.signal}"`)
    signals.add(t.signal)
    if (!CORRELATES.has(t.correlate)) err(w, `tell "${t.signal}" has unknown correlate "${t.correlate}"`)
    if (t.reliability < 0 || t.reliability > 1) err(w, `tell "${t.signal}" reliability out of range`)
  }
  if (c.role === 'dealer' && (c.tells?.length || c.dials.noise > 0)) {
    err(w, 'the dealer must have no tells and no noise: he is the endpoint of the legibility curve')
  }
  if (c.epithet === 'TODO' || !c.epithet) warn(w, 'no epithet')
  for (const k of PROFILE) {
    const v = (c.profile as any)?.[k]
    if (v === undefined || TODO(v) || (Array.isArray(v) ? v.length === 0 : !String(v).trim())) {
      err(w, `profile.${k} is not written`)
    }
  }
}

// ---------------------------------------------------------------- tables

const positions = new Set<number>()
for (const t of TABLES) {
  const w = `table ${t.id}`
  if (positions.has(t.position)) err(w, `duplicate position ${t.position}`)
  positions.add(t.position)
  for (const id of t.seats) if (!CHARACTERS[id]) err(w, `seat "${id}" is not a character`)
  for (const id of fullCast(t)) {
    // A hidden table (the Phoenix's) is off the map until it opens: the one
    // place a guest may hold a chair.
    if (CHARACTERS[id]?.role === 'guest' && t.kind !== 'hidden') err(w, `"${id}" is a guest: seating him here puts him on the map`)
  }
  if (t.champion && !fullCast(t).includes(t.champion)) err(w, `champion "${t.champion}" never sits at this table`)
  if (t.lessons !== undefined && !(t.lessons >= 0 && t.lessons <= 1)) err(w, `lessons must be a chance, 0..1 (got ${t.lessons})`)
  if (t.lessons && t.kind !== 'tour') err(w, 'lessons belong to the story tables: by the champions the player reads alone')
  if (t.arrival) {
    const a = t.arrival
    if (!CHARACTERS[a.character]) err(w, `arrival "${a.character}" is not a character`)
    if (a.afterEliminationOf && !t.seats.includes(a.afterEliminationOf)) err(w, `arrival waits on "${a.afterEliminationOf}", who is not seated`)
    if (!a.afterEliminationOf && !a.afterEliminations) err(w, 'arrival has no trigger')
    if (!t.presence) warn(w, 'late arrival but no presence line')
  }
  if (t.visitor) {
    const v = t.visitor
    const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A']
    if (CHARACTERS[v.character]?.role !== 'guest') err(w, `visitor "${v.character}" must be a guest, or the ROSTER and the map give him away`)
    if (v.holeRanks?.length !== 2 || !v.holeRanks.every((r) => RANKS.includes(r))) err(w, 'visitor.holeRanks must be two card ranks')
    if (t.kind === 'finale') err(w, 'no visitors at the finale')
    if (!DIALOGUE[t.id]?.visitor_arrival?.length) err(w, 'a visitor needs visitor_arrival lines')
    if (!DIALOGUE[t.id]?.eliminated?.[v.character]?.length) err(w, `no eliminated lines for the visitor ${v.character}`)
  }
  if (t.seats.length + 1 > 6) err(w, 'more than five opponents will not fit a landscape phone')
  for (const k of ['place', 'region', 'era', 'teaser', 'hook', 'room', 'music', 'entrance'] as const) {
    if (!t[k] || TODO(t[k])) err(w, `${k} is not written`)
  }
  if (!t.ambience?.length || TODO(t.ambience)) err(w, 'ambience is not written')
  if (!DIALOGUE[t.id]) err(w, 'no dialogue file')
}

// ---------------------------------------------------------------- dialogue

const TRIGGERS = new Set([
  'table_open', 'champion_arrival', 'champion_missed', 'headsup_start', 'player_wins_pot',
  'player_thinking_long', 'player_bad_beat', 'champion_loses_pot', 'first_elimination',
  'player_eliminates', 'player_wins_big_pot', 'player_all_in', 'blinds_up',
])
const READS = new Set(['loose', 'tight', 'aggressive', 'passive', 'bluffed', 'folds_fast', 'thinks_long'])
const PLACEHOLDER = /\{(\w+)\}/g
// The player is "Stranger" to everyone, written out: no line may fill in the
// name they signed, a nickname or a title (the owner, December 2026).
const KNOWN_PLACEHOLDERS = new Set(['tell'])
/** Phrases that belong to someone else's copyright or to the wrong century. */
const TRIPWIRES = [
  /i am spartacus/i, /this is sparta/i, /\bHAL\b/, /\bdave\b/i, /larry talbot/i,
  /elementary, my dear/i, /flying dutchman/i, /\barchimedes\b/i, /\bmerlyn\b/i,
  /\bnasa\b/i, /\bklaatu\b/i, /\brobby\b/i, /one does not simply/i,
  /god of mischief/i, /glorious purpose/i, /puny god/i, /\bavengers?\b/i, /\bmarvel\b/i,
]
/**
 * The one meme in the game, allowed in exactly one place: the line that gets
 * its speaker shown out (uninvited.json, offence). Anywhere else it is the
 * anachronistic wink the design doc bans.
 */
const SIX_SEVEN = /\b(six|6)\W*(seven|7)\b/i
TRIPWIRES.push(SIX_SEVEN)
/**
 * No line takes a side between political parties, whatever its source (the
 * owner). Profiles may keep their history (Teddy's third-party run); a line
 * about Rome's Republic says "the Republic", not "Republican".
 */
TRIPWIRES.push(/\b(republicans?|democrats?|democratic party|GOP|whigs?|federalists?|tory|tories)\b/i)

const ids = new Map<string, string>()
function checkLine(l: Line, where: string, speakers: Set<string>, allow: RegExp[] = []) {
  if (!l || typeof l !== 'object') return err(where, 'not a line object')
  if (!l.id) err(where, 'line without id')
  else if (ids.has(l.id)) err(where, `duplicate line id "${l.id}" (also in ${ids.get(l.id)})`)
  else ids.set(l.id, where)
  if (!l.text?.trim()) err(where, `line ${l.id} has no text`)
  if (!speakers.has(l.speaker)) err(where, `line ${l.id}: speaker "${l.speaker}" is not at this table`)
  if (l.trigger && !TRIGGERS.has(l.trigger) && !/^hand_\d+_start$/.test(l.trigger)) {
    err(where, `line ${l.id}: unknown trigger "${l.trigger}"`)
  }
  for (const m of (l.text ?? '').matchAll(PLACEHOLDER)) {
    if (!KNOWN_PLACEHOLDERS.has(m[1])) err(where, `line ${l.id}: unknown placeholder {${m[1]}}`)
    else if (m[1] === 'tell' && where !== 'dealer lessons') err(where, `line ${l.id}: {tell} is filled in only in lessons`)
  }
  for (const re of TRIPWIRES) if (!allow.includes(re) && re.test(l.text ?? '')) err(where, `line ${l.id}: tripwire ${re}`)
  if (l.type === 'stage_direction' && !/^\[.*\]$/.test(l.text.trim())) warn(where, `line ${l.id}: stage direction without [brackets]`)
}

for (const t of TABLES) {
  const d = DIALOGUE[t.id]
  if (!d) continue
  const w = `dialogue ${t.id}`
  const speakers = new Set(['death', 'narration', ...tableSpeakers(t)])
  const all = (xs: Line[] | undefined, sub: string) => (xs ?? []).forEach((l) => checkLine(l, `${w} ${sub}`, speakers))

  all(d.table_intro, 'table_intro')
  all(d.dealer_plant, 'dealer_plant')
  all(d.death_asides, 'death_asides')
  all(d.champion_arrival, 'champion_arrival')
  all(d.champion_missed, 'champion_missed')
  all(d.visitor_arrival, 'visitor_arrival')
  all(d.champion_headsup, 'champion_headsup')
  all(d.player_busted, 'player_busted')
  all(d.champion_defeat, 'champion_defeat')
  all(d.reads_you, 'reads_you')
  for (const [tier, lines] of Object.entries(d.player_directed ?? {})) all(lines, `player_directed.${tier}`)
  for (const [key, pair] of Object.entries(d.banter_pairs ?? {})) {
    for (const x of pair.exchanges ?? []) all(x, `banter ${key}`)
  }
  for (const [id, lines] of Object.entries(d.eliminated ?? {})) {
    if (!speakers.has(id)) err(w, `eliminated lines for "${id}", who is not at this table`)
    all(lines, `eliminated.${id}`)
  }
  for (const [n, lines] of Object.entries(d.rematch_ladder ?? {})) all(lines, `rematch_ladder.${n}`)

  if (!d.table_intro?.length) err(w, 'no table_intro')
  // The one "the dealer arranged it" beat. More than one sequence is a second plant.
  const plant = d.dealer_plant ?? []
  if (t.kind !== 'finale' && t.kind !== 'hidden' && plant.length === 0) err(w, 'no dealer_plant')
  if (plant.length) {
    const tr = plant[0].trigger ?? ''
    if (!/^hand_\d+_start$/.test(tr) && tr !== 'champion_arrival') err(w, `dealer_plant must open with hand_NN_start or champion_arrival, not "${tr}"`)
    if (plant.slice(1).some((l) => l.trigger)) err(w, 'dealer_plant has a second trigger: that is a second plant')
  }
  if (t.kind !== 'finale') {
    // A heads-up table that starts at a higher tier only needs the tiers it can reach.
    for (const tier of ['tier_0', 'tier_1', 'tier_2', 'tier_3'].slice(t.respectStart)) {
      if (!d.player_directed?.[tier]?.length) err(w, `player_directed.${tier} is empty`)
    }
  }
  if ((d as { earned_names?: unknown }).earned_names) err(w, 'earned_names: the player is "Stranger" at every tier now; write it into the lines')
  for (const id of fullCast(t)) if (!d.eliminated?.[id]?.length) err(w, `no eliminated lines for ${id}`)
  if (!d.player_busted?.length) err(w, 'no player_busted lines')
  if (!d.champion_defeat?.length) err(w, 'no champion_defeat lines')
  if (t.arrival && !d.champion_arrival?.length) err(w, 'late arrival but no champion_arrival lines')
  if (t.arrival?.delayHands && !d.champion_missed?.length) err(w, 'a missable arrival needs champion_missed lines')
  if (t.champion && !(d.champion_headsup ?? []).some((l) => l.trigger === 'headsup_start')) err(w, 'no headsup_start line')
  for (const l of d.reads_you ?? []) if (!l.when || !READS.has(l.when)) err(w, `reads_you line ${l.id}: unknown "when" ${l.when}`)
  const foreshadow = Object.values(d).flat(3).filter((x: any) => x && typeof x === 'object' && x.foreshadow).length
  if (foreshadow > 4) warn(w, `${foreshadow} foreshadow lines: ration them (design doc)`)
}

// ---------------------------------------------------------------- needles

// Old friends needling (banter_pairs.*.needles). The first line names who is
// being needled; both must be at the table, and they must be two people.
for (const t of TABLES) {
  const d = DIALOGUE[t.id]
  if (!d) continue
  const speakers = new Set(['death', 'narration', ...tableSpeakers(t)])
  for (const [key, pair] of Object.entries(d.banter_pairs ?? {})) {
    const w = `dialogue ${t.id} needles ${key}`
    // Needles belong to a pair with a relationship: both people must be in it.
    const inPair = new Set((pair.exchanges ?? []).flat().map((l) => l.speaker))
    for (const x of pair.needles ?? []) {
      if (!x.length) { err(w, 'empty needle'); continue }
      x.forEach((l) => checkLine(l, w, speakers))
      const [first] = x
      if (!first.to) err(w, `needle ${first.id}: the first line must say who it is aimed at ("to")`)
      else if (!tableSpeakers(t).includes(first.to)) err(w, `needle ${first.id}: "${first.to}" is not at this table`)
      else if (first.to === first.speaker) err(w, `needle ${first.id}: aimed at the speaker`)
      if (!tableSpeakers(t).includes(first.speaker)) err(w, `needle ${first.id}: only a player can take a pot, not "${first.speaker}"`)
      for (const who of [first.speaker, first.to]) {
        if (who && !inPair.has(who)) err(w, `needle ${first.id}: "${who}" has no exchange in this pair; needles are for pairs with a relationship`)
      }
      if (first.trigger || x.some((l) => l.foreshadow)) err(w, `needle ${first.id}: needles carry no trigger and no foreshadowing`)
    }
  }
}

// ---------------------------------------------------------------- callouts

/**
 * Callouts are spoken while cards are live, so the words themselves must not
 * be a tell: they may pun on the ACTION, never claim or deny a hand ("I've
 * got you", "nothing here"), and a fold never says what was folded. These are
 * the phrases that give a hand away; the list is blunt on purpose.
 */
const CALLOUT_LEAKS = [
  /\bbluff/i, /\bnuts\b/i, /\bgot (you|it|this)\b/i, /\bhave you now\b/i, /\bnothing (here|to|at all)\b/i,
  /\b(good|bad|strong|weak|great|poor|lousy|terrible|fine|best|worst) (hand|cards)\b/i,
  /\b(my|these|this) (hand|cards)\b/i, /\bbeat (this|that|me|mine)\b/i, /\bslow.?play/i, /\btrap/i,
  /\bdraw(s|ing)?\b/i, /\bsure thing\b/i, /\bwinner\b/i, /\bmonster hand\b/i,
]
const CONTRACTION = /n't\b|'(re|ve|ll|m|d)\b/i

// A character whose every line of dialogue is a stage direction does not
// speak (the Horseman, Cerberus): every callout of theirs must be a gesture.
const spoken = new Map<string, { lines: number; stage: number }>()
const walk = (v: unknown): void => {
  if (Array.isArray(v)) return v.forEach(walk)
  if (!v || typeof v !== 'object') return
  const l = v as Partial<Line>
  if (typeof l.speaker === 'string' && typeof l.text === 'string') {
    const s = spoken.get(l.speaker) ?? { lines: 0, stage: 0 }
    s.lines++
    if (l.type === 'stage_direction') s.stage++
    spoken.set(l.speaker, s)
    return
  }
  Object.values(v).forEach(walk)
}
Object.values(DIALOGUE).forEach(walk)

let calloutCount = 0
for (const c of PEOPLE) {
  const w = `character ${c.id} callouts`
  const co = c.callouts as Record<string, unknown> | undefined
  if (!co) { warn(`character ${c.id}`, 'no callouts: silent at the table'); continue }
  const mute = (spoken.get(c.id)?.lines ?? 0) > 0 && spoken.get(c.id)!.stage === spoken.get(c.id)!.lines
  const tells = (c.tells ?? []).map((t) => t.text.toLowerCase())
  for (const [action, lines] of Object.entries(co)) {
    const beat = action.startsWith(BEAT_PREFIX)
    if (beat && !CHARACTERS[action.slice(BEAT_PREFIX.length)]) { err(w, `${action}: no character "${action.slice(BEAT_PREFIX.length)}"`); continue }
    if (!beat && ![...CALLOUT_ACTIONS, RERAISED, ...SHOWDOWN_POOLS, ...HAND_POOLS].includes(action as never)) { err(w, `unknown action "${action}"`); continue }
    if (!Array.isArray(lines) || !lines.length) { err(w, `${action} must be a non-empty list of lines`); continue }
    const seen = new Set<string>()
    for (const text of lines) {
      if (typeof text !== 'string' || !text.trim()) { err(w, `${action}: empty line`); continue }
      calloutCount++
      if (seen.has(text)) err(w, `${action}: duplicate "${text}"`)
      seen.add(text)
      const stage = isStage(text)
      if (!stage && /[[\]]/.test(text)) err(w, `${action}: "${text}" -- a stage direction is the whole line in [brackets]`)
      if (mute && !stage) err(w, `${action}: "${text}" -- ${c.short} does not speak; callouts must be [stage directions]`)
      if (/\{\w+\}/.test(text)) err(w, `${action}: "${text}" -- callouts address the table, not the player: no placeholders`)
      for (const re of TRIPWIRES) if (re.test(text)) err(w, `${action}: "${text}" -- tripwire ${re}`)
      // A showdown's words come after the cards are face up: talking about the hand gives nothing away.
      if (!beat && !([...SHOWDOWN_POOLS, ...HAND_POOLS] as string[]).includes(action)) for (const re of CALLOUT_LEAKS) if (re.test(text)) err(w, `${action}: "${text}" -- reads as hand strength (${re})`)
      for (const t of tells) if (text.toLowerCase().includes(t)) err(w, `${action}: "${text}" -- repeats the tell "${t}" and would teach a false read`)
      if (c.role === 'dealer' && CONTRACTION.test(text)) err(w, `${action}: "${text}" -- Death does not use contractions`)
      if (text.length > 70) warn(w, `${action}: "${text}" is long for a callout (${text.length} chars)`)
    }
  }
}

// The plain words (data/basic.json) are said by anyone who speaks, Death included.
for (const action of CALLOUT_ACTIONS) {
  const w = `basic ${action}`
  const lines = BASIC[action]
  if (!Array.isArray(lines) || !lines.length) { err(w, 'must be a non-empty list of plain words (data/basic.json)'); continue }
  for (const text of lines) {
    if (typeof text !== 'string' || !text.trim() || isStage(text) || /[[\]{}]/.test(text)) { err(w, `"${text}" -- plain spoken words only`); continue }
    for (const re of [...CALLOUT_LEAKS, ...TRIPWIRES]) if (re.test(text)) err(w, `"${text}" -- ${re}`)
    if (CONTRACTION.test(text)) err(w, `"${text}" -- Death says these too, and he does not use contractions`)
  }
}
for (const k of Object.keys(BASIC)) if (!(CALLOUT_ACTIONS as string[]).includes(k)) err('basic', `unknown action "${k}"`)

const dealerSpeakers = new Set(['death'])
for (const [key, lines] of Object.entries(DEALER)) {
  if (!Array.isArray(lines)) continue
  lines.forEach((l) => checkLine(l, `dealer ${key}`, dealerSpeakers))
}
for (const k of ['first_map', 'player_loses_table', 'rematch_table', 'replay_cleared', 'open_table', 'resume', 'table_won']) {
  if (!DEALER[k]?.length) err('dealer', `no "${k}" lines`)
}
// {tell} is filled in only for Death's lessons, and every lesson needs it:
// it is the tell being pointed out. A lesson's correlate chooses it.
for (const [key, lines] of Object.entries(DEALER)) {
  for (const l of Array.isArray(lines) ? lines : []) {
    const hasTell = (l.text ?? '').includes('{tell}')
    if (key === 'lessons') {
      if (!hasTell) err('dealer lessons', `line ${l.id} does not name the tell ({tell})`)
      if (!l.correlate || !CORRELATES.has(l.correlate)) err('dealer lessons', `line ${l.id}: bad correlate "${l.correlate}"`)
    } else if (hasTell) err(`dealer ${key}`, `line ${l.id}: {tell} is filled in only in lessons`)
  }
}
if (TABLES.some((t) => (t.lessons ?? 0) > 0)) {
  for (const c of CORRELATES) {
    if (!(DEALER.lessons ?? []).some((l) => l.correlate === c)) err('dealer lessons', `no lesson for a ${c} tell`)
  }
}

// ---------------------------------------------------------------- returns

for (const c of PEOPLE) {
  const r = c.returns
  if (!r) continue
  const w = `character ${c.id} returns`
  if (!Number.isInteger(r.afterHands) || r.afterHands < 1) err(w, 'afterHands must be a whole number of hands, 1 or more')
  if (r.stack !== 'average' && !(typeof r.stack === 'number' && r.stack > 0)) err(w, 'stack must be "average" or a positive number')
  if (!r.lines?.some((l) => l.speaker === c.id)) err(w, 'the returner has nothing to say')
  for (const l of r.lines ?? []) checkLine(l, w, new Set(['death', 'narration', c.id]))
}

// ---------------------------------------------------------------- one chair, two men

for (const c of PEOPLE) {
  const o = c.other
  if (!o) continue
  const w = `character ${c.id} other`
  const them = CHARACTERS[o.character]
  if (!them) { err(w, `"${o.character}" is not a character`); continue }
  if (them.other?.character !== c.id) err(w, `"${o.character}" must name "${c.id}" as his other half too`)
  if (them.table !== c.table) err(w, `"${o.character}" must belong to the same table`)
  if (c.returns || them.returns) err(w, 'a two-man chair has its own return (the other half); not also `returns`')
  if (o.stack !== 'average' && !(typeof o.stack === 'number' && o.stack > 0)) err(w, 'stack must be "average" or a positive number')
  if (!o.lines?.some((l) => l.speaker === o.character)) err(w, `the returning half, ${o.character}, has nothing to say`)
  for (const l of o.lines ?? []) checkLine(l, w, new Set(['death', 'narration', o.character, ...(c.table ? tableSpeakers(TABLE_BY_ID[c.table]!) : [])]))
  if (TABLES.some((t) => t.seats.includes(c.id) && t.seats.includes(o.character))) err(w, 'both halves hold chairs at one table: seat one, the sitting deals the other')
}

// ---------------------------------------------------------------- the uninvited guest

{
  const w = 'uninvited'
  const u = UNINVITED
  const guest = CHARACTERS[u?.guest]
  if (!guest) err(w, `guest "${u?.guest}" is not a character`)
  else if (guest.role !== 'guest') err(w, `"${u.guest}" must have role "guest", or the ROSTER and the map give him away`)
  const ranks = u?.trigger?.hole_ranks ?? []
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A']
  if (ranks.length !== 2 || !ranks.every((r) => RANKS.includes(r))) err(w, 'trigger.hole_ranks must be two card ranks')
  const scene = new Set(['death', 'narration', u?.guest])
  const only = (...xs: string[]) => new Set(xs)
  const all = (xs: Line[] | undefined, sub: string, speakers: Set<string>, need = true, allow: RegExp[] = []) => {
    if (need && !xs?.length) err(w, `${sub} is empty`)
    ;(xs ?? []).forEach((l) => checkLine(l, `${w} ${sub}`, speakers, allow))
  }
  all(u?.reveal, 'reveal', only('narration', 'death'))
  // 'banished' is whoever is being shown out: any seated opponent.
  all(u?.offence, 'offence', only('banished'), true, [SIX_SEVEN])
  for (const l of u?.offence ?? []) {
    if (!SIX_SEVEN.test(l.text)) err(w, `offence ${l.id} must still say "six seven"`)
  }
  all(u?.offence_mimed, 'offence_mimed', only('banished'))
  for (const l of u?.offence_mimed ?? []) {
    if (l.type !== 'stage_direction') err(w, `offence_mimed ${l.id} must be a stage direction: it is for those who never speak`)
    if (!/\bsix\b/i.test(l.text) || !/\bseven\b/i.test(l.text)) err(w, `offence_mimed ${l.id} must still come to six, then seven`)
  }
  all(u?.banishment, 'banishment', only('death'))
  all(u?.entrance, 'entrance', scene)
  // The empty chair: he is simply in it, and Death asks the player.
  all(u?.summon, 'summon', scene)
  if (u?.summon?.length && !u.summon.some((l) => l.speaker === u.guest)) err(w, 'the guest never speaks when he appears')
  if (u?.summon?.length && u.summon[u.summon.length - 1].speaker !== 'death') err(w, 'summon must end with Death asking the player whether he stays')
  for (const sub of ['stays', 'refused'] as const) {
    if (!u?.[sub]?.length) err(w, `${sub} is empty`)
    ;(u?.[sub] ?? []).forEach((x, i) => {
      all(x, `${sub}[${i}]`, scene)
      if (x[0]?.speaker !== u.guest) err(w, `${sub}[${i}] must open with the guest`)
    })
  }
  if (u?.entrance?.length && !u.entrance.some((l) => l.speaker === u.guest)) err(w, 'the guest never speaks in his own entrance')
  ;(u?.sitting ?? []).forEach((x, i) => all(x, `sitting[${i}]`, scene))
  all(u?.busted, 'busted', only(u?.guest))
  all(u?.farewell_won, 'farewell_won', scene)
  all(u?.farewell_lost, 'farewell_lost', only(u?.guest))
  for (const l of [...(u?.entrance ?? []), ...(u?.summon ?? []), ...(u?.stays ?? []).flat(), ...(u?.refused ?? []).flat(), ...(u?.sitting ?? []).flat(), ...(u?.busted ?? []), ...(u?.farewell_won ?? []), ...(u?.farewell_lost ?? [])]) {
    if (l.trigger) err(w, `line ${l.id}: scene lines take no trigger`)
    if (PLACEHOLDER.test(l.text)) err(w, `line ${l.id}: the guest's scenes do not use the table's names`)
    PLACEHOLDER.lastIndex = 0
  }
}

// ---------------------------------------------------------------- marks, story

const markIds = new Set<string>()
for (const m of MARKS) {
  const w = `mark ${m.id}`
  if (markIds.has(m.id)) err(w, 'duplicate id')
  markIds.add(m.id)
  if (!m.title || !m.text || !m.hint) err(w, 'needs title, text and hint')
  if (!CONDITION_TYPES.has(m.when?.type)) err(w, `unknown condition "${m.when?.type}"`)
  if (m.when?.table && !TABLES.some((t) => t.id === m.when.table)) err(w, `unknown table "${m.when.table}"`)
  if (m.when?.character && !CHARACTERS[m.when.character]) err(w, `unknown character "${m.when.character}"`)
  for (const c of m.when?.characters ?? []) if (!CHARACTERS[c]) err(w, `unknown character "${c}"`)
  if (m.when) for (const e of conditionErrors(m.when)) err(w, e)
  if (m.when?.type === 'met' && !m.when.character) err(w, '"met" needs a character')
  // Earned by meeting a guest, it would be a blank line hinting at him.
  if (m.when?.type === 'met' && CHARACTERS[m.when.character]?.role === 'guest' && !m.secret) {
    err(w, 'a mark for meeting a guest must be secret, or the ledger counts him before he exists')
  }
}

if (!STORY?.invitation?.heading || !STORY.invitation.body?.length) err('story', 'invitation is not written')
if (!STORY?.invitation_again?.heading || !STORY.invitation_again.body?.length || !STORY.invitation_again.accept) err('story', 'the second invitation (invitation_again) is not written')
if (!STORY?.ending?.paragraphs?.length) err('story', 'ending is not written')
if (!STORY?.epigraph) err('story', 'no epigraph')
for (const p of [...(STORY?.invitation?.body ?? []), ...(STORY?.invitation_again?.body ?? []), ...(STORY?.ending?.paragraphs ?? [])]) {
  for (const re of TRIPWIRES) if (re.test(p)) err('story', `tripwire ${re}`)
}

// ---------------------------------------------------------------- puppets
// A puppet acts a tell or an idle out by its words (web/art/<id>/anim.json,
// "cues"). Reword a tell and the figure would silently stop acting it out.

const art = fileURLToPath(new URL('../web/art/', import.meta.url))
/**
 * What a figure acts for a line or a callout ("acts"): every key a line id or
 * one of the character's own callouts (`check.0`), every clip one it has (or
 * a STILL), and never the drawing of one of its tells: a public line playing
 * a tell's clip would teach the player to discount the real one (rule 2).
 */
function checkActs(anim: any, w: string, c: (typeof CHARACTERS)[string] | undefined) {
  const tellClips = new Set((c?.tells ?? []).map((t) => anim.cues?.[t.text]).filter(Boolean))
  for (const [key, val] of Object.entries(anim.acts ?? {}) as [string, string | string[]][]) {
    const m = key.match(/^(.+)\.(\d+)$/)
    const pool = m ? (c?.callouts as Record<string, string[] | undefined> | undefined)?.[m[1]] : undefined
    if (m ? !pool?.[Number(m[2])] : !ids.has(key)) err(w, `acts "${key}": no such ${m ? 'callout' : 'line'}`)
    for (const clip of Array.isArray(val) ? val : [val]) {
      const name = clip.replace(/~$/, '')          // "~": played briskly (web/puppet/stage.ts BRISKLY)
      if (clip !== '@still' && !anim.clips?.[name]) err(w, `acts "${key}" plays "${clip}", which is not a clip`)
      if (tellClips.has(name)) err(w, `acts "${key}" plays "${clip}", the drawing of a tell (rule 2)`)
    }
  }
}
for (const id of existsSync(art) ? readdirSync(art) : []) {
  const file = `${art}${id}/anim.json`
  if (!existsSync(file)) continue
  const anim = JSON.parse(readFileSync(file, 'utf8'))
  const w = `web/art/${id}/anim.json`
  // a changed figure of a character (the Green Knight after his return) says whose it is
  const c = CHARACTERS[anim.of ?? id]
  if (anim.avatar) {                 // the player's own figure (the Stranger): no character, no tells (rule 3), loops only
    if (Object.keys(anim.cues ?? {}).length) err(w, 'an avatar acts out no tells')
    for (const clip of anim.fidgets ?? []) if (!anim.clips?.[clip]) err(w, `fidget "${clip}" is not a clip`)
    continue
  }
  if (!c && (anim.cues || anim.fidgets)) { err(w, 'cues for someone who is not a character'); continue }
  if (!c) { checkActs(anim, w, undefined); continue }
  const words = new Set([...c.tells.map((t) => t.text), ...c.idles])
  for (const [text, clip] of Object.entries(anim.cues ?? {}) as [string, string][]) {
    if (!words.has(text)) err(w, `cue "${text}" is none of ${anim.of ?? id}'s tells or idles`)
    if (!anim.clips?.[clip]) err(w, `cue "${text}" plays "${clip}", which is not a clip`)
  }
  for (const clip of anim.fidgets ?? []) if (!anim.clips?.[clip]) err(w, `fidget "${clip}" is not a clip`)
  checkActs(anim, w, c)
}

// ---------------------------------------------------------------- second looks
//
// A second look (LookData) sits at an open table as a player of his own: his
// id is a puppet made for him (its anim.json says whose look it is), his
// nameplate tells him apart, a mark unlocks him, and no table seats him.

for (const c of PEOPLE) {
  for (const l of c.looks ?? []) {
    const w = `character ${c.id} look ${l.id}`
    if (CHARACTERS[l.id]?.lookOf?.id !== c.id) { err(w, 'the id is someone else\'s'); continue }
    if (!MARKS.some((m) => m.id === l.mark)) err(w, `unlocked by "${l.mark}", which is not a mark`)
    const file = `${art}${l.id}/anim.json`
    if (!existsSync(file) || JSON.parse(readFileSync(file, 'utf8')).of !== c.id) err(w, `needs a puppet, web/art/${l.id}/, whose anim.json says "of": "${c.id}"`)
    if (Object.values(CHARACTERS).some((x) => x.id !== l.id && x.short === l.short)) err(w, `nameplate "${l.short}" is someone else's`)
    for (const t of TABLES) if (fullCast(t).includes(l.id)) err(w, `seated at ${t.id}: a second look sits only at open tables`)
  }
}

// ---------------------------------------------------------------- legends online
//
// Every legend can be bought online once the player has knocked them out in
// the campaign (the owner, 9 December 2026; server/src/catalog.ts, LEGENDS):
// one item each, under its character's name, 100 to 500 chips, drawn as a
// puppet that exists.

{
  const forSale = new Map(LEGENDS.map((i) => [i.legend!, i]))
  if (forSale.size !== LEGENDS.length) err('online catalogue', 'a legend is listed twice')
  for (const c of PEOPLE) {
    const w = `character ${c.id}`
    const i = forSale.get(c.id)
    if (!i) { err(w, 'is not in the online catalogue (LEGEND_LIST in server/src/catalog.ts)'); continue }
    if (i.id !== `legend_${c.id}`) err(w, `its online item is "${i.id}", not "legend_${c.id}"`)
    if (i.name !== c.name) err(w, `is sold online as "${i.name}", not "${c.name}"`)
    if (!(i.price !== null && i.price >= 100 && i.price <= 500)) err(w, `costs ${i.price} chips online: a legend costs 100 to 500 (the owner)`)
    if (!existsSync(`${art}${i.puppet}/anim.json`)) err(w, `is drawn online as web/art/${i.puppet}/, which does not exist`)
  }
  for (const id of forSale.keys()) if (!PEOPLE.some((c) => c.id === id)) err(`online catalogue legend_${id}`, 'no such character')
}

// ---------------------------------------------------------------- report

const cast = PEOPLE
console.log(`${cast.length} characters, ${TABLES.length} tables, ${ids.size} lines of dialogue, ${calloutCount} callouts, ${MARKS.length} marks.`)
for (const x of warnings) console.log(`  warn  ${x}`)
for (const x of errors) console.log(`  ERROR ${x}`)
if (errors.length) {
  console.log(`\nFAIL: ${errors.length} error(s).`)
  process.exit(1)
}
console.log(`\nPASS${warnings.length ? ` with ${warnings.length} warning(s)` : ''}.`)

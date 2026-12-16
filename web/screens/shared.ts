import { CHARACTERS, MARKS, TABLE_BY_ID, sittingSeats, type CharacterData } from '../../src/content.js'
import { applyOutcome, openTableCast, isOpenCast } from '../../src/tour.js'
import { tableRecord, ENGINE_VERSION } from '../../src/save.js'
import * as store from '../store.js'
import * as cloudsave from '../online/cloudsave.js'
import { PUPPETS, LOOKS } from '../puppet/cast.js'
import { UNLOCK_ALL, storeFigures } from '../unlock.js'
import { accentFor } from '../puppet/accent.js'
import { tint } from '../puppet/rig.js'
import { h, go, ask } from '../dom.js'

export function markTitle(id: string): string {
  return MARKS.find((m) => m.id === id)?.title ?? id
}

/** Screen chrome: a back link and a title, the same on every menu screen. */
export function header(title: string, back: string | null = '/', extra: Node | null = null): HTMLElement {
  return h('header', { class: 'screen-bar' },
    back ? h('button', { type: 'button', class: 'ghost small back', onclick: () => go(back) }, '‹ Back') : h('span'),
    h('h1', null, title),
    extra ?? h('span'))
}

/**
 * Stand-in portrait until the Rive puppets exist: the character's initials
 * in a medallion tinted by their table. Deliberately plain -- it is a
 * placeholder, and a placeholder that looks finished gets shipped.
 */
export function medallion(c: CharacterData | undefined, state: 'unmet' | 'met' | 'beaten' | 'hidden' = 'met'): HTMLElement {
  if (!c || state === 'hidden') return h('div', { class: 'medallion hidden', 'aria-hidden': 'true' }, '?')
  const initials = c.short
    .replace(/^(The|Captain|Sir|King|Count|Inspector|Pope) /, '')
    .split(/[\s-]+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  return h('div', { class: `medallion t-${c.table} ${state}`, 'aria-hidden': 'true' }, initials)
}

/**
 * A character's own drawn head (art-tools/build/portraits.py), in the look the
 * player has earned for them (Holmes's deerstalker) unless `worn` is false (an
 * open table, where the player picks the look), or null with no art.
 */
export function portraitUrl(id: string, worn = true): string | null {
  const look = worn ? LOOKS[id] : undefined
  const art = PUPPETS[look && store.get().marks[look.mark] && PUPPETS[look.puppet] ? look.puppet : id]
  return art ? `${art.base}portrait.webp` : null
}

/**
 * The figures the player may be drawn as: the Stranger, and everyone they have
 * beaten who has a puppet (Death as a player, once beaten). Character ids,
 * 'stranger' first.
 */
export function avatarChoices(save = store.get()): string[] {
  const beaten = Object.keys(CHARACTERS).filter((id) => save.characters[id]?.beaten && PUPPETS[avatarPuppetOf(id)])
  // (the unlocked test build also offers the online store's figures)
  // the Revenant: the Stranger who came back, for beginning again once the finale is won (tour.ts beginAgain)
  const revenant = save.prestige > 0 || UNLOCK_ALL ? [REVENANT] : []
  return ['stranger', ...revenant, ...beaten, ...(UNLOCK_ALL ? storeFigures().map((f) => f.id) : [])]
}

/** The figure beginning again earns: the Stranger's own rig, recoloured (art-tools/avatar_parts/revenant.py). */
export const REVENANT = 'revenant'

/** Whether a figure wears the player's colour (the Stranger's teal, and the Revenant's). */
export const wearsColour = (puppet: string): boolean => puppet === 'stranger' || puppet === REVENANT

/** The puppet a choice is drawn as (Death sits as a player, not as the dealer). */
export const avatarPuppetOf = (id: string): string => (id === 'death' ? 'death_player' : id)

/** The puppet the player is drawn as: their choice while it still stands, else the Stranger. */
export function avatarPuppet(save = store.get()): string {
  const id = save.settings.avatar ?? 'stranger'
  return avatarChoices(save).includes(id) ? avatarPuppetOf(id) : 'stranger'
}

/**
 * The player's own face, round: the head of the figure they sit as (a puppet
 * id, avatarPuppet's by default), the Stranger's hat band in their colour. It
 * shows them how they look wherever their name does (the table, and later
 * online). The tint is drawn onto a canvas and never read back, so it works
 * from file:// (web/puppet/accent.ts); until it is drawn, or where it cannot
 * be, the head shows in the drawn teal.
 */
export function avatarFace(puppet = avatarPuppet(), accent = store.get().settings.accent): HTMLElement {
  const art = PUPPETS[puppet]
  const el = h('span', { class: 'portrait you-face', 'aria-hidden': 'true' })
  if (!art) return el
  const url = `${art.base}portrait.webp`
  el.style.backgroundImage = `url(${url})`
  const a = accentFor(accent, art.anim.accent?.masks.includes('master.png') ? ['portrait'] : undefined)
  if (!a) return el
  const img = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = fail
    im.src = src
  })
  Promise.all([img(url), img(`${art.base}accent/portrait.png`)])
    .then(([head, mask]) => {
      el.style.backgroundImage = ''
      el.append(tint(head, mask, a))
    })
    .catch(() => {})
  return el
}

/** Their drawn head in a round frame, or their medallion where there is no art (or nothing may be shown yet). */
export function face(c: CharacterData | undefined, state: 'unmet' | 'met' | 'beaten' | 'hidden' = 'met', worn = true): HTMLElement {
  const url = c && state !== 'hidden' ? portraitUrl(c.id, worn) : null
  if (!c || !url) return medallion(c, state)
  return h('div', { class: `portrait t-${c.table} ${state}`, style: `background-image:url(${url})`, 'aria-hidden': 'true' })
}

function randomSeed(): number {
  // Seeds only need to differ between sittings. The seeded RNG takes it from
  // here, so every card of the sitting is reproducible from this one number.
  const buf = new Uint32Array(1)
  try {
    crypto.getRandomValues(buf)
    return buf[0]
  } catch {
    return (Math.random() * 2 ** 32) >>> 0
  }
}

/**
 * Give up the table in progress. Recorded as a loss at that table -- not a
 * punishment, just the truth of the ledger -- and the seat is cleared.
 */
export function forfeitActive(): void {
  const a = store.get().active
  if (!a) return
  store.update((s) => {
    applyOutcome(s, {
      table: a.table,
      mode: a.mode,
      won: false,
      place: a.seats.length + 1,
      hands: 0,
      sat: [],
      missed: [],
      respectTier: a.respectTier,
      respectPoints: a.respectPoints,
    })
    s.active = null
  })
  cloudsave.push()
}

/**
 * Take a seat. Returns false if the player declined to give up another table
 * already in progress, or picked a cast that cannot sit down. An open table
 * seats who the player put in the room's chairs (`picked`, null for an empty
 * one), or whoever they set there last time, or a table dealt at random.
 */
export function startTable(tableId: string, mode: 'tour' | 'open', picked?: (string | null)[]): boolean {
  const s = store.get()
  const table = TABLE_BY_ID[tableId]
  if (!table || !s.player) return false
  if (picked && (mode !== 'open' || !isOpenCast(s, picked.filter((id) => !!id) as string[]))) return false
  if (s.active) {
    if (s.active.table === tableId && s.active.mode === mode && !picked) {
      go('/table')
      return true
    }
    const name = TABLE_BY_ID[s.active.table]?.name ?? 'another table'
    void ask(`You still have a seat at ${name}. Give it up? The ledger will record it as a loss.`, 'Give it up').then((yes) => {
      if (!yes) return
      forfeitActive()
      startTable(tableId, mode, picked)
    })
    return false
  }
  const seed = randomSeed()
  const rec = tableRecord(s, tableId)
  let seats: string[]
  let chairs: (string | null)[] | undefined
  if (mode === 'open') {
    chairs = picked ?? rec.openChairs
    if (!chairs || !isOpenCast(s, chairs.filter((id) => !!id) as string[])) {
      let x = seed
      const rng = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32)
      chairs = openTableCast(table, s, rng)
    }
    seats = chairs.filter((id) => !!id) as string[]
  } else {
    // One chair, two men (Jekyll or Hyde): the coin is tossed once, here, and the save keeps it.
    seats = sittingSeats([...table.seats], seed)
  }
  store.update((st) => {
    if (chairs) tableRecord(st, tableId).openChairs = chairs
    st.active = {
      table: tableId,
      mode,
      seats,
      chairs: chairs?.flatMap((id, i) => (id ? [i] : [])),
      seed,
      decisions: [],
      startedAt: new Date().toISOString(),
      respectTier: Math.max(rec.respectTier, table.respectStart),
      respectPoints: rec.respectPoints,
      engine: ENGINE_VERSION,
    }
  })
  go('/table')
  return true
}

/** "he" / "she" / "it", capitalised when needed, for generated sentences. */
export function pronoun(c: CharacterData, cap = false): string {
  const p = c.pronoun === 'they' ? 'they' : c.pronoun
  return cap ? p[0].toUpperCase() + p.slice(1) : p
}

export function isArrivalHidden(id: string): boolean {
  const c = CHARACTERS[id]
  return !!c?.arrives && !store.get().characters[id]?.met
}

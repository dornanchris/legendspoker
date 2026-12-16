/**
 * Persistence: the Save (src/save.ts), kept where each build keeps it best.
 *
 *   - The iPhone and Android apps: native Preferences (UserDefaults /
 *     SharedPreferences). The OS may clear a web view's storage to free
 *     space, and that storage belongs to the page's origin; Preferences is
 *     the app's own, and iCloud and Android backups keep it.
 *   - The desktop app (desktop/): a plain JSON file, written through the
 *     preload bridge, in a folder named after the app's id, so renaming the
 *     app never starts a fresh save; Steam Cloud can sync it (LAUNCH.md).
 *   - A browser: localStorage, as before.
 *
 * The apps kept the save in localStorage until December 2026. The first
 * launch that finds no save in the new place brings the web view's copy
 * across, once, and leaves that copy untouched: a fallback for a version.
 * (So erase() writes a fresh save rather than deleting one: an empty place
 * would bring the old copy back.)
 *
 * Storage can be missing or throw (private windows, blocked site data, some
 * WebViews on first launch), so every read and write is guarded and the game
 * carries on in memory if it has to. Settings say so when that happens.
 *
 * load() is asynchronous (Preferences and the desktop bridge are), so boot
 * waits for it before the first screen. Writes are not awaited: each goes
 * out at once, in order (one plugin queue on iOS and Android; a synchronous
 * call on the desktop, so the last one is on disk before the window closes).
 */
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { freshSave, migrate, characterRecord, type Save } from '../src/save.js'
import type { HandSummary } from '../src/director.js'
import { CHARACTERS, ledgerId } from '../src/content.js'
import * as sound from './sound.js'
import { UNLOCK_ALL, unlockEverything } from './unlock.js'

// The unlocked test build keeps its own save, so a real campaign on the same device is never touched.
const KEY = UNLOCK_ALL ? 'legends-poker/save-unlocked' : 'legends-poker/save'

/** Somewhere a save is kept. get() may throw or reject; set() throws or rejects if refused. */
type Place = {
  get(): string | null | Promise<string | null>
  set(raw: string): void | Promise<unknown>
  /** The save moved here from the web view: bring that copy across the first time. */
  moved: boolean
}

const web: Place = {
  get: () => localStorage.getItem(KEY),
  set: (raw) => localStorage.setItem(KEY, raw),
  moved: false,
}

const phone: Place = {
  get: async () => (await Preferences.get({ key: KEY })).value,
  set: (raw) => Preferences.set({ key: KEY, value: raw }),
  moved: true,
}

/** desktop/preload.cjs: the save file, by name (save.json or save-unlocked.json). */
type DesktopSave = { read(name: string): Promise<string | null>; write(name: string, raw: string): boolean }

function desktop(bridge: DesktopSave): Place {
  const name = UNLOCK_ALL ? 'save-unlocked' : 'save'
  return {
    get: () => bridge.read(name),
    set: (raw) => {
      if (!bridge.write(name, raw)) throw new Error('The save file was not written.')
    },
    moved: true,
  }
}

function where(): Place {
  const bridge = (window as any).legendsDesktop?.save as DesktopSave | undefined
  if (bridge) return desktop(bridge)
  // A native build without the plugin synced in keeps the web view's copy, rather than starting empty.
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Preferences')) return phone
  return web
}

let place: Place = where()
let save: Save = freshSave()
let durable = true
/** Changes made in memory that have not reached storage yet. */
let dirty = false

/** Read the save before anything is drawn (app.ts). */
export async function load(): Promise<Save> {
  try {
    const raw = await stored()
    save = migrate(raw ? JSON.parse(raw) : null)
  } catch {
    durable = false
    save = freshSave()
  }
  if (UNLOCK_ALL) unlockEverything(save)
  return save
}

/** The save as stored, the web view's copy brought across if this place has none yet. */
async function stored(): Promise<string | null> {
  if (!place.moved) return place.get()
  let raw: string | null
  try {
    raw = await place.get()
  } catch {
    // The native store did not answer: play on the web view's copy, this launch only.
    place = web
    return place.get()
  }
  if (raw !== null) return raw
  let old: string | null = null
  try {
    old = localStorage.getItem(KEY)
  } catch {
    /* no web view copy to bring */
  }
  if (old !== null) {
    JSON.parse(old) // a copy that does not read is not brought across
    write(old)
  }
  return old
}

export function get(): Save {
  return save
}

/** Whether saves survive a reload. False means storage is unavailable. */
export function isDurable(): boolean {
  return durable
}

/** Send one save on its way. True if nothing refused it yet (Preferences answers later). */
function write(raw: string): boolean {
  try {
    const done = place.set(raw)
    if (done) done.catch(() => { durable = false })
    durable = true
    return true
  } catch {
    durable = false
    return false
  }
}

export function persist(): void {
  if (write(JSON.stringify(save))) dirty = false
}

/**
 * Write only if something is waiting. Used on the way out of the page: an
 * unconditional write there would let a stale tab overwrite newer progress
 * saved by another.
 */
export function flush(): void {
  if (dirty) persist()
}

export function update(fn: (s: Save) => void): void {
  fn(save)
  persist()
}

/** Start over. A fresh save is written, not the old one deleted: see the top of this file.
 *  It keeps which account copy it last matched, so the fresh save replaces
 *  that copy too (online/cloudsave.ts) rather than being offered it back. */
export function erase(): void {
  const cloud = save.cloud
  save = freshSave()
  save.cloud = cloud
  dirty = false
  write(JSON.stringify(save))
}

/**
 * Play on from another copy of the save: the one kept for the online account
 * (online/cloudsave.ts). This device's settings stay as they are (a phone and
 * a desktop want their own sound and pace). The caller redraws the screen.
 */
export function adopt(next: unknown, cloud: { uid: string; at: number }): void {
  const settings = save.settings
  save = migrate(next)
  save.settings = settings
  save.cloud = cloud
  if (UNLOCK_ALL) unlockEverything(save)
  persist()
}

const MAX_HABITS = 16

/** Someone's record: a second look's is kept on the page of the one he is a look of (ledgerId). */
const record = (id: string) => characterRecord(save, ledgerId(id))

/** A character was seated at the player's table. */
export function meet(id: string): void {
  const c = record(id)
  if (!c.met) {
    c.met = new Date().toISOString()
    dirty = true
  }
}

/** The player watched someone do something. The ledger lists what was seen. */
export function sawHabit(id: string, text: string): boolean {
  if (!CHARACTERS[id]) return false
  const c = record(id)
  if (c.habits.includes(text) || c.habits.length >= MAX_HABITS) return false
  c.habits.push(text)
  dirty = true
  return true
}

/**
 * Fold one finished hand into the permanent record. Called only for hands
 * played LIVE -- a replayed hand was already recorded the first time.
 */
export function recordHand(s: HandSummary, table: string): void {
  dirty = true
  const r = save.record
  r.hands++
  const net = s.facts.net
  if (net > 0) r.potsWon++
  for (const p of s.facts.wonPots) r.biggestPot = Math.max(r.biggestPot, p.amount)
  r.knockouts += s.knockouts.length
  if (s.facts.allInWon) r.allInsWon++
  for (const w of s.showdownWins) {
    r.showdownsWon++
    if (!r.bestHand || w.rank > r.bestHand.rank) r.bestHand = { rank: w.rank, cards: w.cards, table }
  }
  for (const [id, o] of Object.entries(s.observations)) {
    const c = record(id)
    c.hands += o.hands
    c.vpip += o.vpip
    c.pfr += o.pfr
    c.bets += o.bets
    c.calls += o.calls
    c.faced += o.faced
    c.foldsToBet += o.foldsToBet
    c.showdowns += o.showdowns
  }
  for (const id of s.knockouts) record(id).youKnockedOut++
  for (const id of s.bustedBy) record(id).knockedYouOut++
}

export function earnMark(id: string, table: string | null): boolean {
  if (save.marks[id]) return false
  save.marks[id] = { at: new Date().toISOString(), table }
  dirty = true
  return true
}

/** Settings that restyle the whole document rather than one screen. */
export function applySettings(): void {
  const s = save.settings
  const html = document.documentElement
  html.classList.toggle('large-text', s.largeText)
  html.classList.toggle('reduce-motion', s.reduceMotion)
  sound.setVolume(s.sound ? s.volume : 0)
}

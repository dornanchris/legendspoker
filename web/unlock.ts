/**
 * A test build with everything open, for trying the whole cast on a device:
 *
 *   UNLOCK_ALL=1 npm run build:app
 *
 * web/build.mjs defines __UNLOCK_ALL__ (false in every other build, so none of
 * this runs and the game is exactly as shipped). In the test build every table
 * is cleared (the finale and the Phoenix's Pyre open too), everyone is met and
 * beaten (so anyone can be seated at an open table and chosen as the player's
 * figure), the second looks' marks are in the ledger, and the figure picker
 * also offers the online store's figures. It keeps its own save (store.ts), so
 * a real campaign on the same device is never touched.
 */
import { CHARACTERS, TABLES, ledgerId } from '../src/content.js'
import { characterRecord, tableRecord, type Save } from '../src/save.js'
import { CATALOG } from '../server/src/catalog'
import { PUPPETS, LOOKS } from './puppet/cast.js'

declare const __UNLOCK_ALL__: boolean

export const UNLOCK_ALL: boolean = typeof __UNLOCK_ALL__ !== 'undefined' && __UNLOCK_ALL__

/** Opens everything in this save. Idempotent: run on every load, so a character added later is open too. */
export function unlockEverything(save: Save): void {
  const at = new Date().toISOString()
  for (const t of TABLES) {
    if (t.kind === 'hidden') continue // the Pyre: open by its gauntlet, below
    const r = tableRecord(save, t.id)
    r.cleared = true
    r.firstClearedAt ??= at
    r.wins = Math.max(r.wins, 1)
    r.bestPlace = 1
    r.respectTier = Math.max(r.respectTier, 3)
  }
  for (const id of Object.keys(CHARACTERS)) {
    const c = CHARACTERS[id]
    if (c.lookOf) save.marks[c.lookOf.mark] ??= { at, table: null }
    const r = characterRecord(save, ledgerId(id))
    r.met ??= at
    r.beaten ??= at
  }
  for (const look of Object.values(LOOKS)) save.marks[look.mark] ??= { at, table: null }
  save.phoenix.open = true
  save.story.firstMapSeen = true
}

/** The store's figures that have a puppet, as figure-picker choices (their catalogue id is their puppet). */
export function storeFigures(): { id: string; name: string }[] {
  return CATALOG.filter((i) => i.id !== 'stranger' && i.puppet === i.id && PUPPETS[i.id]).map((i) => ({ id: i.id, name: i.name }))
}

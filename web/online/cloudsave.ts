/**
 * The campaign save follows the account (the owner, 9 December 2026: at
 * launch; FIX-LATER.md, "Keeping the campaign save safe"). The save stays on
 * the device (store.ts); a copy is kept for the online account on the server
 * (server/src/saves.ts):
 *   - at a table's end this device's save is sent (push);
 *   - at launch, and whenever this device signs in as another account (a
 *     switch in keep.ts), the account's copy is looked at (check): the same
 *     as this device's, nothing to do; this device ahead of it, sent; written
 *     by another device since this one last looked, offered back: "Keep this
 *     device's save or the account's?", or taken quietly where this device
 *     has played nothing yet.
 * It never makes an account: only a device that already has one (online
 * play, the play statistics, a link) keeps a copy. Each device keeps its own
 * settings. Off in the unlocked test build, whose save has everything beaten:
 * that must never reach a real account.
 */
import { onAuthStateChanged } from 'firebase/auth'
import { httpsCallable } from 'firebase/functions'
import type { Save } from '../../src/save'
import type { PutReply, ReadReply, SaveSummary } from '../../server/src/saves'
import { chooseSave } from '../screens/cloud-save'
import * as store from '../store'
import { UNLOCK_ALL } from '../unlock'
import { existingAccount, firebaseOf } from './net'

/** The save as kept and compared: without its marker and without the settings, which stay each device's. */
function body(s: Save): string {
  const { cloud: _cloud, settings: _settings, ...rest } = s
  return JSON.stringify(rest)
}

/** A short hash of a save (cyrb53), to compare with the account's copy without fetching it. */
export function hashOf(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

const whole = (n: number) => Math.min(1_000_000, Math.max(0, Math.floor(n) || 0))

/** What the choice shows of a save. */
export function summaryOf(s: Save): SaveSummary {
  return {
    name: (s.player?.name ?? '').slice(0, 40),
    tablesWon: whole(s.record.tablesWon),
    beaten: Object.values(s.characters).filter((c) => c.beaten).length,
    hands: whole(s.record.hands),
  }
}

/** Whether this device has played anything worth asking about. */
const played = (s: Save) => s.record.hands > 0 || !!s.active || Object.values(s.tables).some((t) => t.attempts > 0)

const call = <T>(name: string, data: unknown): Promise<T> =>
  httpsCallable(firebaseOf().fns, name)(data).then((r) => r.data as T)

/** The account this device last matched, and that copy's time; 0 for another account's or none. */
const baseFor = (s: Save, uid: string) => (s.cloud?.uid === uid ? s.cloud.at : 0)

let sending: Promise<void> = Promise.resolve()

/** Send this device's save to the account's copy, one send at a time (a table's end, Settings' erase). */
export function push(): void {
  if (UNLOCK_ALL) return
  sending = sending.then(send).catch((e) => console.warn('The campaign save was not kept for the account:', e))
}

async function send(): Promise<void> {
  const uid = await existingAccount()
  if (!uid) return
  const s = store.get()
  const text = body(s)
  const r = await call<PutReply>('putCampaignSave', { save: text, hash: hashOf(text), summary: summaryOf(s), base: baseFor(s, uid) })
  // 'conflict': another device wrote since; the next check offers the choice
  if (!('error' in r)) store.update((x) => { x.cloud = { uid, at: r.at } })
}

let checking = false

/**
 * Look at the account's copy and do what it asks. `safe`: whether the screen
 * may still change under the player (at launch only the title or the map).
 */
export async function check(safe: () => boolean = () => true): Promise<void> {
  if (UNLOCK_ALL || checking) return
  checking = true
  try {
    const uid = await existingAccount()
    if (!uid) return
    const kept = await call<ReadReply>('campaignSave', { peek: true })
    const s = store.get()
    const base = baseFor(s, uid)
    if ('none' in kept) { if (played(s)) push(); return }
    if (kept.hash === hashOf(body(s))) {
      if (kept.at !== base) store.update((x) => { x.cloud = { uid, at: kept.at } })
      return
    }
    // this device played on from its own last copy: it is the newer
    if (kept.at === base) { push(); return }
    // another device wrote since this one last looked
    if (!safe()) return
    if (played(s)) {
      const choice = await chooseSave(summaryOf(s), kept.summary, kept.at)
      if (choice === 'later' || !safe()) return
      if (choice === 'device') {
        store.update((x) => { x.cloud = { uid, at: kept.at } })
        push()
        return
      }
    }
    const full = await call<ReadReply>('campaignSave', {})
    if ('none' in full || !full.save || !safe()) return
    store.adopt(JSON.parse(full.save), { uid, at: full.at })
    // the screen drawn again, from the save it now has
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } catch (e) {
    console.warn('The account’s campaign save was not looked at:', e)
  } finally {
    checking = false
  }
}

/**
 * At boot (app.ts): check once this device's account is known, and again
 * whenever it signs in as another (keep.ts's switch). The first check waits
 * for `safe` (the title or the map); a switch is the player's own doing.
 */
export function watch(safe: () => boolean): void {
  if (UNLOCK_ALL) return
  let seen: string | null | undefined
  onAuthStateChanged(firebaseOf().auth, (u) => {
    const uid = u?.uid ?? null
    const first = seen === undefined
    if (uid === seen) return
    seen = uid
    if (uid) void check(first ? safe : undefined)
  })
}

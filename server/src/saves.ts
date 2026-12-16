/**
 * The campaign save, kept for the account (the owner, 9 December 2026: the
 * save follows the account, at launch; FIX-LATER.md, "Keeping the campaign
 * save safe"). One document per account, campaign_saves/{uid}: the game
 * writes it at a table's end and reads it back at launch, and offers a copy
 * another device wrote ("Keep this device's save or the account's?").
 *
 * The save is the player's own business: the server keeps it, checks its
 * size and shape, and never reads anything out of it. It refuses to write
 * over a copy another device wrote since this one last looked (`base`), so
 * neither device's progress is replaced without the player choosing. Online
 * the save only opens the purchase of a beaten legend (catalog.ts), never a
 * free grant. No client reads the document directly (firestore.rules:
 * nobody); account.ts deletes it with the account.
 */
import type { Firestore } from 'firebase-admin/firestore'

export const SAVES = 'campaign_saves'

/** The most a save may weigh, in characters: a long campaign is under 100,000. */
export const MAX_SAVE = 400_000

/** What the choice shows of each copy. Written by the game, shown back to it, trusted for nothing. */
export type SaveSummary = { name: string; tablesWon: number; beaten: number; hands: number }

export type SaveDoc = { save: string; hash: string; summary: SaveSummary; at: number }

/** A save to keep: the JSON as the game stores it, its hash (the game's own,
 *  to compare without downloading), what to show of it, and the copy it
 *  replaces (`base`: the `at` this device last saw; 0 for none). */
export type SavePut = { save: string; hash: string; summary: SaveSummary; base: number }

export type PutReply = { at: number } | { error: 'conflict'; at: number; hash: string; summary: SaveSummary } | { error: string }
export type ReadReply = { none: true } | { at: number; hash: string; summary: SaveSummary; save?: string }

const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1_000_000 ? v : null)

/** A request to keep a save, checked, or the reason it is refused. PURE. */
export function checkPut(data: unknown): SavePut | { error: string } {
  const d = (data ?? {}) as Record<string, unknown>
  if (typeof d.save !== 'string' || !d.save) return { error: 'no-save' }
  if (d.save.length > MAX_SAVE) return { error: 'too-big' }
  let parsed: unknown
  try { parsed = JSON.parse(d.save) } catch { return { error: 'not-a-save' } }
  const p = parsed as Record<string, unknown> | null
  if (!p || typeof p !== 'object' || Array.isArray(p) || typeof p.version !== 'number' || typeof p.tables !== 'object' || typeof p.characters !== 'object') {
    return { error: 'not-a-save' }
  }
  if (typeof d.hash !== 'string' || !/^[0-9a-z]{1,32}$/.test(d.hash)) return { error: 'hash' }
  const s = (d.summary ?? {}) as Record<string, unknown>
  const tablesWon = count(s.tablesWon), beaten = count(s.beaten), hands = count(s.hands)
  if (typeof s.name !== 'string' || s.name.length > 40 || tablesWon === null || beaten === null || hands === null) return { error: 'summary' }
  if (typeof d.base !== 'number' || !Number.isSafeInteger(d.base) || d.base < 0) return { error: 'base' }
  return { save: d.save, hash: d.hash, summary: { name: s.name, tablesWon, beaten, hands }, base: d.base }
}

/** What this account keeps: just its `at`, hash and summary when `peek`ing. */
export async function readSave(db: Firestore, uid: string, peek: boolean): Promise<ReadReply> {
  const doc = await db.collection(SAVES).doc(uid).get()
  if (!doc.exists) return { none: true }
  const d = doc.data() as SaveDoc
  return peek ? { at: d.at, hash: d.hash, summary: d.summary } : { at: d.at, hash: d.hash, summary: d.summary, save: d.save }
}

/**
 * Keep this save for the account, unless another device wrote since `base`:
 * then nothing is written and the game is told what is there. With nothing
 * kept yet, any base writes (there is nothing to replace). `at` only ever
 * grows, so two writes in the same millisecond still tell apart.
 */
export async function writeSave(db: Firestore, uid: string, put: SavePut, now = Date.now()): Promise<PutReply> {
  const ref = db.collection(SAVES).doc(uid)
  return db.runTransaction(async (tx) => {
    const doc = await tx.get(ref)
    const had = doc.exists ? (doc.data() as SaveDoc) : null
    if (had && had.at !== put.base) return { error: 'conflict' as const, at: had.at, hash: had.hash, summary: had.summary }
    const at = Math.max(now, (had?.at ?? 0) + 1)
    tx.set(ref, { save: put.save, hash: put.hash, summary: put.summary, at } satisfies SaveDoc)
    return { at }
  })
}

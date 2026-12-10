/**
 * Deleting an online account, from inside the game (Apple and Google both
 * require it). One call:
 * 1. The ledger closes it (`close` in ledger.ts): refused while seated at
 *    a table; otherwise its chips are burned and what it owned is gone,
 *    leaving a tombstone (no chips, no figures, `closedAt`) so the book
 *    still reconciles.
 * 2. What is about the player goes: their counters, their days active,
 *    their Steam link and its grant records, and the campaign save kept
 *    for the account (saves.ts).
 * 3. The sign-in itself is deleted (in index.ts, through Firebase Auth).
 *
 * Kept, as records the game needs and that point to no one once the
 * sign-in is gone: the ledger entries (the chip book must add up), hand
 * summaries, fraud flags and alerts. The privacy policy says so.
 */
import type { Firestore } from 'firebase-admin/firestore'
import { ACTIVE } from './telemetry'
import { STATS } from './tables'
import { GRANTS, STEAM_CLAIMS } from './store'
import { SAVES } from './saves'
import { perform } from './wallet'

export const DELETIONS = 'deletions'

export async function deleteAccount(db: Firestore, uid: string, now = Date.now()): Promise<{ error?: string }> {
  const r = await perform(db, uid, { kind: 'close' }, now)
  if (r.error && r.error !== 'closed') return { error: r.error }
  const refs = [
    db.collection(STATS).doc(uid),
    db.collection(SAVES).doc(uid),
    ...(await db.collection(ACTIVE).where('uid', '==', uid).get()).docs.map((d) => d.ref),
    ...(await db.collection(STEAM_CLAIMS).where('uid', '==', uid).get()).docs.map((d) => d.ref),
    ...(await db.collection(GRANTS).where('uid', '==', uid).get()).docs.map((d) => d.ref),
  ]
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch()
    for (const ref of refs.slice(i, i + 400)) batch.delete(ref)
    await batch.commit()
  }
  await db.collection(DELETIONS).doc(uid).set({ uid, at: now, burned: r.entries.find((e) => e.kind === 'closure')?.amount ?? 0 })
  return {}
}

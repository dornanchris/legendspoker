/**
 * The ledger's rules (ledger.ts) run inside one Firestore transaction per
 * request. Everything that can race (two devices topping up at once, a
 * buy-in beside a cash-out, a retried request) meets here:
 * - The account document and the request's ledger entry are read first.
 *   If the entry exists, the request already happened: return the account
 *   as it stands and write nothing (idempotency).
 * - Otherwise the new account and its entries are written together, the
 *   entries with create(), which refuses an id that already exists. A
 *   transaction that lost a race is retried by Firestore against fresh
 *   reads, so the loser sees the winner's write.
 * Only the server's Admin SDK reaches this collection; firestore.rules
 * refuses every client write to it.
 */
import type { Firestore } from 'firebase-admin/firestore'
import { type Account, type Entry, type Request, keyOf, step } from './ledger'

export const ACCOUNTS = 'accounts'
export const LEDGER = 'chip_transactions'

export type Done = { account: Account; entries: Entry[]; error?: string; replayed?: boolean }

export async function perform(db: Firestore, uid: string, r: Request, now = Date.now()): Promise<Done> {
  const accountRef = db.collection(ACCOUNTS).doc(uid)
  const key = keyOf(uid, r)
  return db.runTransaction(async (tx) => {
    const refs = key ? [accountRef, db.collection(LEDGER).doc(key)] : [accountRef]
    const [prior, done] = await tx.getAll(...refs)
    if (done?.exists && prior.exists) return { account: prior.data() as Account, entries: [], replayed: true }
    const out = step(prior.exists ? (prior.data() as Account) : null, uid, r, now)
    if (out.entries.length || !prior.exists) {
      tx.set(accountRef, out.account)
      for (const e of out.entries) tx.create(db.collection(LEDGER).doc(e.id), e)
    }
    return out
  })
}

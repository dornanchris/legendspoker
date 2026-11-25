/**
 * The Cloud Functions. Phase B exposes ONE call to clients: `wallet`, which
 * opens the account on first use, applies the twice-daily top-up when due
 * and returns the balances. Buy-ins, cash-outs and settlement are server
 * operations (wallet.ts) that Phase C's table service calls: a client never
 * moves chips by asking to.
 */
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { setGlobalOptions } from 'firebase-functions/v2'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { escrowTotal, nextReset } from './ledger'
import { perform } from './wallet'

// A hard ceiling on instances: a bug or an attack cannot run up the bill
// past it. Raise it when the player count asks.
setGlobalOptions({ region: 'us-central1', maxInstances: 10 })

initializeApp()
const db = getFirestore()

export const wallet = onCall(async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.')
  const now = Date.now()
  const r = await perform(db, req.auth.uid, { kind: 'wallet' }, now)
  const granted = r.entries.filter((e) => e.kind === 'opening' || e.kind === 'topup')
  return {
    wallet: r.account.wallet,
    atTables: escrowTotal(r.account),
    debt: r.account.debt,
    toppedUp: granted.reduce((n, e) => n + e.amount, 0),
    nextTopUp: nextReset(now),
  }
})

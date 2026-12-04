/**
 * The beta testers' figure (ONLINE-PLAN.md, "A beta tester figure"): the
 * Diver (`beta_tester` in catalog.ts). Every account dealt into an online hand
 * that settles while online play is tested (testing.ts), or before the cutoff
 * in BETA_UNTIL, is granted it, and keeps it after launch. Never sold.
 *
 * Granted here, on the server, inside the transaction that settles the hand
 * (tables.ts), and nowhere else: test builds live on after launch (a
 * TestFlight build for 90 days, an emailed exe for ever), so nothing a build
 * says can unlock it. The owned record names the hand that granted it.
 *
 * BETA_UNTIL (optional, in the functions' .env): an ISO date or a time in ms.
 * Before it, hands grant the Diver even with testing off, so a beta can run
 * on the launch rules. Read at each call, so a check can set it.
 */
import { BETA_FIGURE, CATALOG_VERSION } from './catalog'
import type { Account } from './ledger'

/** The cutoff, in ms; 0 when none is set or it does not parse. */
export function betaUntil(raw = process.env.BETA_UNTIL): number {
  if (!raw) return 0
  const n = /^\d+$/.test(raw) ? Number(raw) : Date.parse(raw)
  return Number.isFinite(n) ? n : 0
}

/** Whether a hand settled now grants the Diver. */
export const betaOpen = (now: number, testing: boolean, until = betaUntil()) => testing || now < until

/** The account with the Diver added, or null if it has it already or is
 *  closed. Not a write of its own: it rides on the settle's. */
export function grantBeta(a: Account, ref: string, now: number): Account | null {
  if (a.closedAt || a.owned?.[BETA_FIGURE]) return null
  return { ...a, owned: { ...a.owned, [BETA_FIGURE]: { source: 'beta', at: now, catalog: CATALOG_VERSION, ref } } }
}

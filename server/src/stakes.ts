/**
 * Online stakes and chip packs: pure data, shared by the server and the
 * client (as catalog.ts is).
 *
 * STAKES are the tables a player can sit at (the owner, 3 December 2026:
 * "tables with different values of buy ins"). Each has one buy-in, 100 big
 * blinds, and FIXED blinds: an online table's blinds never climb, unlike the
 * campaign's tournament levels. A table keeps the stake it was opened at for
 * its whole life (tables.ts copies the blinds onto the table and every hand
 * record). Quick play keeps one pool per stake; a private table is opened at
 * a stake and friends who join pay its buy-in. Ids are stable: tables and the
 * client carry them. The smallest buy-in is the top-up's 2,000, so a
 * topped-up player can always sit somewhere, and a wallet short of it sits
 * there with everything it holds (`seatWith`), never left waiting for the
 * next top-up with chips it cannot use.
 *
 * PACKS are chips for money (Release 2, ONLINE-PLAN.md). Sizes and prices are
 * PROPOSED (open decision 7). The purchase is DISCONNECTED: no Apple, Google
 * or Steam store is wired up. While online play is tested (testing.ts) a
 * pack's chips are granted free, so the whole flow can be tried; otherwise
 * the server refuses (`buyChips` in index.ts). Release 2 swaps the testing
 * switch for a verified receipt and keys the ledger entry by it.
 */

export type Stake = { id: string; buyIn: number; smallBlind: number; bigBlind: number }

export const STAKES: readonly Stake[] = [
  { id: 's2k', buyIn: 2_000, smallBlind: 10, bigBlind: 20 },
  { id: 's10k', buyIn: 10_000, smallBlind: 50, bigBlind: 100 },
  { id: 's50k', buyIn: 50_000, smallBlind: 250, bigBlind: 500 },
  { id: 's250k', buyIn: 250_000, smallBlind: 1_250, bigBlind: 2_500 },
]

/** The smallest buy-in: the top-up's 2,000 (ledger-check holds them equal). */
export const SMALLEST_BUY_IN = Math.min(...STAKES.map((s) => s.buyIn))

/**
 * What a wallet sits down with at a table of this buy-in: the buy-in, or, at
 * the smallest stake, everything a wallet short of it holds (the owner, 5
 * December 2026: "anyone under 2000 can sit down"; it closes the gap where
 * someone who stood up with 1,400 waited up to twelve hours for a top-up).
 * No chips are made: they sit with what they have. 0: they cannot sit. The
 * ledger takes exactly this (ledger.ts), so the screens can say it first.
 */
export const seatWith = (buyIn: number, wallet: number): number =>
  wallet >= buyIn ? buyIn : buyIn === SMALLEST_BUY_IN && wallet > 0 ? wallet : 0

/** Where quick play seats a player who names no stake (an older client). */
export const DEFAULT_STAKE = STAKES[0]

/** The stake with this id, or undefined. */
export const stakeOf = (id: unknown): Stake | undefined => STAKES.find((s) => s.id === id)

/** A stake a request names: none named is the default (older clients send
 *  none), a name that is not a stake is null (refused). */
export const stakeFor = (id: unknown): Stake | null => (id === undefined || id === null ? DEFAULT_STAKE : stakeOf(id) ?? null)

export type Pack = { id: string; chips: number; /** PROPOSED, shown only; the stores will price it. */ usd: number }

export const PACKS: readonly Pack[] = [
  { id: 'pack_10k', chips: 10_000, usd: 0.99 },
  { id: 'pack_60k', chips: 60_000, usd: 4.99 },
  { id: 'pack_130k', chips: 130_000, usd: 9.99 },
  { id: 'pack_750k', chips: 750_000, usd: 49.99 },
]

export const packOf = (id: unknown): Pack | undefined => PACKS.find((p) => p.id === id)

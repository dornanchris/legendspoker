/**
 * `npm run check:ledger` — the chip ledger's rules, with no Firebase.
 *
 * 1. The spec's top-up examples and the window boundaries, by hand.
 * 2. A random run: thousands of requests (reads at jumping clocks, buy-ins,
 *    rebuys, cash-outs, chip packs, admin grants and corrections, figure
 *    purchases and choices, bad requests, and RETRIES of
 *    earlier requests under the same key) against an in-memory store that
 *    behaves as wallet.ts's transaction does. After every request the book
 *    must reconcile: wallets + escrow == minted - burned, and the log alone
 *    rebuilds every account (WHO holds the chips, not just how many).
 * 3. The online-deck guard: nothing under server/src may import src/rng.ts.
 *
 * Run from the repo root (tsx server/test/ledger-check.ts) or server/.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type Account, type Entry, type Request, MIN_BUY_IN, TOP_UP_TO,
  escrowTotal, keyOf, nextReset, openAccount, reconcile, settle, step, topUp, windowOf,
} from '../src/ledger'
import { FORTUNE, itemOf } from '../src/catalog'
import { PACKS, STAKES, seatWith } from '../src/stakes'

let failures = 0
const fail = (msg: string) => { failures++; if (failures <= 20) console.error('FAIL', msg) }
const eq = (got: unknown, want: unknown, what: string) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) fail(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`)
}

const H = 3600e3
const T0 = Date.UTC(2026, 10, 25, 9, 30) // 09:30 UTC: the 00Z window
const acct = (over: Partial<Account> = {}): Account =>
  ({ uid: 'p', wallet: 0, escrow: {}, debt: 0, topUpWindow: null, version: 1, ...over })

// ---- 1. By hand -----------------------------------------------------------

// The economy spec's examples: 0 -> 2,000; 750 -> 2,000; 2,000 or more stays.
eq(topUp(acct({ wallet: 0 }), T0).account.wallet, 2000, 'top-up from 0')
eq(topUp(acct({ wallet: 750 }), T0).account.wallet, 2000, 'top-up from 750')
eq(topUp(acct({ wallet: 2000 }), T0).entries.length, 0, 'no top-up at 2,000')
eq(topUp(acct({ wallet: 9000 }), T0).entries.length, 0, 'no top-up above 2,000')
// Never while seated, even with an empty wallet; never with refund debt.
eq(topUp(acct({ wallet: 0, escrow: { t1: 500 } }), T0).entries.length, 0, 'no top-up while seated')
eq(topUp(acct({ wallet: 0, escrow: { t1: 0 } }), T0).account.wallet, 2000, 'a busted seat holds nothing: topped up, to buy back in')
eq(topUp(acct({ wallet: 0, escrow: { t1: 0, t2: 40 } }), T0).entries.length, 0, 'not with chips at another table')
eq(topUp(acct({ wallet: 0, debt: 300 }), T0).entries.length, 0, 'no top-up with refund debt')
// Once a window; the next window grants again; missed windows never stack.
{
  const once = topUp(acct({ wallet: 100 }), T0).account
  eq(topUp({ ...once, wallet: 0 }, T0 + H).entries.length, 0, 'second top-up in one window')
  eq(topUp({ ...once, wallet: 0 }, T0 + 3 * H).account.wallet, 2000, 'top-up in the next window (12Z)')
  const later = topUp({ ...once, wallet: 0 }, T0 + 72 * H)
  eq(later.entries.map((e) => e.amount), [2000], 'three days away: one top-up, not six')
}
// A window marked used only when chips are granted: rich at the start of a
// window, busted later in it, still gets that window's top-up.
{
  const rich = topUp(acct({ wallet: 5000 }), T0)
  eq(rich.account.topUpWindow, null, 'no grant, window not used')
  eq(topUp({ ...rich.account, wallet: 0 }, T0 + H).account.wallet, 2000, 'busted later in the window')
}
// Window boundaries: a window opens exactly on its hour.
eq(windowOf(Date.UTC(2026, 10, 25, 11, 59, 59, 999)), '2026-11-25T00Z', '11:59:59.999 is the 00Z window')
eq(windowOf(Date.UTC(2026, 10, 25, 12, 0, 0, 0)), '2026-11-25T12Z', '12:00:00.000 is the 12Z window')
eq(windowOf(Date.UTC(2026, 10, 25, 23, 59, 59, 999)), '2026-11-25T12Z', 'late evening')
eq(windowOf(Date.UTC(2026, 10, 26, 0, 0, 0, 0)), '2026-11-26T00Z', 'midnight opens a new day')
eq(new Date(nextReset(T0)).toISOString(), '2026-11-25T12:00:00.000Z', 'next reset after 09:30')
eq(new Date(nextReset(Date.UTC(2026, 10, 25, 12))).toISOString(), '2026-11-26T00:00:00.000Z', 'next reset at 12:00 exactly')
eq(new Date(nextReset(Date.UTC(2026, 11, 31, 18))).toISOString(), '2027-01-01T00:00:00.000Z', 'next reset over the new year')
// A new account: the opening grant, and no top-up on top of it this window.
{
  const r = step(null, 'p', { kind: 'wallet' }, T0)
  eq(r.entries.map((e) => [e.kind, e.amount]), [['opening', 2000]], 'opening grant only')
  eq(step(r.account, 'p', { kind: 'wallet' }, T0 + 3 * H).entries.length, 0, 'at 2,000 the next window adds nothing')
}
// Buy-in rules.
{
  const a = acct({ wallet: 5000, topUpWindow: windowOf(T0) })
  const buy = (r: Partial<Extract<Request, { kind: 'buyin' }>>, who = a) =>
    step(who, 'p', { kind: 'buyin', table: 't1', amount: MIN_BUY_IN, requestId: 'r1', ...r }, T0)
  eq(buy({}).account.wallet, 3000, 'buy-in moves chips to escrow')
  eq(buy({}).account.escrow, { t1: 2000 }, 'escrow holds the buy-in')
  eq(buy({ amount: 1999 }).error, 'below-minimum', 'below the minimum buy-in')
  eq(buy({ amount: 2000.5 }).error, 'below-minimum', 'not a whole number of chips')
  eq(buy({ amount: 6000 }).error, 'insufficient', 'more than the wallet')
  eq(buy({ table: 'a/b' }).error, 'bad-request', 'a table id that is not a safe id')
  eq(buy({}, { ...a, debt: 1 }).error, 'refund-debt', 'refund debt blocks a buy-in')
  eq(buy({}, buy({}).account).error, 'already-seated', 'one seat per table')
  const out = step(buy({}).account, 'p', { kind: 'cashout', table: 't1', requestId: 'r2' }, T0)
  eq([out.account.wallet, out.account.escrow], [5000, {}], 'cash-out returns the seat')
  eq(step(a, 'p', { kind: 'cashout', table: 't1', requestId: 'r2' }, T0).error, 'not-seated', 'cash-out unseated')
}
// Rebuys: only onto a busted seat (nothing left in its escrow), from the wallet.
{
  const a = acct({ wallet: 5000, escrow: { t1: 0 }, topUpWindow: windowOf(T0) })
  const re = (r: Partial<Extract<Request, { kind: 'rebuy' }>>, who = a) =>
    step(who, 'p', { kind: 'rebuy', table: 't1', amount: MIN_BUY_IN, requestId: 'r1', ...r }, T0)
  eq([re({}).account.wallet, re({}).account.escrow], [3000, { t1: 2000 }], 'a rebuy refills the busted seat from the wallet')
  eq(re({}).entries.map((e) => [e.kind, e.amount, e.from, e.to, e.ref]), [['rebuy', 2000, 'wallet', 'escrow:t1', 't1']], 'one rebuy entry')
  eq(keyOf('p', { kind: 'rebuy', table: 't1', amount: 2000, requestId: 'r1' }), 'rebuy:p:r1', 'keyed by its request: a retry is a replay')
  eq(re({}, re({}).account).error, 'not-busted', 'never onto a stack that has chips')
  eq(re({}, acct({ wallet: 5000, escrow: { t1: 300 } })).error, 'not-busted', 'not to top up a short stack')
  eq(re({ table: 't2' }).error, 'not-seated', 'only at the table they sit at')
  eq(re({ amount: 1999 }).error, 'below-minimum', 'not below the smallest buy-in')
  eq(re({ amount: 9000 }).error, 'insufficient', 'not more than the wallet')
  eq(re({}, { ...a, debt: 5 }).error, 'refund-debt', 'not with refund debt')
  // busted with an empty wallet and this window's top-up unused: the top-up pays for it
  const broke = step(acct({ wallet: 0, escrow: { t1: 0 } }), 'p', { kind: 'rebuy', table: 't1', amount: 2000, requestId: 'r2' }, T0)
  eq([broke.error, broke.account.wallet, broke.account.escrow, broke.entries.map((e) => e.kind)], [undefined, 0, { t1: 2000 }, ['topup', 'rebuy']], 'busted and broke: the top-up buys back in')
}
// Short of the smallest buy-in: sit (or buy back in) with everything in the
// wallet (the owner, 5 December 2026). No chips are made; other stakes still
// ask their whole buy-in.
{
  const used = { topUpWindow: windowOf(T0) }
  const buy = (wallet: number, amount = MIN_BUY_IN, extra = {}) =>
    step(acct({ wallet, ...used, ...extra }), 'p', { kind: 'buyin', table: 't1', amount, requestId: 'r1' }, T0)
  const short = buy(1400)
  eq([short.error, short.account.wallet, short.account.escrow, short.entries.map((e) => [e.kind, e.amount])],
    [undefined, 0, { t1: 1400 }, [['buyin', 1400]]], 'under 2,000: sits with all 1,400')
  eq(buy(1).account.escrow, { t1: 1 }, 'even one chip sits down')
  eq(buy(0).error, 'insufficient', 'an empty wallet does not')
  eq(buy(1400, 10_000).error, 'insufficient', 'a bigger stake still asks its whole buy-in')
  eq(buy(9000, 10_000).error, 'insufficient', 'short of a bigger stake: refused, not a short seat')
  eq(buy(1400, MIN_BUY_IN, { debt: 1 }).error, 'refund-debt', 'refund debt still blocks it')
  const fresh = step(acct({ wallet: 1400 }), 'p', { kind: 'buyin', table: 't1', amount: MIN_BUY_IN, requestId: 'r1' }, T0)
  eq([fresh.account.escrow, fresh.entries.map((e) => [e.kind, e.amount])], [{ t1: 2000 }, [['topup', 600], ['buyin', 2000]]],
    'a window not yet used tops up first: the whole 2,000')
  const re = step(acct({ wallet: 700, escrow: { t1: 0 }, ...used }), 'p', { kind: 'rebuy', table: 't1', amount: MIN_BUY_IN, requestId: 'r2' }, T0)
  eq([re.error, re.account.wallet, re.account.escrow], [undefined, 0, { t1: 700 }], 'busted with 700: buys back in with 700')
  eq(step(acct({ wallet: 700, escrow: { t1: 0 }, ...used }), 'p', { kind: 'rebuy', table: 't1', amount: 10_000, requestId: 'r2' }, T0).error,
    'insufficient', 'not at a bigger stake')
  eq([seatWith(2000, 5000), seatWith(2000, 1400), seatWith(2000, 0), seatWith(10_000, 9999), seatWith(10_000, 10_000)],
    [2000, 1400, 0, 0, 10_000], 'seatWith: the buy-in, a short wallet at the smallest stake, else nothing')
}
// Chip packs: minted into the wallet, keyed by the request.
{
  const a = acct({ wallet: 100, topUpWindow: windowOf(T0) })
  const r = step(a, 'p', { kind: 'pack', pack: 'pack_60k', requestId: 'b1' }, T0)
  eq([r.error, r.account.wallet, r.entries.map((e) => [e.kind, e.amount, e.from, e.to, e.ref])],
    [undefined, 60_100, [['pack', 60_000, 'mint', 'wallet', 'pack_60k']]], 'a pack mints its chips into the wallet')
  eq(keyOf('p', { kind: 'pack', pack: 'pack_60k', requestId: 'b1' }), 'pack:p:b1', 'keyed by its request (Release 2: the receipt)')
  eq(step(a, 'p', { kind: 'pack', pack: 'pack_1m', requestId: 'b2' }, T0).error, 'bad-request', 'a pack that is not sold')
  eq(step(acct({ wallet: 0, escrow: { t1: 2000 } }), 'p', { kind: 'pack', pack: 'pack_10k', requestId: 'b3' }, T0).account.escrow, { t1: 2000 }, 'bought while seated: the wallet only')
}
// Stakes: the smallest buy-in is the top-up, and each is 100 big blinds.
eq(MIN_BUY_IN, TOP_UP_TO, 'a topped-up player can always sit at the smallest stake')
for (const k of STAKES) eq([k.buyIn / k.bigBlind, k.bigBlind / k.smallBlind], [100, 2], `${k.id}: 100 big blinds, a small blind of half`)
eq(new Set(PACKS.map((p) => p.id)).size, PACKS.length, 'pack ids are unique')

// A refused request still keeps the top-up it triggered (the wallet was touched).
{
  const r = step(acct({ wallet: 0 }), 'p', { kind: 'buyin', table: 't1', amount: 9000, requestId: 'r1' }, T0)
  eq([r.error, r.account.wallet, r.entries.map((e) => e.kind)], ['insufficient', 2000, ['topup']], 'refused buy-in, top-up stands')
}

// Figures bought with chips: one step, price checked, chips burned, never twice.
{
  const rich = acct({ wallet: 300_000, topUpWindow: windowOf(T0) })
  const r = step(rich, 'p', { kind: 'purchase', item: 'money_bags' }, T0)
  eq([r.error, r.account.wallet, r.entries.map((e) => [e.kind, e.amount, e.from, e.to, e.ref])],
    [undefined, 50_000, [['purchase', 250_000, 'wallet', 'burn', 'money_bags']]], 'Money Bags bought')
  eq(r.account.owned?.money_bags?.ref, 'purchase:p:money_bags', 'the entitlement points at its ledger entry')
  eq(keyOf('p', { kind: 'purchase', item: 'money_bags' }), 'purchase:p:money_bags', 'a purchase is keyed by its item, so a retry is a replay')
  eq(step(r.account, 'p', { kind: 'purchase', item: 'money_bags' }, T0).error, 'owned', 'bought twice')
  eq(step(rich, 'p', { kind: 'purchase', item: 'the_miser' }, T0).error, 'insufficient', 'cannot afford the Miser')
  eq(step(rich, 'p', { kind: 'purchase', item: 'card_shark' }, T0).error, 'not-for-sale', 'Steam figures are not sold for chips')
  eq(step(rich, 'p', { kind: 'purchase', item: 'stranger' }, T0).error, 'not-for-sale', 'the Stranger is free')
  eq(step(rich, 'p', { kind: 'purchase', item: 'nope' }, T0).error, 'not-for-sale', 'an unknown item')
  eq(step(acct({ wallet: 300_000, debt: 5 }), 'p', { kind: 'purchase', item: 'money_bags' }, T0).error, 'refund-debt', 'not while in refund debt')
  eq(step(acct({ wallet: 250_000, escrow: { t1: 2000 }, topUpWindow: windowOf(T0) }), 'p', { kind: 'purchase', item: 'money_bags' }, T0).account.escrow,
    { t1: 2000 }, 'chips at a table are never spent')
}
// A campaign legend (catalog.ts, LEGENDS): sold for a few chips the same way, worn
// anywhere once owned; it counts toward no Fortune set.
{
  const a = acct({ wallet: 2000, topUpWindow: windowOf(T0) })
  eq(step(a, 'p', { kind: 'figure', figure: 'legend_lincoln', platform: 'ios' }, T0).error, 'not-owned', 'a legend not yet bought')
  const r = step(a, 'p', { kind: 'purchase', item: 'legend_lincoln' }, T0)
  eq([r.error, r.account.wallet, r.entries.map((e) => [e.kind, e.amount, e.to, e.ref]), r.alert, r.account.fortuneDone],
    [undefined, 1900, [['purchase', 100, 'burn', 'legend_lincoln']], undefined, undefined], 'Lincoln bought for 100')
  eq(step(r.account, 'p', { kind: 'figure', figure: 'legend_lincoln', platform: 'android' }, T0).account.figure, 'legend_lincoln', 'and worn')
  eq(step(acct({ wallet: 499, topUpWindow: windowOf(T0) }), 'p', { kind: 'purchase', item: 'legend_death' }, T0).error, 'insufficient', 'Death costs 500')
  eq(itemOf('legend_death')?.puppet, 'death_player', 'Death is drawn as a player, not as the dealer')
  // the Revenant (begun again in the campaign) is free, like the Stranger: worn unowned, never sold
  eq(step(a, 'p', { kind: 'figure', figure: 'revenant', platform: 'ios' }, T0).account.figure, 'revenant', 'the Revenant worn for free')
  eq(step(a, 'p', { kind: 'purchase', item: 'revenant' }, T0).error, 'not-for-sale', 'the Revenant is not sold')
}
// All five Fortune skins: the completion alert, exactly once.
{
  let a = acct({ wallet: 9_250_000, topUpWindow: windowOf(T0) })
  const alerts: string[] = []
  for (const id of FORTUNE) {
    const r = step(a, 'p', { kind: 'purchase', item: id }, T0)
    if (r.alert) alerts.push(r.alert.id)
    a = r.account
  }
  eq([a.wallet, alerts, !!a.fortuneDone], [0, ['fortune-complete:p'], true], 'all five, one alert, nothing left')
}
// Choosing a figure: owned and wearable here only; no chips move.
{
  const a = acct({ wallet: 2000, topUpWindow: windowOf(T0), owned: { card_shark: { source: 'steam', at: T0, catalog: 1, ref: 'steam:1' } } })
  eq(step(a, 'p', { kind: 'figure', figure: 'money_bags', platform: 'ios' }, T0).error, 'not-owned', 'an unowned figure')
  eq(step(a, 'p', { kind: 'figure', figure: 'card_shark', platform: 'ios' }, T0).error, 'steam-only', 'a Steam figure off Steam')
  const r = step(a, 'p', { kind: 'figure', figure: 'card_shark', platform: 'steam' }, T0)
  eq([r.error, r.account.figure, r.entries.length, r.account.version], [undefined, 'card_shark', 0, 2], 'chosen on Steam')
  eq(step(r.account, 'p', { kind: 'figure', figure: 'stranger', platform: 'web' }, T0).account.figure, 'stranger', 'back to the Stranger, anywhere')
}

// Deleting an account: chips burned, figures gone, a tombstone that refuses everything.
{
  const a = acct({ wallet: 5000, topUpWindow: windowOf(T0), owned: { money_bags: { source: 'chips', at: T0, catalog: 1, ref: 'purchase:p:money_bags' } }, figure: 'money_bags' })
  eq(step(acct({ wallet: 0, escrow: { t1: 2000 } }), 'p', { kind: 'close' }, T0).error, 'seated', 'not from a table')
  const r = step(a, 'p', { kind: 'close' }, T0)
  eq([r.error, r.account.wallet, r.account.owned, r.account.figure, !!r.account.closedAt, r.entries.map((e) => [e.kind, e.amount, e.from, e.to])],
    [undefined, 0, undefined, undefined, true, [['closure', 5000, 'wallet', 'burn']]], 'closed: the chips burned, nothing owned')
  eq(keyOf('p', { kind: 'close' }), 'closure:p', 'one closure per account')
  const later = step(r.account, 'p', { kind: 'buyin', table: 't1', amount: MIN_BUY_IN, requestId: 'r9' }, T0 + 24 * H)
  eq([later.error, later.entries.length], ['closed', 0], 'a deleted account cannot sit down, and is not topped up')
  eq(step(r.account, 'p', { kind: 'wallet' }, T0 + 24 * H).entries.length, 0, 'not even on a plain read')
  const book = [{ ...r.account }]
  const log = [...openAccount('p', T0 - H).entries, { id: 'purchase:p:money_bags', account: 'p', kind: 'purchase' as const, amount: 250_000, from: 'wallet' as const, to: 'burn' as const, ref: 'money_bags', at: T0, walletAfter: 0 },
    { id: 'grant:p:g', account: 'p', kind: 'grant' as const, amount: 253_000, from: 'mint' as const, to: 'wallet' as const, ref: 'g', at: T0, walletAfter: 0 }, ...r.entries]
  eq(reconcile(book, log), [], 'the tombstone reconciles: bought, then deleted')
}

// ---- 2. A random run --------------------------------------------------------

/** What wallet.ts does inside its transaction, against plain maps. */
class Store {
  accounts = new Map<string, Account>()
  ledger = new Map<string, Entry>()
  alerts = new Set<string>()
  apply(uid: string, r: Request, now: number) {
    const key = keyOf(uid, r)
    if (key && this.ledger.has(key)) return { replayed: true, entries: [] as Entry[] }
    const prior = this.accounts.get(uid) ?? null
    const out = step(prior, uid, r, now)
    for (const e of out.entries) {
      // tx.create() refuses an id that exists: the whole transaction fails.
      if (this.ledger.has(e.id)) throw new Error(`duplicate ledger id ${e.id}`)
    }
    if (out.alert && this.alerts.has(out.alert.id)) throw new Error(`a second ${out.alert.id}`)
    for (const e of out.entries) this.ledger.set(e.id, e)
    if (out.alert) this.alerts.add(out.alert.id)
    this.accounts.set(uid, out.account)
    return { replayed: false, prior, ...out }
  }
}

// Not the game's RNG: nothing under server/ uses src/rng.ts (see part 3).
let s = 0x2f6b1e9d
const rand = () => ((s ^= s << 13), (s ^= s >>> 17), (s ^= s << 5), (s >>> 0) / 4294967296)
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]

const store = new Store()
const players = ['ada', 'bo', 'cy', 'di', 'ed', 'flo']
const tables = ['t1', 't2', 't3']
const sent: [string, Request][] = []
let now = T0
let n = 0
const counts: Record<string, number> = {}

for (let i = 0; i < 20000; i++) {
  // The clock: mostly minutes, sometimes a window or days.
  const jump = rand()
  now += jump < 0.9 ? Math.floor(rand() * 20 * 60e3) : jump < 0.98 ? 12 * H : Math.floor(rand() * 96 * H)
  const uid = pick(players)
  const roll = rand()
  if (roll > 0.97) {
    // A hand where one player at a table loses every chip to another: a bust,
    // so rebuys have busted seats to land on.
    const t = pick(tables)
    const at = [...store.accounts.values()].filter((a) => (a.escrow[t] ?? 0) > 0)
    if (at.length >= 2) {
      const [loser, winner] = [at[0], at[1]]
      const out = settle(store.accounts, t, `h${n++}`, new Map([[loser.uid, -loser.escrow[t]], [winner.uid, loser.escrow[t]]]), now)
      if ('error' in out) fail(`settling a bust: ${out.error}`)
      else {
        for (const e of out.entries) store.ledger.set(e.id, e)
        for (const [id, a] of out.accounts) store.accounts.set(id, a)
        counts.bust = (counts.bust ?? 0) + 1
      }
    }
    continue
  }
  let r: Request
  let p = uid
  if (roll < 0.1 && sent.length) [p, r] = pick(sent) // a retry, same key
  else if (roll < 0.35) r = { kind: 'wallet' }
  else if (roll < 0.5) r = { kind: 'buyin', table: pick(tables), amount: pick([MIN_BUY_IN, 2500, 4000, 1500, 50000]), requestId: `q${n++}` }
  else if (roll < 0.56) {
    // mostly at a table the player has busted at
    const busted = Object.keys(store.accounts.get(uid)?.escrow ?? {}).filter((t) => store.accounts.get(uid)!.escrow[t] === 0)
    r = { kind: 'rebuy', table: busted.length && rand() < 0.8 ? pick(busted) : pick(tables), amount: pick([MIN_BUY_IN, 10_000, 1500]), requestId: `q${n++}` }
  }
  else if (roll < 0.6) r = { kind: 'pack', pack: pick([...PACKS.map((x) => x.id), 'nope']), requestId: `q${n++}` }
  else if (roll < 0.8) r = { kind: 'cashout', table: pick(tables), requestId: `q${n++}` }
  else if (roll < 0.86) r = { kind: 'grant', amount: pick([1, 100, 5000, 600_000, 3_000_000]), ref: `g${n++}` }
  else if (roll < 0.91) r = { kind: 'purchase', item: pick([...FORTUNE, 'card_shark', 'stranger']) }
  else if (roll < 0.94) r = { kind: 'figure', figure: pick([...FORTUNE, 'card_shark', 'stranger', 'nope']), platform: pick(['steam', 'ios', 'web']) }
  else r = { kind: 'correction', amount: pick([1, 700, 3000]), ref: `c${n++}` }
  sent.push([p, r])

  const res = store.apply(p, r, now)
  counts[res.replayed ? 'retry' : 'error' in res && res.error ? `refused:${res.error}` : r.kind] =
    (counts[res.replayed ? 'retry' : 'error' in res && res.error ? `refused:${res.error}` : r.kind] ?? 0) + 1

  if (!res.replayed && 'prior' in res) {
    for (const e of res.entries) {
      if (e.kind === 'topup') {
        const before = res.prior
        if (before && (escrowTotal(before) > 0 || before.debt > 0)) fail(`top-up with chips at a table or in debt: ${e.id}`)
        if (e.walletAfter !== TOP_UP_TO) fail(`top-up did not land on exactly ${TOP_UP_TO}: ${e.id}`)
      }
    }
  }
  const problems = reconcile([...store.accounts.values()], [...store.ledger.values()])
  if (problems.length) { fail(`after request ${i} (${r.kind}): ${problems.join('; ')}`); break }
}

// Every completion alert: an account that owns all five, once.
for (const id of store.alerts) {
  const a = store.accounts.get(id.replace('fortune-complete:', ''))
  if (!a || !FORTUNE.every((f) => a.owned?.[f])) fail(`${id} without all five`)
}
if (!store.alerts.size) fail('the random run never completed the Fortune collection: widen it')
// Every figure a seat could be drawn as is in the catalogue.
for (const a of store.accounts.values()) if (a.figure && !itemOf(a.figure)) fail(`${a.uid} wears ${a.figure}`)

// Every top-up belongs to a distinct (player, window).
{
  const seen = new Set<string>()
  for (const e of store.ledger.values()) {
    if (e.kind !== 'topup') continue
    const k = `${e.account}@${windowOf(e.at)}`
    if (seen.has(k)) fail(`two top-ups for ${k}`)
    seen.add(k)
  }
}

// ---- 3. The online-deck guard ---------------------------------------------

const SRC = fileURLToPath(new URL('../src/', import.meta.url))
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]))
for (const f of walk(SRC)) {
  if (/(from|import)\s*\(?\s*['"][^'"]*\brng(\.ts|\.js)?['"]/.test(readFileSync(f, 'utf8'))) {
    fail(`${f} imports rng.ts: the online deck never comes from mulberry32 (CLAUDE.md, ONLINE GOTCHAS)`)
  }
}

// ---- Report ----------------------------------------------------------------

const minted = [...store.ledger.values()].filter((e) => e.from === 'mint').reduce((a, e) => a + e.amount, 0)
const burned = [...store.ledger.values()].filter((e) => e.to === 'burn').reduce((a, e) => a + e.amount, 0)
console.log(`requests: ${Object.entries(counts).sort().map(([k, v]) => `${k} ${v}`).join(', ')}`)
console.log(`ledger: ${store.ledger.size} entries, ${minted} minted, ${burned} burned, ${minted - burned} in circulation`)
if (failures) {
  console.error(`check:ledger FAILED (${failures})`)
  process.exit(1)
}
console.log('check:ledger passed: every request reconciled, retries changed nothing, no rng.ts under server/src')

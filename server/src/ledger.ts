/**
 * The chip ledger's rules, as pure functions: no Firebase, no clock, no I/O.
 * wallet.ts runs them inside a Firestore transaction; test/ledger-check.ts
 * runs them against an in-memory store. Both must agree, so all the
 * arithmetic lives here and nowhere else.
 *
 * The model (ONLINE-PLAN.md, the fraud and economy specs):
 * - Chips are integers. An account holds them in three places kept apart:
 *   the WALLET (spendable), ESCROW (at a table, by table id) and DEBT
 *   (refunded chips not yet recovered; Release 2, blocks top-ups and
 *   buy-ins).
 * - Every movement is one ledger entry: `amount` chips from one bucket to
 *   another. Chips are created only FROM 'mint' (the first grant, top-ups,
 *   admin grants, chip packs) and destroyed only TO 'burn'
 *   (admin corrections; cosmetics bought with chips). Buy-ins, cash-outs and
 *   (Phase C) hand settlement move chips; they never make them.
 * - An entry's id is its idempotency key. A request retried with the same
 *   key finds its entry already written and changes nothing.
 * So at every moment: sum of wallets + escrow == minted - burned, and the
 * log alone rebuilds every balance (`rebuild`). check:ledger holds both.
 */
import { CATALOG_VERSION, FORTUNE, type Owned, type Platform, itemOf, owns, platformOf, wearable } from './catalog'
import { SMALLEST_BUY_IN, packOf, seatWith } from './stakes'

/** The smallest buy-in at any table (stakes.ts): the top-up's 2,000. */
export const MIN_BUY_IN = SMALLEST_BUY_IN
/** The twice-daily top-up fills an empty-handed bankroll to exactly this. */
export const TOP_UP_TO = 2000
/** The first grant a new account receives. */
export const OPENING_GRANT = 2000
/**
 * The top-up windows open at these UTC hours, exactly on the hour: midnight
 * and noon (the owner, 5 December 2026; ONLINE-PLAN.md, decision 1). Change here and
 * nowhere else.
 */
export const RESET_HOURS_UTC: readonly number[] = [0, 12]

export type Account = {
  uid: string
  wallet: number
  /** Chips at tables, by table id. An empty object: seated nowhere. */
  escrow: Record<string, number>
  debt: number
  /** The last window a top-up was GRANTED in (see `topUp`). */
  topUpWindow: string | null
  /** Bumped on every write; the client can tell stale reads apart. */
  version: number
  /** Figures owned beyond the Stranger, by catalogue id (catalog.ts). */
  owned?: Record<string, Owned>
  /** The figure the player chose to sit down as. */
  figure?: string
  /** When the last Fortune skin was bought: the completion alert went out. */
  fortuneDone?: number | null
  /**
   * When the player deleted their account. What stays is this tombstone:
   * no chips, nothing owned, so the ledger (kept, pseudonymous) still
   * reconciles. Every later request is refused.
   */
  closedAt?: number
}

export type Bucket = 'mint' | 'burn' | 'wallet' | 'debt' | `escrow:${string}` | `pot:${string}`
export type Kind = 'opening' | 'topup' | 'grant' | 'buyin' | 'rebuy' | 'cashout' | 'correction' | 'settle' | 'purchase' | 'pack' | 'closure'

export type Entry = {
  /** The idempotency key, and the ledger document's id. */
  id: string
  account: string
  kind: Kind
  /** Always a positive integer; direction is `from` -> `to`. */
  amount: number
  from: Bucket
  to: Bucket
  /** The table, admin action or (later) purchase this belongs to. */
  ref: string | null
  /** Server time, ms. */
  at: number
  walletAfter: number
}

/** What a client or the server asks the ledger to do for one account. */
export type Request =
  | { kind: 'wallet' }
  /** `amount` is the table's buy-in; at the smallest stake a wallet short of
   *  it pays all it holds (`seatWith`). What was paid is the escrow. */
  | { kind: 'buyin'; table: string; amount: number; requestId: string }
  | { kind: 'cashout'; table: string; requestId: string }
  /** Busted at a table (nothing left in its escrow): buy back in from the
   *  wallet and keep the seat. */
  | { kind: 'rebuy'; table: string; amount: number; requestId: string }
  /** A chip pack (stakes.ts): chips minted into the wallet. Disconnected for
   *  now (index.ts buyChips grants it only while online play is tested);
   *  Release 2 keys it by the store's verified receipt. */
  | { kind: 'pack'; pack: string; requestId: string }
  | { kind: 'grant'; amount: number; ref: string }
  | { kind: 'correction'; amount: number; ref: string }
  /** Buy a figure with chips. Keyed by the item: one purchase per account
   *  per item, ever, so a retried or doubled buy can never charge twice. */
  | { kind: 'purchase'; item: string }
  /** Choose the figure to sit down as (no chips move). */
  | { kind: 'figure'; figure: string; platform: Platform | string; open?: boolean }
  /** Delete the account: its chips are burned, what it owned is gone. */
  | { kind: 'close' }

/** Something an admin must look at, written once (its id dedups it). */
export type Alert = { id: string; kind: 'fortune-complete'; account: string; at: number }

export type Outcome = {
  account: Account
  /** Entries to write, in order. Empty when nothing moved. */
  entries: Entry[]
  /** Set when the request itself was refused. A top-up may still be in
   *  `entries`: the wallet was touched, so the top-up stands. */
  error?: string
  alert?: Alert
}

/** Ids, table ids and references: safe as Firestore document id parts. */
const ID = /^[A-Za-z0-9_-]{1,64}$/
export const validId = (s: unknown): s is string => typeof s === 'string' && ID.test(s)
const chips = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0

/** The window `now` falls in: its UTC date and opening hour, e.g. "2026-11-25T12Z". */
export function windowOf(now: number): string {
  const d = new Date(now)
  const h = Math.max(...RESET_HOURS_UTC.filter((x) => x <= d.getUTCHours()))
  return `${d.toISOString().slice(0, 10)}T${String(h).padStart(2, '0')}Z`
}

/** When the next window opens, ms (the client shows it in local time). */
export function nextReset(now: number): number {
  const d = new Date(now)
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  const later = [...RESET_HOURS_UTC].sort((a, b) => a - b).map((h) => day + h * 3600e3).find((t) => t > now)
  return later ?? day + 24 * 3600e3 + Math.min(...RESET_HOURS_UTC) * 3600e3
}

export const escrowTotal = (a: Account) => Object.values(a.escrow).reduce((n, v) => n + v, 0)
export const seated = (a: Account) => Object.keys(a.escrow).length > 0

/** The ledger key a request writes under, or null for a plain read. */
export function keyOf(uid: string, r: Request): string | null {
  switch (r.kind) {
    case 'wallet': return null
    case 'buyin': return `buyin:${uid}:${r.requestId}`
    case 'cashout': return `cashout:${uid}:${r.requestId}`
    case 'rebuy': return `rebuy:${uid}:${r.requestId}`
    case 'pack': return `pack:${uid}:${r.requestId}`
    case 'grant': return `grant:${uid}:${r.ref}`
    case 'correction': return `correction:${uid}:${r.ref}`
    case 'purchase': return `purchase:${uid}:${r.item}`
    case 'figure': return null
    case 'close': return `closure:${uid}`
  }
}

function entry(a: Account, id: string, kind: Kind, amount: number, from: Bucket, to: Bucket, ref: string | null, at: number): Entry {
  return { id, account: a.uid, kind, amount, from, to, ref, at, walletAfter: a.wallet }
}

/** A brand-new account: the opening grant, which also counts as this
 *  window's top-up (no second grant until the next window). */
export function openAccount(uid: string, now: number): Outcome {
  const a: Account = { uid, wallet: OPENING_GRANT, escrow: {}, debt: 0, topUpWindow: windowOf(now), version: 0 }
  return { account: a, entries: [entry(a, `opening:${uid}`, 'opening', OPENING_GRANT, 'mint', 'wallet', null, now)] }
}

/**
 * The twice-daily top-up, applied lazily on any wallet access.
 * - Fills the bankroll to exactly TOP_UP_TO; never adds on top.
 * - At most one GRANT per window; missed windows never stack.
 * - Not while chips are at a table (escrow counts as owned chips, and a
 *   buy-in in play is not a bankrupt player), and never while refund debt is
 *   unpaid. A seat that busted holds nothing: it is topped up like an empty
 *   wallet, so a busted player can buy back in with the top-up (tables.ts
 *   holds the seat for REBUY_MS).
 * A window is marked used only when chips are granted, so a player who
 *   busts later in the same window, or stands up from a table, can still
 *   take that window's top-up. (Boundary semantics are open decision 1.)
 */
export function topUp(a: Account, now: number): Outcome {
  const w = windowOf(now)
  if (a.topUpWindow === w || a.debt > 0 || escrowTotal(a) > 0) return { account: a, entries: [] }
  const grant = TOP_UP_TO - a.wallet
  if (grant <= 0) return { account: a, entries: [] }
  const b: Account = { ...a, wallet: a.wallet + grant, topUpWindow: w }
  return { account: b, entries: [entry(b, `topup:${a.uid}:${w}`, 'topup', grant, 'mint', 'wallet', null, now)] }
}

function refuse(a: Account, error: string): Outcome {
  return { account: a, entries: [], error }
}

/** The request itself, after the top-up. Pure; never touches the clock. */
function act(a: Account, r: Request, now: number): Outcome {
  const key = keyOf(a.uid, r)!
  switch (r.kind) {
    case 'wallet':
      return { account: a, entries: [] }
    case 'buyin': {
      if (!validId(r.table) || !validId(r.requestId)) return refuse(a, 'bad-request')
      if (!chips(r.amount) || r.amount < MIN_BUY_IN) return refuse(a, 'below-minimum')
      if (a.debt > 0) return refuse(a, 'refund-debt')
      if (r.table in a.escrow) return refuse(a, 'already-seated')
      // at the smallest stake a short wallet sits with all it has (stakes.ts)
      const take = seatWith(r.amount, a.wallet)
      if (!take) return refuse(a, 'insufficient')
      const b: Account = { ...a, wallet: a.wallet - take, escrow: { ...a.escrow, [r.table]: take } }
      return { account: b, entries: [entry(b, key, 'buyin', take, 'wallet', `escrow:${r.table}`, r.table, now)] }
    }
    case 'cashout': {
      if (!validId(r.table) || !validId(r.requestId)) return refuse(a, 'bad-request')
      if (!(r.table in a.escrow)) return refuse(a, 'not-seated')
      const amount = a.escrow[r.table]
      const escrow = { ...a.escrow }
      delete escrow[r.table]
      const b: Account = { ...a, wallet: a.wallet + amount, escrow }
      // A seat that lost everything leaves with nothing: no entry to write.
      if (amount === 0) return { account: b, entries: [] }
      return { account: b, entries: [entry(b, key, 'cashout', amount, `escrow:${r.table}`, 'wallet', r.table, now)] }
    }
    case 'rebuy': {
      if (!validId(r.table) || !validId(r.requestId)) return refuse(a, 'bad-request')
      if (!chips(r.amount) || r.amount < MIN_BUY_IN) return refuse(a, 'below-minimum')
      if (a.debt > 0) return refuse(a, 'refund-debt')
      if (!(r.table in a.escrow)) return refuse(a, 'not-seated')
      // only a seat with nothing left: never more chips onto a stack in play
      if (a.escrow[r.table] !== 0) return refuse(a, 'not-busted')
      const take = seatWith(r.amount, a.wallet)
      if (!take) return refuse(a, 'insufficient')
      const b: Account = { ...a, wallet: a.wallet - take, escrow: { ...a.escrow, [r.table]: take } }
      return { account: b, entries: [entry(b, key, 'rebuy', take, 'wallet', `escrow:${r.table}`, r.table, now)] }
    }
    case 'pack': {
      const pack = packOf(r.pack)
      if (!pack || !validId(r.requestId)) return refuse(a, 'bad-request')
      const b: Account = { ...a, wallet: a.wallet + pack.chips }
      return { account: b, entries: [entry(b, key, 'pack', pack.chips, 'mint', 'wallet', pack.id, now)] }
    }
    case 'grant': {
      if (!validId(r.ref) || !chips(r.amount)) return refuse(a, 'bad-request')
      const b: Account = { ...a, wallet: a.wallet + r.amount }
      return { account: b, entries: [entry(b, key, 'grant', r.amount, 'mint', 'wallet', r.ref, now)] }
    }
    case 'correction': {
      if (!validId(r.ref) || !chips(r.amount)) return refuse(a, 'bad-request')
      if (a.wallet < r.amount) return refuse(a, 'insufficient')
      const b: Account = { ...a, wallet: a.wallet - r.amount }
      return { account: b, entries: [entry(b, key, 'correction', r.amount, 'wallet', 'burn', r.ref, now)] }
    }
    case 'purchase': {
      // A figure for chips (a Fortune skin, a legend: catalog.ts), in one step:
      // price checked, chips taken from the wallet and burned, the entitlement
      // recorded with this entry as its proof.
      const item = itemOf(r.item)
      if (!item || item.source !== 'chips' || !chips(item.price)) return refuse(a, 'not-for-sale')
      if (owns(a.owned, item.id)) return refuse(a, 'owned')
      if (a.debt > 0) return refuse(a, 'refund-debt')
      if (a.wallet < item.price) return refuse(a, 'insufficient')
      const owned = { ...a.owned, [item.id]: { source: 'chips' as const, at: now, catalog: CATALOG_VERSION, ref: key } }
      const done = FORTUNE.every((id) => owns(owned, id)) && !a.fortuneDone
      const b: Account = { ...a, wallet: a.wallet - item.price, owned, ...(done ? { fortuneDone: now } : {}) }
      const out: Outcome = { account: b, entries: [entry(b, key, 'purchase', item.price, 'wallet', 'burn', item.id, now)] }
      if (done) out.alert = { id: `fortune-complete:${a.uid}`, kind: 'fortune-complete', account: a.uid, at: now }
      return out
    }
    case 'close': {
      // Not from a table: leave it first, so no hand is left holding chips.
      if (seated(a)) return refuse(a, 'seated')
      const b: Account = { uid: a.uid, wallet: 0, escrow: {}, debt: a.debt, topUpWindow: a.topUpWindow, version: a.version, closedAt: now }
      return { account: b, entries: a.wallet > 0 ? [entry(b, key, 'closure', a.wallet, 'wallet', 'burn', null, now)] : [] }
    }
    case 'figure': {
      const item = itemOf(r.figure)
      if (!item) return refuse(a, 'bad-request')
      // `open`: while online play is tested (testing.ts), any figure at all.
      if (!r.open && !owns(a.owned, item.id)) return refuse(a, 'not-owned')
      if (!r.open && !wearable(item, platformOf(r.platform))) return refuse(a, 'steam-only')
      if ((a.figure ?? 'stranger') === item.id) return { account: a, entries: [] }
      return { account: { ...a, figure: item.id }, entries: [] }
    }
  }
}

/**
 * One request against one account: open it if new, top up if due, then do
 * what was asked. The caller has already checked the request's key is not
 * in the ledger (a replay changes nothing and never reaches here).
 */
export function step(prior: Account | null, uid: string, r: Request, now: number): Outcome {
  // A deleted account stays deleted: no top-up, no seat, nothing.
  if (prior?.closedAt) return r.kind === 'wallet' ? { account: prior, entries: [] } : { account: prior, entries: [], error: 'closed' }
  const opened = prior ? { account: prior, entries: [] as Entry[] } : openAccount(uid, now)
  const t = topUp(opened.account, now)
  const done = act(t.account, r, now)
  const entries = [...opened.entries, ...t.entries, ...done.entries]
  // A busted seat's cash-out moves no chips but still frees the seat.
  const changed = entries.length > 0 || !prior || done.account !== t.account
  const account = changed ? { ...done.account, version: done.account.version + 1 } : done.account
  const out: Outcome = done.error ? { account, entries, error: done.error } : { account, entries }
  if (done.alert) out.alert = done.alert
  return out
}

/**
 * A finished hand, settled: each player's chips at the table move by what
 * the hand says they won or lost (`net`, by uid, summing to zero), through
 * the hand's own pot. Losers' entries go escrow -> pot, winners' pot ->
 * escrow, so every pot nets to zero and nothing is minted or burned. One
 * entry per player per hand (`settle:<hand>:<uid>`): a hand settles once.
 */
export function settle(
  accounts: Map<string, Account>, table: string, hand: string, net: Map<string, number>, now: number,
): { accounts: Map<string, Account>; entries: Entry[] } | { error: string } {
  let sum = 0
  for (const n of net.values()) {
    if (!Number.isSafeInteger(n)) return { error: 'fractional-chips' }
    sum += n
  }
  if (sum !== 0) return { error: 'not-conserved' }
  if (!validId(table) || !/^[A-Za-z0-9_-]{1,80}$/.test(hand)) return { error: 'bad-request' }
  const out = new Map(accounts)
  const entries: Entry[] = []
  for (const [uid, n] of net) {
    const a = accounts.get(uid)
    if (!a || !(table in a.escrow)) return { error: `not-seated:${uid}` }
    if (a.escrow[table] + n < 0) return { error: `overdraw:${uid}` }
    if (n === 0) continue
    const b: Account = { ...a, escrow: { ...a.escrow, [table]: a.escrow[table] + n }, version: a.version + 1 }
    out.set(uid, b)
    const id = `settle:${hand}:${uid}`
    entries.push(n > 0
      ? entry(b, id, 'settle', n, `pot:${hand}`, `escrow:${table}`, hand, now)
      : entry(b, id, 'settle', -n, `escrow:${table}`, `pot:${hand}`, hand, now))
  }
  return { accounts: out, entries }
}

// ---- Reconciliation: used by check:ledger now, a scheduled job later ----

export type Balances = { wallet: number; escrow: Record<string, number> }

/** Every account's balances, rebuilt from the log alone. */
export function rebuild(entries: Iterable<Entry>): Map<string, Balances> {
  const out = new Map<string, Balances>()
  const of = (uid: string) => {
    let b = out.get(uid)
    if (!b) out.set(uid, (b = { wallet: 0, escrow: {} }))
    return b
  }
  const move = (b: Balances, bucket: Bucket, n: number) => {
    if (bucket === 'wallet') b.wallet += n
    else if (bucket.startsWith('escrow:')) {
      const t = bucket.slice(7)
      b.escrow[t] = (b.escrow[t] ?? 0) + n
      if (b.escrow[t] === 0) delete b.escrow[t]
    }
  }
  for (const e of entries) {
    const b = of(e.account)
    move(b, e.from, -e.amount)
    move(b, e.to, e.amount)
  }
  return out
}

/** Minted minus burned, from the log. */
export function netIssued(entries: Iterable<Entry>): number {
  let n = 0
  for (const e of entries) {
    if (e.from === 'mint') n += e.amount
    if (e.to === 'burn') n -= e.amount
  }
  return n
}

/** Wallets plus chips at tables. Debt is NOT playable supply. */
export function circulation(accounts: Iterable<Account>): number {
  let n = 0
  for (const a of accounts) n += a.wallet + escrowTotal(a)
  return n
}

/** Everything that must hold between the stored accounts and the log.
 *  Returns the problems found; an empty list is a clean book. */
export function reconcile(accounts: Account[], entries: Entry[]): string[] {
  const problems: string[] = []
  const issued = netIssued(entries)
  const circ = circulation(accounts)
  if (issued !== circ) problems.push(`circulation ${circ} != minted - burned ${issued}`)
  // Every hand's pot pays out exactly what went in.
  const pots = new Map<string, number>()
  for (const e of entries) {
    if (e.to.startsWith('pot:')) pots.set(e.to, (pots.get(e.to) ?? 0) + e.amount)
    if (e.from.startsWith('pot:')) pots.set(e.from, (pots.get(e.from) ?? 0) - e.amount)
  }
  for (const [pot, left] of pots) if (left !== 0) problems.push(`${pot} has ${left} chips left in it`)
  const built = rebuild(entries)
  for (const a of accounts) {
    const b = built.get(a.uid) ?? { wallet: 0, escrow: {} }
    if (b.wallet !== a.wallet) problems.push(`${a.uid}: wallet ${a.wallet}, log says ${b.wallet}`)
    const tables = new Set([...Object.keys(a.escrow), ...Object.keys(b.escrow)])
    for (const t of tables) {
      if ((a.escrow[t] ?? 0) !== (b.escrow[t] ?? 0)) problems.push(`${a.uid}: escrow ${t} ${a.escrow[t] ?? 0}, log says ${b.escrow[t] ?? 0}`)
    }
    if (a.wallet < 0 || !Number.isSafeInteger(a.wallet)) problems.push(`${a.uid}: wallet ${a.wallet} is not a whole non-negative number`)
    for (const [t, v] of Object.entries(a.escrow)) if (v < 0 || !Number.isSafeInteger(v)) problems.push(`${a.uid}: escrow ${t} is ${v}`)
  }
  for (const uid of built.keys()) if (!accounts.some((a) => a.uid === uid)) problems.push(`${uid}: in the log, no account`)
  // Every figure bought with chips has its purchase in the log at its price, and every purchase its figure.
  const bought = new Map(entries.filter((e) => e.kind === 'purchase').map((e) => [e.id, e]))
  for (const a of accounts) {
    for (const [id, o] of Object.entries(a.owned ?? {})) {
      if (o.source !== 'chips') continue
      const e = bought.get(`purchase:${a.uid}:${id}`)
      if (!e) problems.push(`${a.uid}: owns ${id}, no purchase in the log`)
      else if (e.amount !== itemOf(id)?.price || e.to !== 'burn') problems.push(`${a.uid}: ${id} bought for ${e.amount} chips to ${e.to}`)
    }
  }
  for (const e of bought.values()) {
    const a = accounts.find((x) => x.uid === e.account)
    if (!a?.closedAt && !a?.owned?.[e.ref ?? '']) problems.push(`${e.id}: paid for, not owned`)
  }
  for (const a of accounts) {
    if (a.closedAt && (a.wallet || escrowTotal(a) || Object.keys(a.owned ?? {}).length)) problems.push(`${a.uid}: deleted, yet holds chips or figures`)
  }
  return problems
}

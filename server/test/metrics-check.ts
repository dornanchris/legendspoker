/**
 * `npm run check:metrics` — the analytics and fraud rules (metrics.ts), with
 * no Firebase: the economy from ledger entries, who holds the chips, the
 * transfer rule that raises a fraud flag, and the event checker that keeps
 * anything personal or malformed out.
 */
import type { Account, Entry } from '../src/ledger'
import {
  BANDS, FLAG_RULE, type HandSummary, addTransfer, bandOf, cleanEvent, dayBefore, dayOf, daysBetween, economyOf,
  flagged, holdingsOf, onlineOf, pairOf, transferOf,
} from '../src/metrics'

let failures = 0
const eq = (got: unknown, want: unknown, what: string) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { failures++; console.error(`FAIL ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`) }
}

// Days.
eq(dayOf(Date.UTC(2026, 10, 27, 23, 59)), '2026-11-27', 'a moment before midnight UTC is that day')
eq(dayBefore('2026-12-01'), '2026-11-30', 'the day before a month starts')
eq(daysBetween('2026-11-20', '2026-11-27'), 7, 'a week')

// The economy: issued, removed and moved kept apart.
const e = (kind: Entry['kind'], amount: number, from: Entry['from'], to: Entry['to'], account = 'a', ref: string | null = null): Entry =>
  ({ id: `${kind}${Math.random()}`, account, kind, amount, from, to, ref, at: 0, walletAfter: 0 })
const econ = economyOf([
  e('opening', 2000, 'mint', 'wallet'), e('topup', 1500, 'mint', 'wallet', 'b'), e('topup', 500, 'mint', 'wallet', 'b'),
  e('grant', 100, 'mint', 'wallet'), e('purchase', 250_000, 'wallet', 'burn', 'c', 'money_bags'), e('correction', 7, 'wallet', 'burn'),
  e('buyin', 2000, 'wallet', 'escrow:t'), e('settle', 40, 'escrow:t', 'pot:h'), e('settle', 40, 'pot:h', 'escrow:t'),
])
eq(econ.issued, { opening: 2000, topup: 2000, grant: 100 }, 'issued by kind')
eq(econ.removed, { purchase: 250_000, correction: 7 }, 'removed by kind')
eq(econ.net, 4100 - 250_007, 'net supply change')
eq(econ.moves, { buyin: 1, settle: 2 }, 'moves counted, not summed into supply')
eq([econ.topUps, econ.topUpAccounts, econ.bought], [2, 1, { money_bags: 1 }], 'top-ups and figures bought')

// Who holds the chips: wallet plus tables, the spec's bands, debt kept out.
const acct = (uid: string, wallet: number, escrow: Record<string, number> = {}, debt = 0): Account =>
  ({ uid, wallet, escrow, debt, topUpWindow: null, version: 1 })
const h = holdingsOf([acct('a', 1999), acct('b', 0, { t: 2000 }), acct('c', 60_000, {}, 500), acct('d', 10_000_000), acct('e', 4_999_999, { t: 1 })])
eq(h.circulation, 1999 + 2000 + 60_000 + 10_000_000 + 5_000_000, 'circulation is wallets plus tables')
eq(h.debt, 500, 'refund debt counted apart')
eq(h.bands, { 'under-2k': 1, '2k-10k': 1, '10k-50k': 0, '50k-250k': 1, '250k-1m': 0, '1m-5m': 0, '5m-plus': 2 }, 'bands, with chips at a table counted')
eq([h.median, h.milestones], [60_000, ['d']], 'median and the 10M milestone')
eq(bandOf(BANDS[3][1]), '50k-250k', 'a band starts at its own figure')
eq(holdingsOf([]).median, 0, 'no accounts: median 0')

// Transfers: only a hand with exactly one loser and one winner.
eq(transferOf({ a: -500, b: 500, c: 0 }), { from: 'a', to: 'b', amount: 500 }, 'a two-party transfer, a third player folded for nothing')
eq(transferOf({ a: -500, b: 250, c: 250 }), null, 'a split three ways says little about a pair')
eq(transferOf({ a: 0, b: 0 }), null, 'nothing moved')
eq(pairOf('zed', 'amy'), pairOf('amy', 'zed'), 'a pair has one id either way round')

// The review rule: many hands, many chips, nearly all one way.
let f = addTransfer(undefined, { from: 'dumper', to: 'farm', amount: 2000 }, 'private', 1)
for (let i = 1; i < FLAG_RULE.minHands; i++) f = addTransfer(f, { from: 'dumper', to: 'farm', amount: 2000 }, 'private', 1 + i)
eq([f.hands, f.privateHands, f.first, f.last], [10, 10, 1, 10], 'the pair keeps its tally')
eq(flagged(f)?.from, 'dumper', 'ten private hands of 2,000 one way: flagged, from the right side')
eq(flagged(addTransfer(f, { from: 'farm', to: 'dumper', amount: 10_000 }, 'quick', 11)), null, 'chips going back the other way: not one-sided')
let small = addTransfer(undefined, { from: 'x', to: 'y', amount: 100 }, 'quick', 1)
for (let i = 0; i < 30; i++) small = addTransfer(small, { from: 'x', to: 'y', amount: 100 }, 'quick', 2)
eq(flagged(small), null, 'many tiny pots: under the chip threshold')

// The day online.
const hs: HandSummary[] = [
  { hand: 'h1', table: 't1', kind: 'quick', at: 0, players: ['a', 'b', 'c'], net: { a: -40, b: 40, c: 0 }, showdown: true, timeouts: 1, moved: 40 },
  { hand: 'h2', table: 't2', kind: 'private', at: 0, players: ['a', 'd'], net: { a: 20, d: -20 }, showdown: false, timeouts: 0, moved: 20 },
]
eq(onlineOf(hs), { hands: 2, privateHands: 1, seatsDealt: 5, showdowns: 1, timeouts: 1, chipsMoved: 60, players: 4, tables: 2 }, 'a day online')

// Events: only the known ones, only their fields, nothing free-form.
eq(cleanEvent({ name: 'campaign_table_end', props: { table: 'white_house', result: 'won', place: 1, hands: 41, extra: 'x' } }),
  { name: 'campaign_table_end', props: { table: 'white_house', result: 'won', place: 1, hands: 41 } }, 'a known event, an unknown field dropped')
eq(cleanEvent({ name: 'campaign_table_end', props: { table: 'White House!', result: 'won', place: 1, hands: 41 } }), null, 'free text in an id: refused')
eq(cleanEvent({ name: 'campaign_table_end', props: { table: 'rome', result: 'cheated', place: 1, hands: 41 } }), null, 'a value not on the list: refused')
eq(cleanEvent({ name: 'play_seconds', props: { mode: 'campaign', seconds: -5 } }), null, 'negative time: refused')
eq(cleanEvent({ name: 'play_seconds', props: { mode: 'campaign', seconds: 1.5 } }), null, 'fractions: refused')
eq(cleanEvent({ name: 'my_email', props: { email: 'a@b.c' } }), null, 'an unknown event: refused')
eq(cleanEvent('session_start'), null, 'not an object: refused')
eq(cleanEvent({ name: 'session_start' }), { name: 'session_start', props: {} }, 'an event with no fields')

if (failures) { console.error(`check:metrics FAILED (${failures})`); process.exit(1) }
console.log('check:metrics passed: the economy, holdings, transfer flags and event checks hold')

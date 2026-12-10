/**
 * Phase F in the local emulators (run by `npm run check:emu`, after the
 * wallet and table checks, against the same database):
 *
 * 1. Events: counted once per player per day, by platform; retention on the
 *    first day; junk refused; play time clamped.
 * 2. The daily job: the day's economy and hands summed up, the supply held
 *    to circulation, one-way transfers flagged for review, the 10M and
 *    100-hour milestones raised once, a second run of the same day skipped.
 * 3. Mail: an alert that is mailed becomes a `mail` document; one that is
 *    not, does not.
 * 4. The admin calls: refused without the admin claim; every call logged;
 *    a chip adjustment is a ledger entry tied to its log entry.
 * 5. The weekly reconcile finds a tampered wallet; the book is clean after.
 * 6. Rules: none of it is readable by a player.
 */
import { readFileSync } from 'node:fs'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc } from 'firebase/firestore'
import { ALERTS, MAIL } from '../src/alerts'
import { FLAGS, runDaily, runReconcile } from '../src/daily'
import { type Account, type Entry, reconcile } from '../src/ledger'
import { HOURS_100, type HandSummary, dayOf, dayStart } from '../src/metrics'
import { STATS, SUMMARIES } from '../src/tables'
import { DAILY, track } from '../src/telemetry'
import { ACCOUNTS, LEDGER, perform } from '../src/wallet'
import { ADMIN_LOG } from '../src/admin'
import { MAX_SAVE, SAVES } from '../src/saves'

const PROJECT = 'demo-legendspoker'
let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}`)
  if (!ok) failures++
}
initializeApp({ projectId: PROJECT })
const db = getFirestore()
const H = 3600e3
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const daily = async (day: string) => (await db.collection(DAILY).doc(day).get()).data() ?? {}
const alert = async (id: string) => (await db.collection(ALERTS).doc(id).get()).data()

// ---- 1. Events ------------------------------------------------------------------

console.log('ops: events')
{
  const now = Date.UTC(2026, 0, 5, 10)
  const day = dayOf(now)
  await track(db, 'ev-ana', [{ name: 'session_start' }, { name: 'campaign_table_start', props: { table: 'white_house' } }], 'ios', now)
  await track(db, 'ev-ana', [{ name: 'campaign_table_end', props: { table: 'white_house', result: 'won', place: 1, hands: 40 } }], 'ios', now + H)
  const junk = await track(db, 'ev-ben', [{ name: 'session_start' }, { name: 'bad' }, { name: 'play_seconds', props: { mode: 'campaign', seconds: 99_999 } },
    { name: 'campaign_table_end', props: { table: 'Rome; drop', result: 'won', place: 1, hands: 1 } }], 'steam', now)
  const d = await daily(day)
  check(d.active === 2 && d.active_ios === 1 && d.active_steam === 1, `two players, counted once each, by platform (${d.active}, ios ${d.active_ios}, steam ${d.active_steam})`)
  check(d.new_players === 2 && d.campaign_white_house_starts === 1 && d.campaign_white_house_won === 1 && d.campaign_white_house_hands === 40,
    'new players and the campaign funnel counted')
  check(junk.counted === 2 && d.play_campaign_seconds === 3600, `junk refused (${junk.counted} of 4 counted), play time clamped to an hour (${d.play_campaign_seconds})`)
  // Retention: a player first seen a week ago comes back.
  const back = Date.UTC(2026, 0, 12, 9)
  await track(db, 'ev-ana', [{ name: 'session_start' }], 'ios', back)
  check((await daily(day)).retained_d7 === 1, 'back a week later: counted on the first day (retained_d7)')
  const stats = (await db.collection(STATS).doc('ev-ana').get()).data()!
  check(stats.firstSeen === day && stats.platform_ios === true, 'the player keeps their first day and platforms')
}

// ---- 2. The daily job -------------------------------------------------------------

console.log('ops: daily job')
const D = '2026-01-20'
const at = dayStart(D) + 10 * H
{
  // A rich player, chips passed one way at a private table, a long player.
  await perform(db, 'ops-rich', { kind: 'wallet' }, at)
  await perform(db, 'ops-rich', { kind: 'grant', amount: 10_000_000, ref: 'ops-test' }, at)
  for (const uid of ['ops-dump', 'ops-farm']) await perform(db, uid, { kind: 'wallet' }, at)
  const hands: HandSummary[] = Array.from({ length: 12 }, (_, i) => ({
    hand: `ops-h${i}`, table: 'ops-t', kind: 'private', at: at + i * 60e3, players: ['ops-dump', 'ops-farm'],
    net: { 'ops-dump': -2000, 'ops-farm': 2000 }, showdown: false, timeouts: i === 0 ? 1 : 0, moved: 2000,
  }))
  for (const s of hands) await db.collection(SUMMARIES).doc(s.hand).set(s)
  await db.collection(STATS).doc('ops-long').set({ totalSeconds: HOURS_100 + 5 }, { merge: true })

  const r = await runDaily(db, D, dayStart(D) + 25 * H)
  const d = await daily(D)
  check(r.expected === r.circulation && d.supply?.balanced === true, `the supply balances: circulation ${r.circulation}, minted - burned ${r.expected}`)
  check(d.economy?.issued?.grant === 10_000_000 && d.economy.issued.opening === 6000, `the day's chips issued, by kind (${JSON.stringify(d.economy?.issued)})`)
  check(d.online?.hands === 12 && d.online.privateHands === 12 && d.online.timeouts === 1 && d.online.players === 2, "the day's hands summed up")
  check(d.holdings?.bands?.['5m-plus'] >= 1 && d.holdings.milestones >= 1, 'the bankroll bands and milestones')
  const flag = (await db.collection(FLAGS).doc('transfer:ops-dump__ops-farm').get()).data()
  check(flag?.status === 'open' && flag.from === 'ops-dump' && flag.hands === 12 && flag.privateHands === 12, 'one-way transfers flagged for review, from the right side')
  check(!!(await alert('suspicious-transfer:ops-dump__ops-farm')), 'and put in the review queue')
  check(!!(await alert('milestone-10m:ops-rich')) && !!(await alert('hours-100:ops-long')), 'the 10M and 100-hour milestones raised')
  check((await runDaily(db, D, dayStart(D) + 26 * H)).skipped === true, 'the same day run again: skipped, nothing counted twice')
  let threw = false
  try { await runDaily(db, dayOf(Date.now() + 864e5)) } catch { threw = true }
  check(threw, 'a day that has not ended is refused')
}

// ---- 3. Mail ------------------------------------------------------------------------

console.log('ops: mail')
{
  let mailed: FirebaseFirestore.DocumentData | undefined
  for (let i = 0; i < 20 && !mailed; i++) { mailed = (await db.collection(MAIL).doc('milestone-10m:ops-rich').get()).data(); if (!mailed) await wait(500) }
  check(mailed?.to === 'admin@example.test' && /10,000,000/.test(mailed.message?.subject), `a milestone is mailed once (${mailed?.message?.subject})`)
  await wait(1000)
  check(!(await db.collection(MAIL).doc('hours-100:ops-long').get()).exists, 'a dashboard milestone is not mailed')
}

// ---- 4. The admin calls -------------------------------------------------------------

console.log('ops: admin')
{
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
  const idt = (path: string, body: unknown) => fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/${path}?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }).then((r) => r.json() as Promise<{ idToken: string; localId: string }>)
  const email = `boss-${Date.now()}@example.test`
  const plain = await idt('accounts:signUp', { email, password: 'not-a-real-password', returnSecureToken: true })
  const fn = async (name: string, token: string, data: unknown = {}) => {
    const res = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/${name}`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ data }),
    })
    return { status: res.status, body: (await res.json()) as { result?: any; error?: any } }
  }
  check((await fn('adminDashboard', plain.idToken)).status === 403, 'no admin claim: refused')
  await getAuth().setCustomUserClaims(plain.localId, { admin: true })
  const boss = (await idt('accounts:signInWithPassword', { email, password: 'not-a-real-password', returnSecureToken: true })).idToken
  const dash = await fn('adminDashboard', boss)
  check(dash.status === 200 && dash.body.result.days.some((d: any) => d.day === D) && dash.body.result.openFlags >= 1, 'the dashboard: the days and what is open')
  const p = await fn('adminPlayer', boss, { uid: 'ops-rich' })
  check(p.body.result.account.wallet === 10_002_000 && p.body.result.entries.length === 2, "a player's account and ledger")
  const q = await fn('adminQueue', boss)
  check(q.body.result.alerts.some((a: any) => a.id === 'milestone-10m:ops-rich') && q.body.result.flags.length >= 1, 'the review queue')
  check((await fn('adminResolve', boss, { collection: 'alerts', id: 'milestone-10m:ops-rich', note: '' })).body.result.error === 'bad-request', 'closing an alert needs a note')
  await fn('adminResolve', boss, { collection: 'alerts', id: 'milestone-10m:ops-rich', note: 'Checked: an admin grant in the test.' })
  check((await alert('milestone-10m:ops-rich'))?.status === 'reviewed', 'closed with a note')
  check((await fn('adminAdjust', boss, { uid: 'ops-rich', kind: 'grant', amount: 500 })).body.result.error === 'bad-request', 'an adjustment needs a reason')
  const adj = await fn('adminAdjust', boss, { uid: 'ops-rich', kind: 'correction', amount: 2000, reason: 'test correction' })
  const entry = (await db.collection(LEDGER).where('account', '==', 'ops-rich').where('kind', '==', 'correction').get()).docs[0]?.data() as Entry | undefined
  check(adj.body.result.wallet === 10_000_000 && entry?.to === 'burn' && /^admin-/.test(entry.ref ?? ''), 'a correction is a ledger entry, its ref the admin log entry')
  const logged = (await db.collection(ADMIN_LOG).where('admin', '==', plain.localId).get()).docs.map((d) => d.data().action)
  check(['dashboard', 'player', 'queue', 'resolve', 'adjust'].every((a) => logged.includes(a)), `every call logged (${[...new Set(logged)].join(', ')})`)
  const today = dayOf(Date.now())
  const before = await daily(today)
  const ev = await fn('track', plain.idToken, { events: [{ name: 'session_start' }], platform: 'android' })
  check(ev.body.result?.counted === 1, 'the track function counts a signed-in player\'s event')

  // App Check, monitoring (server/src/appcheck.ts). The emulator decodes a
  // token without checking its signature, so an unsigned one stands in.
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const appCheckToken = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: '1:0:android:emulator' })}.`
  const other = await idt('accounts:signUp', { returnSecureToken: true })
  const checked = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/track`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${other.idToken}`, 'x-firebase-appcheck': appCheckToken },
    body: JSON.stringify({ data: { events: [{ name: 'session_start' }], platform: 'android' } }),
  })
  const after = await daily(today)
  check(checked.status === 200 && after.active_android === (before.active_android ?? 0) + 2 && after.appcheck_android === (before.appcheck_android ?? 0) + 1,
    `App Check monitored: two players today, only the one whose call carried a token counted as checked (${after.appcheck_android} of ${after.active_android})`)
  const steam = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/appCheckSteam`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: { ticket: '14000000a1b2c3d4', kind: 'webapi' } }),
  })
  const minted = (await steam.json()) as { result?: { error?: string } }
  check(steam.status === 200 && minted.result?.error === 'steam-not-configured', `appCheckSteam needs no sign-in, and refuses until Steam is set up (${minted.result?.error})`)
}

// ---- 5. The weekly reconcile ----------------------------------------------------------

console.log('ops: reconcile')
{
  const ref = db.collection(ACCOUNTS).doc('ops-farm')
  const a = (await ref.get()).data() as Account
  await ref.update({ wallet: a.wallet + 1 })
  const found = await runReconcile(db)
  check(found.some((p) => p.includes('ops-farm')) && !!(await alert(`ledger-mismatch:reconcile-${dayOf(Date.now())}`)), 'a tampered wallet is found, and raised as urgent')
  await ref.update({ wallet: a.wallet })
  check((await runReconcile(db)).length === 0, 'put back: the whole book is clean')
}

// ---- 6. Rules ---------------------------------------------------------------------------

console.log('ops: rules')
{
  const env = await initializeTestEnvironment({ projectId: PROJECT, firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') } })
  const me = env.authenticatedContext('ops-rich').firestore()
  for (const path of [`${DAILY}/${D}`, `${ADMIN_LOG}/x`, `${FLAGS}/transfer:ops-dump__ops-farm`, `${MAIL}/milestone-10m:ops-rich`, `${SUMMARIES}/ops-h1`, 'pair_flows/ops-dump__ops-farm', 'metrics/supply', 'active_days/x', `${SAVES}/ops-rich`]) {
    try { await assertFails(getDoc(doc(me, path))); check(true, `a player cannot read ${path.split('/')[0]}`) } catch { check(false, `a player CAN read ${path}`) }
  }
  await env.cleanup()
}

// ---- 7. The campaign save ------------------------------------------------------------------

/** A new anonymous player and their calls, as the game makes them. */
async function player() {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
  const anon = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  }).then((r) => r.json() as Promise<{ idToken: string; localId: string }>)
  const call = async (name: string, data: unknown = {}) => ((await (await fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/${name}`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${anon.idToken}` }, body: JSON.stringify({ data }),
  })).json()) as { result?: any; error?: any })
  return { uid: anon.localId, call }
}

console.log('ops: the campaign save')
{
  const { uid, call } = await player()
  const summary = { name: 'Ada', tablesWon: 2, beaten: 9, hands: 140 }
  const save = (n: number) => JSON.stringify({ version: 1, tables: { white_house: { wins: n } }, characters: {} })
  check((await call('campaignSave', { peek: true })).result?.none === true, 'nothing kept at first')
  const first = (await call('putCampaignSave', { save: save(1), hash: 'a1', summary, base: 0 })).result
  check(typeof first?.at === 'number', `kept (${JSON.stringify(first)})`)
  const peek = (await call('campaignSave', { peek: true })).result
  check(peek?.at === first.at && peek.hash === 'a1' && peek.summary.tablesWon === 2 && peek.save === undefined, 'a peek: when, the hash and the summary, not the save')
  check((await call('campaignSave', {})).result?.save === save(1), 'read back whole')
  const second = (await call('putCampaignSave', { save: save(2), hash: 'a2', summary, base: first.at })).result
  check(second?.at > first.at, 'played on from the copy it last saw: kept')
  const stale = (await call('putCampaignSave', { save: save(3), hash: 'a3', summary, base: first.at })).result
  check(stale?.error === 'conflict' && stale.at === second.at && stale.hash === 'a2', 'another device wrote since: refused, and told what is there')
  check((await call('campaignSave', {})).result?.save === save(2), 'the refused save changed nothing')
  for (const [why, data] of [
    ['too big', { save: JSON.stringify({ version: 1, tables: {}, characters: {}, pad: 'x'.repeat(MAX_SAVE) }), hash: 'b', summary, base: second.at }],
    ['not a save', { save: '[1,2]', hash: 'b', summary, base: second.at }],
    ['a bad summary', { save: save(4), hash: 'b', summary: { ...summary, beaten: -1 }, base: second.at }],
  ] as const) check(!!(await call('putCampaignSave', data)).result?.error, `refused: ${why}`)
  const other = await player()
  check((await other.call('campaignSave', { peek: true })).result?.none === true, 'another account sees only its own')
  check((await db.collection(SAVES).doc(uid).get()).data()?.summary?.name === 'Ada', 'one document per account')
}

// ---- 8. Deleting an account ------------------------------------------------------------

console.log('ops: deleting an account')
{
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
  const anon = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  }).then((r) => r.json() as Promise<{ idToken: string; localId: string }>)
  const call = async (name: string, data: unknown = {}) => ((await (await fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/${name}`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${anon.idToken}` }, body: JSON.stringify({ data }),
  })).json()) as { result?: any; error?: any })
  const uid = anon.localId
  await call('wallet')
  await perform(db, uid, { kind: 'grant', amount: 300_000, ref: 'ops-delete' })
  await call('buy', { item: 'money_bags' })
  await call('track', { events: [{ name: 'session_start' }], platform: 'ios' })
  await call('putCampaignSave', { save: JSON.stringify({ version: 1, tables: {}, characters: {} }), hash: 'd', summary: { name: '', tablesWon: 0, beaten: 0, hands: 0 }, base: 0 })
  const seat = await call('createPrivate', { requestId: 'ops-delete-seat' }) // alone: leaving cashes out at once
  check((await call('deleteAccount', { confirm: 'DELETE' })).result?.error === 'seated', 'refused while seated at a table')
  await call('leave', { tableId: seat.result.tableId, requestId: 'ops-delete-leave' })
  check(!!(await call('deleteAccount', {})).error, 'refused without the confirmation word')
  const del = await call('deleteAccount', { confirm: 'DELETE' })
  const a = (await db.collection(ACCOUNTS).doc(uid).get()).data() as Account
  const closure = (await db.collection(LEDGER).doc(`closure:${uid}`).get()).data() as Entry | undefined
  check(del.result?.deleted === true && a.wallet === 0 && !a.owned && !!a.closedAt && closure?.amount === 52_000 && closure.to === 'burn',
    `deleted: the 52,000 chips burned, the figure gone, a tombstone left (${JSON.stringify(del.result)})`)
  check(!(await db.collection(STATS).doc(uid).get()).exists && (await db.collection('active_days').where('uid', '==', uid).get()).empty, 'their counters and days are gone')
  check(!(await db.collection(SAVES).doc(uid).get()).exists, 'their campaign save is gone')
  let gone = false
  try { await getAuth().getUser(uid) } catch { gone = true }
  check(gone, 'the sign-in is deleted')
  check((await perform(db, uid, { kind: 'buyin', table: 'x', amount: 2000, requestId: 'late' })).error === 'closed', 'the tombstone refuses everything after')
}

// The book, last of all.
{
  const accounts = (await db.collection(ACCOUNTS).get()).docs.map((d) => d.data() as Account)
  const log = (await db.collection(LEDGER).get()).docs.map((d) => d.data() as Entry)
  const problems = reconcile(accounts, log)
  check(!problems.length, `${accounts.length} accounts, ${log.length} entries: ${problems.length ? problems.slice(0, 3).join('; ') : 'clean'}`)
}

if (failures) { console.error(`ops checks FAILED (${failures})`); process.exit(1) }
console.log('ops checks passed')

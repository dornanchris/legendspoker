/**
 * Events from the game, through our own backend on every platform (Firebase
 * Analytics has no desktop Electron build). Counted as they arrive, never
 * stored one by one: each call adds to the day's counters
 * (`daily_metrics/<day>`) and the player's own (`player_stats/<uid>`), so
 * no job ever has to scan raw events.
 *
 * - Daily active players: the first event a player sends on a day creates
 *   `active_days/<day>__<uid>`; only that creation counts them (and their
 *   platform) once.
 * - Retention: on that first event of a day, a player first seen 1, 7 or 30
 *   days earlier adds one to their first day's `retained.d1|d7|d30`.
 * - App Check (appcheck.ts): on that first event of a day, a player whose
 *   call carried a valid App Check token adds to `appcheck` and
 *   `appcheck_<platform>`. Against `active_<platform>`, the share of the
 *   day's players the server could still serve once it enforces.
 * - Play time: `play_seconds` events, each clamped to an hour. Online time
 *   is ALSO counted by the server from real hands (`activeSeconds`), which
 *   is the figure any reward must use.
 *
 * Counters on one shared daily document hold to roughly one write a second
 * sustained; shard them when daily players reach the thousands.
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore'
import { platformOf } from './catalog'
import { type ClientEvent, MAX_PLAY_SECONDS, RETENTION_DAYS, cleanEvent, dayOf, daysBetween } from './metrics'
import { STATS } from './tables'

export const DAILY = 'daily_metrics'
export const ACTIVE = 'active_days'
/** Events one call may carry; the rest are dropped. */
export const MAX_EVENTS = 50

const inc = (n = 1) => FieldValue.increment(n)

/** `appChecked`: the call carried a valid App Check token (index.ts, `req.app`). */
export async function track(db: Firestore, uid: string, raw: unknown, platformRaw: unknown, now = Date.now(), appChecked = false): Promise<{ counted: number }> {
  const events = (Array.isArray(raw) ? raw : []).slice(0, MAX_EVENTS).map(cleanEvent).filter((e): e is ClientEvent => !!e)
  const platform = platformOf(platformRaw)
  const day = dayOf(now)
  const daily: Record<string, unknown> = { day }
  const mine: Record<string, unknown> = { lastSeen: now }
  const add = (o: Record<string, unknown>, k: string, n = 1) => { o[k] = inc(n) }

  for (const e of events) {
    add(daily, `ev_${e.name}`)
    const p = e.props
    switch (e.name) {
      case 'session_start': add(daily, `sessions_${platform}`); break
      case 'campaign_table_start': add(daily, `campaign_${p.table}_starts`); add(mine, 'campaignStarts'); break
      case 'campaign_table_end':
        add(daily, `campaign_${p.table}_${p.result}`)
        add(daily, `campaign_${p.table}_hands`, Number(p.hands))
        break
      case 'campaign_complete': add(daily, 'campaign_completions'); mine.campaignCompletedAt ??= now; break
      case 'play_seconds': {
        const s = Math.min(Number(p.seconds), MAX_PLAY_SECONDS)
        add(daily, `play_${p.mode}_seconds`, s)
        if (p.mode === 'campaign') { add(mine, 'campaignSeconds', s); add(mine, 'totalSeconds', s) }
        break
      }
      case 'online_queue':
        add(daily, `queue_${p.outcome}`)
        if (p.outcome === 'seated') add(daily, 'queue_wait_ms', Math.min(Number(p.waitMs), 3_600_000))
        break
    }
  }

  // The first word from this player today: count them, and their return.
  const statsRef = db.collection(STATS).doc(uid)
  let first = false
  try {
    await db.collection(ACTIVE).doc(`${day}__${uid}`).create({ day, uid, platform, at: now })
    first = true
  } catch (e: any) {
    if (e?.code !== 6 && !/already exists/i.test(String(e?.message))) throw e // 6: ALREADY_EXISTS
  }
  const batch = db.batch()
  if (first) {
    add(daily, 'active')
    add(daily, `active_${platform}`)
    if (appChecked) { add(daily, 'appcheck'); add(daily, `appcheck_${platform}`) }
    const stats = (await statsRef.get()).data() as { firstSeen?: string } | undefined
    if (!stats?.firstSeen) {
      mine.firstSeen = day
      add(daily, 'new_players')
      add(daily, `new_${platform}`)
    } else {
      const n = daysBetween(stats.firstSeen, day)
      if ((RETENTION_DAYS as readonly number[]).includes(n)) batch.set(db.collection(DAILY).doc(stats.firstSeen), { [`retained_d${n}`]: inc() }, { merge: true })
    }
    mine[`platform_${platform}`] = true
  }
  if (mine.campaignCompletedAt !== undefined) {
    // Kept only the first time: read before overwriting.
    const had = (await statsRef.get()).data()?.campaignCompletedAt
    if (had) delete mine.campaignCompletedAt
  }
  batch.set(db.collection(DAILY).doc(day), daily, { merge: true })
  batch.set(statsRef, mine, { merge: true })
  await batch.commit()
  return { counted: events.length }
}

/**
 * Anonymous play statistics, sent to the game's own server
 * (server/src/telemetry.ts) on every platform: which tables are tried and
 * how they end, time played, how online seating went. Never cards, never
 * names, never anything a player typed. The server only counts them, and
 * nothing about chips or rewards depends on them.
 *
 * Off when the player turns "Share play statistics" off in Settings, and
 * until the game has a real Firebase project (in development, add
 * ?telemetry to the address to send them to the emulators). Events wait in
 * localStorage while offline and go out in small batches.
 */
import { REAL_PROJECT } from './config'
import type { EventName } from '../../server/src/metrics'
import * as store from '../store.js'

type Pending = { name: EventName; props: Record<string, string | number> }
const KEY = 'legends.telemetry'
const MAX_QUEUE = 200

function load(): Pending[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Pending[] } catch { return [] }
}
let queue: Pending[] = load()
let timer: ReturnType<typeof setTimeout> | null = null
let flushing = false

export function enabled(): boolean {
  if (store.get().settings.shareStats === false) return false
  return REAL_PROJECT !== null || new URLSearchParams(location.search).has('telemetry')
}

function keep() {
  try { localStorage.setItem(KEY, JSON.stringify(queue.slice(-MAX_QUEUE))) } catch { /* full or private mode: drop */ }
}

/** Note an event; it goes out within a few seconds, or when the game is next online. */
export function track(name: EventName, props: Record<string, string | number> = {}): void {
  if (!enabled()) return
  queue.push({ name, props })
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE)
  keep()
  timer ??= setTimeout(() => { timer = null; void flush() }, 4000)
}

/** Play time, in pieces the server accepts (an hour each at most). */
export function playSeconds(mode: 'campaign' | 'online', seconds: number): void {
  for (let left = Math.round(seconds); left > 0; left -= 3600) track('play_seconds', { mode, seconds: Math.min(left, 3600) })
}

export async function flush(): Promise<void> {
  if (flushing || !queue.length || !enabled()) return
  flushing = true
  const batch = queue.slice(0, 50)
  try {
    const { connect } = await import('./net')
    await (await connect()).track(batch)
    queue = queue.slice(batch.length)
    keep()
  } catch {
    // Offline or the server is away: they wait for the next try.
  } finally {
    flushing = false
  }
  if (queue.length) timer ??= setTimeout(() => { timer = null; void flush() }, 30_000)
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flush() })
}

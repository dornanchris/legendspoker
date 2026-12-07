/**
 * THE SOUND LAYER: cards and chips, and the voices.
 *
 * The table's sounds are SYNTHESISED, all but the shuffle, which is RECORDED
 * where art-tools/voice made it (web/voice/table/shuffle.*: a take at random,
 * nudged in pitch; the synthesised riffle until it loads, and from disk,
 * where a browser will not fetch). The owner's ear: the other recordings
 * were "too distracting" (RECORDED below). The voices
 * (web/voice/<speaker>/<line>.mp3) play through the same volume.
 *
 * What follows was written for the synthesised sounds:
 *
 * No files. Every sound is built from noise and a few sine partials at the
 * moment it plays, which buys three things on a $0 budget: nothing to
 * license, nothing to load (the game still opens from disk), and variation
 * for free -- BUILD-PLAN §6.2 wants 4-5 variants per sound with pitch jitter
 * or repetition "becomes maddening within ten minutes", and here every chip
 * that lands is a slightly different chip.
 *
 * Recordings can replace any of these later without touching the table: the
 * table only ever asks for a sound by what happened ("chips", "knock"), never
 * for a file.
 *
 * Presentation side only. Draws from Math.random, never the game RNG.
 */

import CLIPS from './voice/index.json'

type Ctx = AudioContext

let ctx: Ctx | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
let volume = 0.8

const jitter = (v: number, by: number) => v * (1 + (Math.random() * 2 - 1) * by)
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/**
 * Browsers (iOS above all) refuse to play sound until the page has been
 * touched. Called on every tap and key press: the first one creates the
 * context, later ones wake it if the OS suspended it (a phone call, the app
 * going to the background).
 */
export function unlock(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext
    if (!AC) return
    try {
      ctx = new AC() as Ctx
    } catch {
      return
    }
    master = ctx.createGain()
    master.gain.value = volume
    // A limiter at the end of the chain: a shove is a dozen chips landing on
    // top of each other, and summed they would clip.
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -8
    limit.knee.value = 6
    limit.ratio.value = 12
    limit.attack.value = 0.002
    limit.release.value = 0.12
    master.connect(limit).connect(ctx.destination)
    // Said in the console (an app's debug build shows it in the device log):
    // whether the phone is letting the game make sound at all.
    console.info(`[sound] audio ${ctx.state}`)
    ctx.addEventListener('statechange', () => console.info(`[sound] audio ${ctx!.state}`))
    // One second of white noise, read from a random offset each time.
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // The table's recorded sounds: small, and wanted from the first deal.
    for (const keys of Object.values(TAKES)) for (const key of keys) void load(`table/${key}`)
  }
  // iOS has a state of its own, 'interrupted' (a call, the lock screen,
  // another app's sound), and may leave it there: wake anything not running.
  if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {})
}

/** 0 is silent. From settings; takes effect at once. */
export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v))
  if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.02)
}

// ------------------------------------------------------------------ recordings

/** Every clip art-tools/voice made: speaker -> line key -> its length in ms (web/voice/index.json). */
const INDEX = CLIPS as Record<string, Record<string, number>>
const TABLE = INDEX.table ?? {}
/**
 * Which recorded table sounds play: only the shuffle (the owner, 6 December
 * 2026: "I actually prefer most of the old sound effects, apart from the
 * shuffle. The new ones are too distracting"). The rest are made (sounds.json,
 * web/voice/table/) but not loaded, and the synthesised ones play.
 */
const RECORDED = /^shuffle\./
/** The takes of each recorded table sound by kind: shuffle -> ['shuffle.0', ...]. */
const TAKES: Record<string, string[]> = {}
for (const key of Object.keys(TABLE)) if (RECORDED.test(key)) (TAKES[key.split('.')[0]] ??= []).push(key)

const loading = new Map<string, Promise<AudioBuffer | null>>()
const loaded = new Map<string, AudioBuffer>()
/** A page opened from disk cannot fetch: then the voices go through <audio> and the table stays synthesised. */
let cannotFetch = typeof location !== 'undefined' && location.protocol === 'file:'

const clipUrl = (path: string) => `voice/${path}.mp3`

function load(path: string): Promise<AudioBuffer | null> {
  let p = loading.get(path)
  if (!p) {
    p = !ctx || cannotFetch ? Promise.resolve(null) : fetch(clipUrl(path))
      // Status 0 is the app's own files: Capacitor serves audio without an
      // HTTP status (a plain URLResponse), and the body is there all the same.
      .then((r) => (r.ok || r.status === 0 ? r.arrayBuffer() : Promise.reject(new Error(`status ${r.status}`))))
      .then((data) => (data.byteLength ? ctx!.decodeAudioData(data) : Promise.reject(new Error('empty'))))
      .then((buf) => { loaded.set(path, buf); return buf })
      .catch((err) => { loading.delete(path); console.warn(`[sound] ${path} did not load: ${err}`); return null })
    loading.set(path, p)
  }
  return p
}

function playBuffer(c: Ctx, buf: AudioBuffer, when: number, gain: number, rate = 1): AudioBufferSourceNode {
  const src = c.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = rate
  const g = c.createGain()
  g.gain.value = gain
  src.connect(g).connect(master!)
  src.start(when)
  return src
}

/** A recorded take of a table sound, if one has loaded: true when it played. */
function take(kind: string, c: Ctx, when: number, gain: number): boolean {
  const ready = (TAKES[kind] ?? []).map((k) => loaded.get(`table/${k}`)).filter((b): b is AudioBuffer => !!b)
  if (!ready.length) return false
  playBuffer(c, ready[Math.floor(Math.random() * ready.length)], when, gain, jitter(1, 0.04))
  return true
}

/** How long a line's clip is (ms), 0 if it has none. `speaker` as the clips name him (a second look by the one he is a look of). */
export function clipMs(speaker: string, key: string): number {
  return INDEX[speaker]?.[key] ?? 0
}

/**
 * How much a clip may interrupt: a story line cuts off anything; a
 * character's own callout cuts off a plain word ("I call.") but never a
 * line; a plain word cuts off nothing (the table does not even show it while
 * someone is speaking: busy()).
 */
export const SAY = { word: 0, callout: 1, line: 2 } as const
export type SayRank = typeof SAY[keyof typeof SAY]

/** The line being spoken: one voice at a time. Set as soon as it is asked for, cleared when it ends. */
let speaking: { src?: AudioBufferSourceNode; el?: HTMLAudioElement; rank: SayRank } | null = null
let lineToken = 0
/** Said once in the console: a line was ready but the audio was not. */
let heldSaid = false

/**
 * Say a line in its recorded voice, if it has one: returns the clip's length
 * (ms), 0 if there is none. Never sped up: fast-forward cuts it (hush).
 * It cuts off a voice still speaking only if it outranks it (SAY); else it
 * goes unsaid, and its bubble shows on its own.
 */
export function say(speaker: string, key: string, rank: SayRank = SAY.line): number {
  const ms = clipMs(speaker, key)
  if (!ms) return 0
  if (speaking && rank < SAY.line && speaking.rank >= rank) return ms
  hush()
  if (!ctx || volume === 0) return ms
  const token = ++lineToken
  const path = `${speaker}/${key}`
  const now: { rank: SayRank } = { rank }
  speaking = now
  const done = () => { if (speaking === now) speaking = null }
  if (cannotFetch) {
    const el = new Audio(clipUrl(path))
    el.volume = volume
    Object.assign(now, { el })
    el.onended = done
    void el.play().catch(done)
    return ms
  }
  void load(path).then((buf) => {
    const c = live()
    if (buf && !c && !heldSaid) {
      heldSaid = true
      console.info(`[sound] ${path} not played: audio ${ctx?.state}${document.hidden ? ', page hidden' : ''}`)
    }
    if (!buf || !c || token !== lineToken) return done()
    console.info(`[sound] said ${path}`)
    const src = playBuffer(c, buf, c.currentTime, 1)
    Object.assign(now, { src })
    src.onended = done
  })
  return ms
}

/** Sound is on and unlocked: a voice asked for now would be heard. */
export function audible(): boolean {
  return !!ctx && volume > 0
}

/** Someone is speaking (or about to: the clip is loading). */
export function busy(): boolean {
  return !!speaking
}

/** Stop the line being spoken (fast-forward, leaving the table). */
export function hush(): void {
  lineToken++
  if (!speaking) return
  try { speaking.src?.stop() } catch {}
  speaking.el?.pause()
  speaking = null
}

/** Load a speaker's clips ahead (a table's cast, as it sits down), so the first word is not late. */
export function preload(speaker: string, kinds: (key: string) => boolean = () => true): void {
  if (!ctx || cannotFetch) return
  for (const key of Object.keys(INDEX[speaker] ?? {})) if (kinds(key)) void load(`${speaker}/${key}`)
}

/** The context, if sound can play right now. */
function live(): Ctx | null {
  if (!ctx || !master || !noise || volume === 0 || ctx.state !== 'running') return null
  if (typeof document !== 'undefined' && document.hidden) return null
  return ctx
}

// ------------------------------------------------------------------ voices

type NoiseOpts = {
  filter: BiquadFilterType
  freq: number
  q?: number
  /** Sweep the filter to this frequency over the sound's length. */
  to?: number
  gain: number
  attack?: number
  decay: number
}

/** A burst of filtered noise: the paper-and-felt half of every sound here. */
function hiss(c: Ctx, at: number, o: NoiseOpts): void {
  const src = c.createBufferSource()
  src.buffer = noise
  const f = c.createBiquadFilter()
  f.type = o.filter
  f.frequency.setValueAtTime(o.freq, at)
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + (o.attack ?? 0.002) + o.decay)
  f.Q.value = o.q ?? 0.8
  const g = c.createGain()
  const attack = o.attack ?? 0.002
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(o.gain, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + o.decay)
  src.connect(f).connect(g).connect(master!)
  const len = attack + o.decay + 0.02
  src.start(at, Math.random() * (1 - len), len)
}

/** A decaying sine: the ring of clay, the thump of a knuckle. */
function ring(c: Ctx, at: number, freq: number, gain: number, decay: number, drop = 1): void {
  const o = c.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(freq, at)
  if (drop !== 1) o.frequency.exponentialRampToValueAtTime(freq * drop, at + decay)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(gain, at + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
  o.connect(g).connect(master!)
  o.start(at)
  o.stop(at + decay + 0.02)
}

/** One clay chip landing on another: a click, then a short dull ring. */
function clack(c: Ctx, at: number, gain: number): void {
  const f0 = rand(2100, 3300)
  hiss(c, at, { filter: 'highpass', freq: 3200, gain: gain * 0.55, decay: 0.012 })
  ring(c, at, f0, gain * 0.32, rand(0.025, 0.045))
  ring(c, at, f0 * rand(1.52, 1.68), gain * 0.18, rand(0.015, 0.03))
  ring(c, at, f0 * rand(2.3, 2.6), gain * 0.08, 0.012)
}

// ------------------------------------------------------------------ sounds

/** Seconds from now. Every sound takes one, so a sound can land with its animation. */
const at = (c: Ctx, inSec: number) => c.currentTime + Math.max(0, inSec)

/** One card skimmed across the felt. */
export function deal(inSec = 0): void {
  const c = live()
  if (!c) return
  if (take('deal', c, at(c, inSec), 0.45)) return
  const t = at(c, inSec)
  hiss(c, t, { filter: 'bandpass', freq: jitter(2600, 0.2), to: jitter(4200, 0.15), q: 0.9, gain: 0.32, attack: 0.008, decay: jitter(0.07, 0.25) })
  hiss(c, t + 0.07, { filter: 'lowpass', freq: 900, gain: 0.18, decay: 0.03 })
}

/** A card turned face up: a snap. */
export function flip(inSec = 0): void {
  const c = live()
  if (!c) return
  if (take('flip', c, at(c, inSec), 0.5)) return
  const t = at(c, inSec)
  hiss(c, t, { filter: 'highpass', freq: jitter(2400, 0.15), gain: 0.3, decay: 0.014 })
  hiss(c, t + 0.028, { filter: 'bandpass', freq: jitter(1500, 0.2), q: 1.4, gain: 0.34, decay: jitter(0.05, 0.2) })
}

/** The riffle before a deal: a burst of cards falling together, then the bridge. */
export function shuffle(inSec = 0): void {
  const c = live()
  if (!c) return
  if (take('shuffle', c, at(c, inSec), 0.6)) return
  const t = at(c, inSec)
  const riffle = 0.42
  const n = 30
  for (let i = 0; i < n; i++) {
    const x = i / n
    const when = t + riffle * x + rand(-0.004, 0.004)
    const swell = Math.sin(Math.PI * Math.min(1, x * 1.15)) * 0.8 + 0.2
    hiss(c, when, { filter: 'bandpass', freq: rand(2400, 5200), q: 1.2, gain: 0.2 * swell, decay: rand(0.006, 0.014) })
  }
  hiss(c, t + riffle + 0.05, { filter: 'bandpass', freq: 1400, to: 3200, q: 0.7, gain: 0.16, attack: 0.05, decay: 0.2 })
}

/** The bet slider moving on a notch: one light chip tick. */
export function tick(inSec = 0): void {
  const c = live()
  if (!c) return
  clack(c, at(c, inSec), rand(0.22, 0.34))
}

/**
 * Chips hitting the felt. `n` is how many: the table scales it with the size
 * of the bet, so a min-raise ticks and a shove pours.
 */
export function chips(n: number, inSec = 0): void {
  const c = live()
  if (!c) return
  const count = Math.max(1, Math.min(14, Math.round(n)))
  let t = at(c, inSec)
  for (let i = 0; i < count; i++) {
    clack(c, t, rand(0.55, 1) * (i === 0 ? 1 : 0.8))
    // A handful of chips lands as a cascade, not a metronome.
    t += rand(0.018, 0.05) * (count > 6 ? 0.7 : 1)
  }
}

/** A check: two knuckle raps on the rail. */
export function knock(inSec = 0): void {
  const c = live()
  if (!c) return
  if (take('knock', c, at(c, inSec), 0.8)) return
  const t = at(c, inSec)
  const gap = rand(0.1, 0.13)
  for (const [dt, g] of [[0, 1], [gap, 0.75]] as const) {
    ring(c, t + dt, jitter(165, 0.08), 0.55 * g, 0.09, 0.55)
    hiss(c, t + dt, { filter: 'lowpass', freq: 1100, gain: 0.3 * g, decay: 0.025 })
  }
}

/** Cards slid back to the dealer, face down. */
export function muck(inSec = 0): void {
  const c = live()
  if (!c) return
  if (take('muck', c, at(c, inSec), 0.7)) return
  const t = at(c, inSec)
  hiss(c, t, { filter: 'bandpass', freq: jitter(2400, 0.15), to: 800, q: 0.6, gain: 0.2, attack: 0.03, decay: jitter(0.16, 0.2) })
}

/** Bets raked into the middle at the end of a street. */
export function sweep(n: number, inSec = 0): void {
  const c = live()
  if (!c) return
  const t = at(c, inSec)
  hiss(c, t, { filter: 'bandpass', freq: 1300, to: 2600, q: 0.7, gain: 0.14, attack: 0.04, decay: 0.22 })
  chips(Math.min(6, 2 + n), inSec + 0.2)
}

/** Your turn. Soft and low: the room is waiting on you, not alarmed. */
export function yourTurn(inSec = 0): void {
  const c = live()
  if (!c) return
  const t = at(c, inSec)
  ring(c, t, 392, 0.09, 0.9)
  ring(c, t, 784, 0.03, 0.5)
  ring(c, t + 0.11, 587.3, 0.07, 0.8)
}

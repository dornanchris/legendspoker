import { Puppet, type LoadedIk } from './puppet.js'
import { IkChain } from './ik.js'
import { type Channel, sample, swapAt, EASE } from './clip.js'
import { Face } from './face.js'
import { loadRig, picSize } from './rig.js'
import { accentFor } from './accent.js'
import type { CastEntry } from './cast.js'
import type { ClipData } from './clip.js'

/**
 * A puppet with its face and its clips, run on a clock: the piece a screen
 * owns. The table screen will hold one per seat; the preview holds one.
 *
 * Clips play on their own track per body part, so a check can play while he
 * talks and blinks: each frame the pose is rebuilt from rest, then the face
 * and every playing clip add to it.
 */

/** After a clip's hold (ClipData.hold), the rest of it plays this many times faster: the pose snaps back. */
export const SNAP = 3
/** A held pose played briskly is held this long (s). */
export const BRISK = 0.5
/**
 * A held gesture (a clip with ClipData.hold: a tell, an idle, a fidget) is
 * eased into at `enter` times its speed and held `hold` times its baked hold
 * (2.5 s, tell_hold.py): about 4 s. The owner, 9 December 2026: at the speed
 * the figures moved, a tell was very hard to pick up. Every held clip alike,
 * never the tells alone, or the length would be the tell (rule 2); a brisk act
 * keeps its pace. Presentation only.
 */
export const GESTURE = { enter: 0.6, hold: 1.6 }

/** `held`: seconds spent so far in the clip's hold (ClipData.hold). */
/** `holdFor`: how long its held pose is held (s): the clip's own hold x GESTURE.hold, or BRISK. */
/** `enter`: how fast the clip plays until its held pose (GESTURE.enter, or 1 played briskly). */
type Playing = { name: string; clip: ClipData; t: number; loop: boolean; held: number; holdFor: number; enter: number }

/**
 * A clip cut short, handing back to rest (IK puppets only): what it had added
 * to the bones and the chains when it stopped, faded out over `dur` on the
 * presentation clock, its hand kept until the chain is back. So a check cut by
 * the next action never snaps to rest first.
 */
type Release = {
  t: number
  dur: number
  bones: [string, string, number][]
  ik: [string, number, number, number, string | null][]
}

/**
 * IK arms are on (the owner's pick, from Washington's test): a puppet with IK
 * chains plays `<clip>_ik` in place of `<clip>` where it has one; the name the
 * game asks for is unchanged. `?ik=0` (or localStorage legends-poker/ik = 0)
 * turns them off, to compare with the old clips.
 */
export function ikEnabled(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('ik')
    if (q !== null) return q !== '0'
    return localStorage.getItem('legends-poker/ik') !== '0'
  } catch {
    return true
  }
}

export class PuppetPlayer {
  readonly face: Face
  readonly puppet: Puppet
  speed = 1
  /** Pause clips and hold their time (for scrubbing); the face runs on. */
  hold = false
  private playing: Playing[] = []
  /** Whether last frame's pose showed the head the mouth is drawn on. */
  private mouthSeen = true
  private releases: Release[] = []
  /** Clips stand in for their `_ik` versions (an IK puppet, with the prototype on). */
  useIk = false

  private constructor(readonly entry: CastEntry, puppet: Puppet) {
    this.puppet = puppet
    this.face = new Face(entry.anim.face)
  }

  /** `small`: the half-size images, for the table (the bench keeps the full ones for its close-ups). */
  static async load(entry: CastEntry, small = false, ik = ikEnabled(), accent?: string): Promise<PuppetPlayer> {
    const tint = accentFor(accent, entry.anim.accent?.masks)          // the player's colour (the Stranger)
    const rig = small
      ? await loadRig(entry.rig, entry.base + 'half/', { up: 2, table: false, accent: tint })
      : await loadRig(entry.rig, entry.base, { accent: tint })
    let loaded: LoadedIk | null = null
    if (ik && entry.ik) {
      const base = entry.base + (small ? 'half/' : '')
      const images = new Map<string, HTMLImageElement>()
      const imgs = entry.ik.chains.flatMap((c) => [c.parts.upper.img, c.parts.fore.img, ...(c.parts.under ? [c.parts.under.img] : []), ...Object.values(c.parts.hands).map((h) => h.img)])
      await Promise.all(imgs.map((src) => new Promise<void>((ok, fail) => {
        const im = new Image()
        im.onload = () => ok()
        im.onerror = () => fail(new Error(`ik image not found: ${base}${src}`))
        im.src = base + src
        images.set(src, im)
      })))
      loaded = { chains: entry.ik.chains.map((c) => new IkChain(c)), images, up: small ? 2 : 1 }
    }
    const pl = new PuppetPlayer(entry, new Puppet(rig, loaded))
    pl.useIk = !!loaded
    return pl
  }

  /** The clip played for a name: its `_ik` version on an IK puppet. */
  private resolve(name: string): string {
    return this.useIk && `${name}_ik` in this.entry.anim.clips ? `${name}_ik` : name
  }

  /** Every image this puppet holds, as decoded RGBA bytes (width x height x 4): the cost in memory. */
  decodedBytes(): number {
    const ims = [...this.puppet.rig.images.values(), ...(this.puppet.ik?.images.values() ?? [])]
    return ims.reduce((n, im) => n + picSize(im)[0] * picSize(im)[1] * 4, 0)
  }

  /**
   * The clip swaps out the head the mouth is drawn on (a talking gesture
   * drawn as a whole figure, with its own still head): played beside a line,
   * the line would be spoken by a face that cannot move.
   */
  hidesMouth(name: string): boolean {
    const clip = this.entry.anim.clips[this.resolve(name)]
    const on = this.puppet.mouthOn
    return !!clip && !!on && (clip.swaps?.[on[0]] ?? []).some(([, state]) => state !== null && state !== on[1])
  }

  has(name: string): boolean {
    return this.resolve(name) in this.entry.anim.clips
  }

  /** How long the clip played for a name lasts (seconds), or 0 without one. */
  duration(name: string): number {
    const clip = this.entry.anim.clips[this.resolve(name)]
    if (!clip) return 0
    const hold = clip.hold
    return hold ? hold[0] / GESTURE.enter + hold[1] * GESTURE.hold + (clip.duration - hold[0]) / (clip.snap ?? SNAP) : clip.duration
  }

  /** The clip played for a name holds a pose (a gesture to read: ClipData.hold). */
  holds(name: string): boolean {
    return !!this.entry.anim.clips[this.resolve(name)]?.hold
  }

  get clipNames(): string[] {
    return Object.keys(this.entry.anim.clips)
  }

  /**
   * Start a clip from its beginning (a clip already playing restarts).
   * `brisk`: its held pose is held only BRISK seconds (an act in place of a
   * poker action, which must not keep the table waiting).
   */
  play(name: string, loop = false, brisk = false): void {
    const clip = this.entry.anim.clips[this.resolve(name)]
    if (!clip) throw new Error(`no clip "${name}"`)
    this.release(this.playing.filter((p) => p.name === name))
    this.playing = this.playing.filter((p) => p.name !== name)
    const hold = clip.hold?.[1] ?? 0
    this.playing.push({
      name, clip, t: 0, loop, held: 0,
      holdFor: brisk ? Math.min(hold, BRISK) : hold * GESTURE.hold,
      enter: brisk || !clip.hold ? 1 : GESTURE.enter,
    })
  }

  stop(name?: string): void {
    this.release(this.playing.filter((p) => !name || p.name === name))
    this.playing = name ? this.playing.filter((p) => p.name !== name) : []
  }

  /**
   * Clips cut short hand back to rest instead of snapping there (IK puppets
   * only; every other puppet keeps its old, exact behaviour).
   */
  private release(cut: Playing[]): void {
    // a scrubbed (held) clip has nowhere to hand back from: the bench seeks, it does not play
    if (!this.puppet.ik || this.hold) return
    for (const p of cut) {
      if (p.t <= 0 || p.t >= p.clip.duration) continue
      const bones: Release['bones'] = []
      for (const [bone, chans] of Object.entries(p.clip.tracks)) {
        for (const [ch, keys] of Object.entries(chans)) bones.push([bone, ch, sample(keys!, p.t)])
      }
      const ik: Release['ik'] = []
      for (const [chain, chans] of Object.entries(p.clip.ik ?? {})) {
        const v = (c: 'x' | 'y' | 'rot') => (chans[c] ? sample(chans[c]!, p.t) : 0)
        const sw = p.clip.ikSwaps?.[chain]
        ik.push([chain, v('x'), v('y'), v('rot'), sw ? swapAt(sw, p.t) : null])
      }
      if (bones.length || ik.length) this.releases.push({ t: 0, dur: p.clip.release ?? 0.15, bones, ik })
    }
  }

  /** Where a clip is, or -1 when it is not playing. */
  timeOf(name: string): number {
    return this.playing.find((p) => p.name === name)?.t ?? -1
  }

  /** Put a clip at a time and hold it there (scrubbing). */
  seek(name: string, t: number): void {
    if (!this.playing.some((p) => p.name === name)) this.play(name)
    const p = this.playing.find((q) => q.name === name)!
    p.t = Math.max(0, Math.min(t, p.clip.duration))
    this.hold = true
    this.releases = []
  }

  setLoop(name: string, loop: boolean): void {
    const p = this.playing.find((q) => q.name === name)
    if (p) p.loop = loop
  }

  update(dt: number): void {
    this.face.heldBack = !this.mouthSeen
    this.face.update(dt)
    if (!this.hold) {
      for (const p of this.playing) {
        let adv = dt * this.speed
        const hold = p.clip.hold
        if (hold && p.held < p.holdFor) {
          // ease into the held pose...
          if (p.t < hold[0]) {
            const need = (hold[0] - p.t) / p.enter
            if (adv < need) { p.t += adv * p.enter; adv = 0 } else { p.t = hold[0]; adv -= need }
          }
          // ...then stay there until the hold is spent
          if (adv > 0) {
            const pause = Math.min(adv, p.holdFor - p.held)
            p.held += pause
            adv -= pause
          }
        }
        // the hold spent, the pose snaps back
        if (hold && p.held >= p.holdFor && p.t >= hold[0]) adv *= p.clip.snap ?? SNAP
        p.t += adv
        if (p.t >= p.clip.duration && p.loop) { p.t %= p.clip.duration; p.held = 0 }
      }
      this.playing = this.playing.filter((p) => p.t < p.clip.duration || p.loop)
      for (const r of this.releases) r.t += dt * this.speed
      this.releases = this.releases.filter((r) => r.t < r.dur)
    }
    const pup = this.puppet
    pup.reset()
    this.face.apply(pup)
    for (const p of this.playing) pup.applyClip(p.clip, p.t)
    this.mouthSeen = pup.mouthVisible()
    for (const r of this.releases) {
      const k = 1 - EASE.inOut(Math.min(1, r.t / r.dur))
      for (const [bone, ch, v] of r.bones) pup.add(bone, ch as Channel, v * k)
      for (const [chain, x, y, rot, state] of r.ik) pup.addIk(chain, x * k, y * k, rot * k, state)
    }
  }
}

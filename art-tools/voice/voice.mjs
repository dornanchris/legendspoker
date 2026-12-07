#!/usr/bin/env node
// Voice lines from ElevenLabs: design a voice per character, pick one, voice every line.
// README.md beside this file is the walkthrough. Run from anywhere:
//
//   npm run voice -- design dracula        three previews of the design in voices.json
//   npm run voice -- design all --go       every voice not yet picked (all alone is a dry run)
//   npm run voice -- pick dracula 2        keep preview 2 as Dracula's voice (picked.json)
//   npm run voice -- say dracula "Raise."  try any line in his voice, nothing kept in the game
//   npm run voice -- lines dracula         what WOULD be voiced, and its cost (a dry run)
//   npm run voice -- lines dracula --go    voice it: web/voice/dracula/*.mp3 + manifest.json
//   npm run voice -- redo dracula/raise.1  a new take of one line (keys are in listen.html)
//   npm run voice -- status                every character: designed, picked, lines voiced
//   npm run voice -- retire dracula        every line voiced? then delete his voice on ElevenLabs to free its slot
//   npm run voice -- clone dracula         a retired voice's stand-in, cloned from its own clips, for lines it lacks
//   npm run voice -- drop dracula          delete a stand-in that cannot be used (ElevenLabs asked to verify it)
//   npm run voice -- check                 ffmpeg ready? a test tone through the trim and every fx (free)
//   npm run voice -- page                  rebuild listen.html (done after every command)
//   npm run voice -- index                 rewrite web/voice/index.json, the game's list (done after every lines run)
//
// lines takes: a speaker id, several, or all; --callouts or --dialogue for one kind;
// --limit N to stop after N characters of text. Nothing is spent without --go.
// The key is ELEVENLABS_API_KEY, from the environment or the repo's .env (gitignored).
//
// What is voiced: every callout (data/characters/*.json), the plain words of
// data/basic.json for every character who speaks, and every dialogue line
// (data/dialogue/*.json) with a speaker. Not voiced: stage directions ([...]), lines
// that fill in {name}/{nickname}/{title}/{tell} at play time, mute speakers.
// The mute make no speech, but sounds.json gives a stage direction of theirs a
// sound effect (the hound's growl, the Horseman's horse), made the same way.
// Bracketed directions inside a line are cut from what is spoken. overrides.json can
// give any line different SPOKEN text (v3 audio tags like [laughs] go there, never in
// data/, where they would show in the bubble).
//
// Every clip is hashed from what makes it (text, voice, model, settings): unchanged
// lines are skipped, edited ones redone. The raw clip is kept in raw/ (gitignored), so
// changing a voice's fx, or the finish (defaults.finish: bitrate, trim), re-runs ffmpeg
// and costs nothing. ffmpeg is required to voice lines: every clip is trimmed and
// made mono MP3 (32 kbps by default) for the game.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const DATA = path.join(ROOT, 'data')
const OUT = path.join(ROOT, 'web', 'voice')
const RAW = path.join(HERE, 'raw')
const PREVIEWS = path.join(HERE, 'previews')
const PICKED = path.join(HERE, 'picked.json')
const OVERRIDES = path.join(HERE, 'overrides.json')
const MANIFEST = path.join(OUT, 'manifest.json')
const INDEX = path.join(OUT, 'index.json') // what the game imports: speaker -> line key -> the clip's length (ms)
const API = process.env.ELEVENLABS_API_BASE ?? 'https://api.elevenlabs.io' // the base can point at a mock for testing

const readJson = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback)
const SOUNDS = readJson(path.join(HERE, 'sounds.json'), {})
const SFX = { model_id: 'eleven_text_to_sound_v2', prompt_influence: 0.5, seconds: 2, quality: '', ...(SOUNDS._settings ?? {}) }
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n') }
const hash = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 10)
const die = (msg) => { console.error(msg); process.exit(1) }

const CONFIG = readJson(path.join(HERE, 'voices.json'))
const DEF = CONFIG.defaults

// ------------------------------------------------------------------ the lines

const STAGE = /^\s*\[[^\]]*\]\s*$/
const BASIC = readJson(path.join(DATA, 'basic.json'), {})
const FILLED = /\{(name|nickname|title|tell)\}/

/** What is said aloud: bracketed directions cut, whitespace tidied. '' if nothing. */
function spoken(text) {
  if (STAGE.test(text)) return ''
  return text.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').replace(/\s([,.;:!?])/g, '$1').trim()
}

/** Every line in the game a voice could say: { speaker, key, text, kind, skip? }. */
function allLines() {
  const lines = []
  const characters = {}
  for (const f of fs.readdirSync(path.join(DATA, 'characters')).sort()) {
    const c = readJson(path.join(DATA, 'characters', f))
    characters[c.id] = c
    for (const [pool, list] of Object.entries(c.callouts ?? {})) {
      list.forEach((text, i) => lines.push({ speaker: c.id, key: `${pool}.${i}`, text, kind: 'callouts' }))
    }
    // The plain words ("I call."), for whoever speaks when they act: not one whose own words are all gestures.
    for (const [action, list] of Object.entries(BASIC)) {
      if (action.startsWith('_') || !c.callouts?.[action]?.some((t) => !STAGE.test(t))) continue
      list.forEach((text, i) => lines.push({ speaker: c.id, key: `basic_${action}.${i}`, text, kind: 'callouts' }))
    }
  }
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk)
    if (!o || typeof o !== 'object') return
    if (typeof o.id === 'string' && typeof o.speaker === 'string' && typeof o.text === 'string') {
      const stage = o.type === 'stage_direction'
      if (o.speaker === 'banished') {
        // Said by whoever is shown out: voiced in every voice that can speak.
        for (const id of Object.keys(characters)) {
          lines.push({ speaker: id, key: o.id, text: o.text, kind: 'dialogue', stage })
        }
      } else {
        lines.push({ speaker: o.speaker, key: o.id, text: o.text, kind: 'dialogue', stage })
      }
    }
    for (const v of Object.values(o)) walk(v)
  }
  for (const f of fs.readdirSync(path.join(DATA, 'dialogue')).sort()) walk(readJson(path.join(DATA, 'dialogue', f)))
  // Sounds nobody says (sounds.json's "table": a check's knock, a fold, chips): lines of their own.
  for (const [group, list] of Object.entries(SOUNDS)) {
    if (group.startsWith('_') || characters[group]) continue
    for (const key of Object.keys(list)) lines.push({ speaker: group, key, text: `[${key}]`, kind: 'sounds', stage: true })
  }

  const overrides = readJson(OVERRIDES, {})
  for (const l of lines) {
    const id = `${l.speaker}/${l.key}`
    l.plain = spoken(l.text)
    l.say = typeof overrides[id] === 'string' ? overrides[id] : l.plain
    if (l.stage || !l.say) l.skip = 'stage direction'
    else if (FILLED.test(l.say)) l.skip = 'filled in at play time'
    const fx = SOUNDS[l.speaker]?.[l.key]
    if (fx) {
      const [text, seconds] = Array.isArray(fx) ? fx : [fx, SFX.seconds]
      l.sound = { text: `${text}. ${SFX.quality}`.trim(), seconds }
      l.say = l.sound.text
      delete l.skip
    }
  }
  return { lines, characters }
}

// ------------------------------------------------------------------ voices

/** The design entry a speaker speaks with, following `use`. */
function voiceOf(speaker) {
  let v = CONFIG.voices[speaker]
  let id = speaker
  for (let n = 0; v?.use && n < 4; n++) { id = v.use; v = CONFIG.voices[id] }
  return v ? { id, ...v } : null
}

function pickedId(speaker) {
  const v = voiceOf(speaker)
  return v ? readJson(PICKED, {})[v.id]?.voice_id : undefined
}

/** A retired voice was deleted on ElevenLabs to free its slot (the plan has 30). Its
 *  voice_id stays in picked.json: every clip's hash is made from it, so the clips it
 *  made stay current; only a line that changes needs the voice back (README.md). */
function retired(speaker) {
  const v = voiceOf(speaker)
  return v ? readJson(PICKED, {})[v.id]?.retired : undefined
}

function describe(id) {
  const v = CONFIG.voices[id]
  const text = `${v.description} ${DEF.quality ?? ''}`.trim()
  if (text.length > 1000) die(`${id}: description + quality is ${text.length} characters; the limit is 1000.`)
  if (text.length < 20) die(`${id}: description is too short (20 characters at least).`)
  return text
}

/** What the previews read: the voices.json sample, else the character's own callouts. */
function sampleFor(id, lines) {
  const v = CONFIG.voices[id]
  if (v.sample) return v.sample
  const mine = lines.filter((l) => l.speaker === id && !l.skip)
  const order = ['raise', 'win', 'fold', 'lose', 'check', 'all_in', 'call', 'reraised', 'bet']
  const picked = []
  let len = 0
  for (let round = 0; round < 6 && len < 280; round++) {
    for (const pool of order) {
      const l = mine.find((m) => m.kind === 'callouts' && m.key === `${pool}.${round}`)
      if (l && len < 280) { picked.push(l.plain); len += l.plain.length + 1 }
    }
  }
  for (const l of mine) { if (len >= 160) break; if (l.kind === 'dialogue') { picked.push(l.plain); len += l.plain.length + 1 } }
  const text = picked.join(' ').slice(0, 1000)
  if (text.length < 100) die(`${id}: not enough lines to build a 100-character sample; give it a "sample" in voices.json.`)
  return text
}

// ------------------------------------------------------------------ the API

function apiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY
  const env = path.join(ROOT, '.env')
  if (fs.existsSync(env)) {
    const m = fs.readFileSync(env, 'utf8').match(/^\s*ELEVENLABS_API_KEY\s*=\s*"?([^"\r\n]+)"?/m)
    if (m) return m[1].trim()
  }
  die('No ElevenLabs key. Put ELEVENLABS_API_KEY=... in the repo\'s .env (gitignored) or the environment.')
}

async function call(route, body, { binary = false, soft = false, method = 'POST' } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API + route, {
      method,
      headers: { 'xi-api-key': apiKey(), 'Content-Type': 'application/json', Accept: binary ? 'audio/mpeg' : 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    if (res.ok) return binary ? Buffer.from(await res.arrayBuffer()) : res.json()
    const detail = await res.text()
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const wait = 2000 * 2 ** attempt
      console.warn(`  ${res.status}, retrying in ${wait / 1000}s`)
      await new Promise((r) => setTimeout(r, wait))
      continue
    }
    // soft: a refusal (the safety filter, a bad description) is reported, not fatal, so a batch goes on
    if (soft && res.status >= 400 && res.status < 500) {
      let why = detail
      try { why = JSON.parse(detail).detail?.message ?? detail } catch {}
      return { refused: `${res.status}: ${String(why).slice(0, 300)}` }
    }
    die(`ElevenLabs ${route} failed: ${res.status}\n${detail.slice(0, 800)}`)
  }
}

function settingsFor(speaker) {
  const v = voiceOf(speaker)
  return { ...DEF.settings, ...(v?.settings ?? {}) }
}

async function tts(voiceId, text, speaker) {
  return call(`/v1/text-to-speech/${voiceId}?output_format=${DEF.output_format}`, {
    text,
    model_id: DEF.tts_model,
    voice_settings: settingsFor(speaker),
  }, { binary: true })
}

async function soundEffect({ text, seconds }) {
  return call(`/v1/sound-generation?output_format=${DEF.output_format}`, {
    text,
    duration_seconds: seconds,
    prompt_influence: SFX.prompt_influence,
    model_id: SFX.model_id,
  }, { binary: true })
}

// ------------------------------------------------------------------ finishing

// Every clip the game plays is finished by ffmpeg: the voice's fx, the silence trimmed
// from both ends (ElevenLabs leaves a breath of air around a line, and a callout is
// short), then mono MP3 at FINISH's bitrate. The raw clip stays in raw/ at full
// quality, so changing any of this re-finishes for free.
const FINISH = { bitrate: '32k', sample_rate: 24000, trim_db: -50, keep_ms: 60, ...(DEF.finish ?? {}) }
/**
 * The plain words ("I call.") are cut at their first real pause: a take of two words
 * often trails a breath or a second of room, which kept the voice busy and swallowed
 * the next word said at the table. Part of their finished hash, so a change re-finishes them.
 */
const FIRST_WORDS = { pause_s: 0.3, quiet_db: -35, keep_s: 0.08 }
const firstWordsOnly = (key) => key.startsWith('basic_')
const finalHashOf = (key, rawHash, fx) => hash(firstWordsOnly(key) ? [rawHash, fx ?? '', FINISH, FIRST_WORDS] : [rawHash, fx ?? '', FINISH])
const INSTALL = 'Mac: brew install ffmpeg    Windows: winget install ffmpeg    (then open a new terminal)'

let ffmpegChecked = null
function hasFfmpeg() {
  if (ffmpegChecked === null) ffmpegChecked = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0
  return ffmpegChecked
}
const needFfmpeg = (why) => { if (!hasFfmpeg()) die(`ffmpeg is needed ${why}, and it is not on the PATH.\n  ${INSTALL}`) }

function ffmpeg(args, dest) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' })
  if (r.status !== 0) die(`ffmpeg failed on ${path.basename(dest)}:\n${r.stderr}`)
}

/** `src` as the game plays it: through the voice's fx, the silences trimmed, mono MP3. */
function finish(src, dest, fx, { firstWords = false } = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  if (!hasFfmpeg()) {
    console.warn(`  ffmpeg not found: ${path.basename(dest)} copied as it came (no fx, no trim)`)
    fs.copyFileSync(src, dest)
    return
  }
  let input = src
  const tmp = path.join(os.tmpdir(), `legends-voice-${process.pid}.wav`) // never left in web/voice/
  if (fx) {
    // A pass of its own, so a filter graph with [labels] works as well as a plain chain.
    ffmpeg(['-i', src, ...(fx.includes('[') ? ['-filter_complex', fx] : ['-af', fx]), tmp], dest)
    input = tmp
  }
  const trim = `silenceremove=start_periods=1:start_threshold=${FINISH.trim_db}dB:start_silence=${FINISH.keep_ms / 1000}`
  const out = (af) => ffmpeg(['-i', input, ...af,
    '-ac', '1', '-ar', String(FINISH.sample_rate), '-c:a', 'libmp3lame', '-b:a', FINISH.bitrate, dest], dest)
  out(['-af', `${trim},areverse,${trim},areverse`])
  // A sound quieter than the trim's threshold all through (a soft sniff) is
  // trimmed to nothing: keep it whole instead.
  if (!(probe(dest)?.duration > 0.15)) out([])
  if (input === tmp) fs.rmSync(tmp, { force: true })
  if (firstWords) cutAtFirstPause(dest)
}

/** Keep a clip only up to its first pause (FIRST_WORDS), if anything follows it. */
function cutAtFirstPause(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `silencedetect=noise=${FIRST_WORDS.quiet_db}dB:d=${FIRST_WORDS.pause_s}`, '-f', 'null', '-'], { encoding: 'utf8' })
  const start = Number((r.stderr.match(/silence_start: ([\d.]+)/) ?? [])[1])
  const length = probe(file)?.duration ?? 0
  if (!(start > 0.15) || start + FIRST_WORDS.keep_s >= length) return
  const tmp = path.join(os.tmpdir(), `legends-voice-cut-${process.pid}.mp3`)
  ffmpeg(['-i', file, '-t', (start + FIRST_WORDS.keep_s).toFixed(3), '-c:a', 'libmp3lame', '-b:a', FINISH.bitrate, '-ac', '1', '-ar', String(FINISH.sample_rate), tmp], file)
  fs.renameSync(tmp, file)
}

/** Seconds and kbps of a finished clip, by ffprobe (installed with ffmpeg); null without it. */
function probe(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,bit_rate', '-of', 'csv=p=0', file], { encoding: 'utf8' })
  if (r.status !== 0) return null
  const [duration, rate] = r.stdout.trim().split(',').map(Number)
  return { duration, kbps: Math.round(rate / 1000) }
}

/**
 * web/voice/index.json, bundled into the game: which lines have a clip, and how
 * long each is (the bubble stays up and the mouth moves for that long). The
 * lengths are kept in the manifest as `ms`, measured once by ffprobe.
 */
function writeIndex() {
  const manifest = readJson(MANIFEST, {})
  const index = {}
  let measured = 0
  for (const [speaker, keys] of Object.entries(manifest)) {
    for (const [key, e] of Object.entries(keys)) {
      if (!e.ms) {
        const p = probe(path.join(OUT, e.file))
        if (p?.duration) { e.ms = Math.round(p.duration * 1000); measured++ }
      }
      if (e.ms) (index[speaker] ??= {})[key] = e.ms
    }
  }
  if (measured) writeJson(MANIFEST, manifest)
  writeJson(INDEX, index)
}

/** No ElevenLabs, no credit: a test tone through the trim and every voice's fx. */
function check() {
  needFfmpeg('for the voices')
  const dir = path.join(PREVIEWS, '_check')
  fs.mkdirSync(dir, { recursive: true })
  const tone = path.join(dir, 'tone.wav')
  // Half a second of silence, a second of tone, half a second of silence: two seconds,
  // which the trim should bring down to about one.
  ffmpeg(['-f', 'lavfi', '-t', '0.5', '-i', 'anullsrc=r=44100:cl=mono',
    '-f', 'lavfi', '-i', 'sine=frequency=220:sample_rate=44100:duration=1',
    '-f', 'lavfi', '-t', '0.5', '-i', 'anullsrc=r=44100:cl=mono',
    '-filter_complex', '[0:a][1:a][2:a]concat=n=3:v=0:a=1', tone], tone)
  const voices = [['(plain)', null], ...Object.entries(CONFIG.voices).filter(([, v]) => v.fx).map(([id, v]) => [id, v.fx])]
  let bad = 0
  console.log(`A two-second test tone (a second of it silence), finished as the game's clips are: ${FINISH.bitrate}bps mono.`)
  for (const [id, fx] of voices) {
    const out = path.join(dir, `${id.replace(/\W/g, '')}.mp3`)
    finish(tone, out, fx)
    const p = probe(out)
    const ok = !p || (p.duration > 0.9 && p.duration < 1.6)
    if (!ok) bad++
    console.log(`  ${id.padEnd(14)} ${p ? `${p.duration.toFixed(2)} s, ${p.kbps} kbps` : 'made (no ffprobe to measure it)'}${ok ? '' : '   <- expected about 1 s'}`)
  }
  console.log(bad ? `\n${bad} came out the wrong length: look at the fx or trim_db in voices.json.`
    : `\nffmpeg is ready. The clips are in art-tools/voice/previews/_check/ if you want to hear the fx.`)
}

// ------------------------------------------------------------------ commands

async function design(id, { lines }) {
  const v = CONFIG.voices[id]
  if (!v) die(`No voice called ${id} in voices.json.`)
  if (v.use) die(`${id} speaks with ${v.use}'s voice: design ${v.use} instead.`)
  if (v.mute) die(`${id} is mute.`)
  const text = sampleFor(id, lines)
  console.log(`Designing ${id}...\n  ${describe(id)}\n  reading: "${text.slice(0, 120)}${text.length > 120 ? '...' : ''}"`)
  const res = await call('/v1/text-to-voice/design', {
    voice_description: describe(id),
    model_id: DEF.design_model,
    text,
    ...(v.design ?? {}),
  }, { soft: true })
  if (res.refused) {
    console.log(`  REFUSED by ElevenLabs (${res.refused})`)
    return false
  }
  if (!Array.isArray(res.previews) || !res.previews.length) die(`No previews came back:\n${JSON.stringify(res).slice(0, 600)}`)
  const dir = path.join(PREVIEWS, id)
  fs.mkdirSync(dir, { recursive: true })
  const round = readJson(path.join(dir, 'previews.json'), { rounds: [] })
  const start = round.rounds.reduce((n, r) => n + r.previews.length, 0)
  const kept = res.previews.map((p, i) => {
    const n = start + i + 1
    const file = path.join(dir, `${n}.mp3`)
    fs.writeFileSync(file, Buffer.from(p.audio_base_64, 'base64'))
    if (v.fx && hasFfmpeg()) finish(file, path.join(dir, `${n}.fx.mp3`), v.fx)
    return { n, generated_voice_id: p.generated_voice_id }
  })
  round.rounds.push({ at: new Date().toISOString(), description: describe(id), text, previews: kept })
  writeJson(path.join(dir, 'previews.json'), round)
  console.log(`  previews ${kept.map((k) => k.n).join(', ')} in art-tools/voice/previews/${id}/ (listen.html plays them)`)
  console.log(`  keep one: npm run voice -- pick ${id} <number>`)
  return true
}

async function pick(id, n) {
  const v = CONFIG.voices[id]
  if (!v) die(`No voice called ${id} in voices.json.`)
  const all = readJson(path.join(PREVIEWS, id, 'previews.json'), { rounds: [] }).rounds
  const round = all.find((r) => r.previews.some((p) => p.n === Number(n)))
  if (!round) die(`${id} has no preview ${n}. Run: npm run voice -- design ${id}`)
  const p = round.previews.find((q) => q.n === Number(n))
  const res = await call('/v1/text-to-voice', {
    voice_name: `${id} (LP)`,
    voice_description: round.description,
    generated_voice_id: p.generated_voice_id,
  })
  if (!res.voice_id) die(`No voice_id came back:\n${JSON.stringify(res).slice(0, 600)}`)
  const picked = readJson(PICKED, {})
  picked[id] = { voice_id: res.voice_id, preview: Number(n), at: new Date().toISOString() }
  writeJson(PICKED, picked)
  console.log(`${id} is preview ${n} (voice ${res.voice_id}). Next: npm run voice -- lines ${id}`)
}

async function say(id, text) {
  const voiceId = pickedId(id) ?? die(`${id} has no picked voice yet.`)
  if (retired(id)) die(`${id}'s voice was retired (deleted on ElevenLabs) on ${retired(id).slice(0, 10)}. README.md says how to bring it back.`)
  const v = voiceOf(id)
  const dir = path.join(PREVIEWS, id)
  fs.mkdirSync(dir, { recursive: true })
  const raw = path.join(dir, `say-${Date.now()}.raw.mp3`)
  fs.writeFileSync(raw, await tts(voiceId, text, id))
  const out = raw.replace('.raw.mp3', '.mp3')
  finish(raw, out, v.fx)
  fs.rmSync(raw)
  console.log(`art-tools/voice/previews/${id}/${path.basename(out)}`)
}

async function voiceLines(args, { lines }, onlyKeys = null) {
  const go = args.includes('--go')
  const kind = args.includes('--callouts') ? 'callouts' : args.includes('--dialogue') ? 'dialogue' : null
  const li = args.indexOf('--limit')
  const limit = li >= 0 ? Number(args[li + 1]) : Infinity
  const ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--limit')
  if (!ids.length) die('Which speakers? e.g. npm run voice -- lines dracula   (or: all)')
  const want = ids.includes('all') ? null : new Set(ids)

  const manifest = readJson(MANIFEST, {})
  const plan = []
  const skipped = {}
  const unpicked = new Set()
  const gone = new Set()
  for (const l of lines) {
    if (want && !want.has(l.speaker)) continue
    if (kind && l.kind !== kind) continue
    if (onlyKeys && !onlyKeys.has(`${l.speaker}/${l.key}`)) continue
    const v = voiceOf(l.speaker) ?? (l.sound ? { id: l.speaker, mute: true } : null)
    if (!v) { skipped[`no design for "${l.speaker}"`] = (skipped[`no design for "${l.speaker}"`] ?? 0) + 1; continue }
    if (v.mute && !l.sound) { skipped.mute = (skipped.mute ?? 0) + 1; continue }
    if (l.skip) { skipped[l.skip] = (skipped[l.skip] ?? 0) + 1; continue }
    if (l.sound) {
      const rawHash = hash(['sound', l.sound, SFX.model_id, SFX.prompt_influence, DEF.output_format])
      const finalHash = hash([rawHash, '', FINISH])
      const have = manifest[l.speaker]?.[l.key]
      if (have?.hash === finalHash && fs.existsSync(path.join(OUT, have.file))) continue
      plan.push({ ...l, rawHash, finalHash })
      continue
    }
    const voiceId = pickedId(l.speaker)
    if (!voiceId) { unpicked.add(v.id); continue }
    const rawHash = hash([l.say, voiceId, DEF.tts_model, settingsFor(l.speaker), DEF.output_format])
    const finalHash = finalHashOf(l.key, rawHash, v.fx)
    const have = manifest[l.speaker]?.[l.key]
    if (have?.hash === finalHash && fs.existsSync(path.join(OUT, have.file))) continue
    // A retired voice speaks a line it lacks through its stand-in (clone), if it has one. The
    // hash stays its own voice's: the stand-in stands for it, and its other clips stay current.
    let by = voiceId
    if (retired(l.speaker) && !fs.existsSync(path.join(RAW, l.speaker, `${rawHash}.mp3`))) {
      by = readJson(PICKED, {})[v.id]?.stand_in
      if (!by) { gone.add(v.id); continue }
    }
    plan.push({ ...l, voiceId: by, fx: v.fx, rawHash, finalHash })
  }

  const needsApi = plan.filter((p) => !fs.existsSync(path.join(RAW, p.speaker, `${p.rawHash}.mp3`)))
  let budget = 0
  const spend = needsApi.filter((p) => (budget += p.say.length) <= limit)
  const chars = spend.reduce((n, p) => n + (p.sound ? 0 : p.say.length), 0)
  const effects = spend.filter((p) => p.sound)
  const seconds = effects.reduce((n, p) => n + p.sound.seconds, 0)
  const doing = plan.filter((p) => !needsApi.includes(p) || spend.includes(p))
  const sfx = effects.length ? ` and ${effects.length} sound effects (${seconds} seconds, ~${seconds * 40} credits at most)` : ''
  console.log(`${doing.length} clips to make: ${spend.length} from ElevenLabs (~${chars.toLocaleString()} characters of credit${sfx}), ${doing.length - spend.length} re-finished from raw/ for free.`)
  if (needsApi.length > spend.length) console.log(`  --limit holds back ${needsApi.length - spend.length} more.`)
  for (const [why, n] of Object.entries(skipped)) console.log(`  not voiced: ${n} (${why})`)
  if (unpicked.size) console.log(`  waiting on a picked voice: ${[...unpicked].join(', ')}`)
  if (gone.size) console.log(`  waiting on a retired voice (npm run voice -- clone <id>; README.md): ${[...gone].join(', ')}`)
  if (doing.length && !hasFfmpeg()) console.log(`  ffmpeg is not on the PATH: --go will stop until it is (${INSTALL})`)
  if (!go) { if (doing.length) console.log('Dry run. Add --go to make them.'); return }
  if (doing.length) needFfmpeg('to finish the clips (fx, trim, mono MP3), before any credit is spent')

  // Saved by merging into the manifest on disk, so two runs at once (other speakers) keep each other's clips.
  const made = {}
  const save = () => {
    const now = readJson(MANIFEST, {})
    for (const [sp, keys] of Object.entries(made)) Object.assign((now[sp] ??= {}), keys)
    writeJson(MANIFEST, now)
  }
  let done = 0
  for (const p of doing) {
    const raw = path.join(RAW, p.speaker, `${p.rawHash}.mp3`)
    if (!fs.existsSync(raw)) {
      fs.mkdirSync(path.dirname(raw), { recursive: true })
      fs.writeFileSync(raw, p.sound ? await soundEffect(p.sound) : await tts(p.voiceId, p.say, p.speaker))
    }
    const file = `${p.speaker}/${p.key}.mp3`
    finish(raw, path.join(OUT, file), p.fx, { firstWords: firstWordsOnly(p.key) })
    ;(made[p.speaker] ??= {})[p.key] = { file, hash: p.finalHash, raw: p.rawHash, text: p.text }
    if (++done % 10 === 0 || done === doing.length) {
      save() // saved as it goes: an interrupted run loses nothing
      console.log(`  ${done}/${doing.length}`)
    }
  }
  save()
  writeIndex()
}

/** A new take of each line named (speaker/key): ElevenLabs gives a different read each time. */
async function redo(keys, ctx) {
  const manifest = readJson(MANIFEST, {})
  for (const k of keys) {
    const [speaker, key] = k.split('/')
    const have = manifest[speaker]?.[key]
    if (!have) die(`${k} has not been voiced yet (keys look like dracula/raise.1; listen.html shows them).`)
    if (have.raw) fs.rmSync(path.join(RAW, speaker, `${have.raw}.mp3`), { force: true })
    delete manifest[speaker][key]
  }
  writeJson(MANIFEST, manifest)
  await voiceLines([...new Set(keys.map((k) => k.split('/')[0])), '--go'], ctx, new Set(keys))
}

/** Delete a picked voice on ElevenLabs once every line it speaks is voiced, to free its slot. */
async function retire(ids, { lines }) {
  const picked = readJson(PICKED, {})
  const manifest = readJson(MANIFEST, {})
  for (const id of ids) {
    const p = picked[id]
    if (!p) die(`${id} has no picked voice.`)
    if (p.retired && !p.stand_in) { console.log(`${id} was retired on ${p.retired.slice(0, 10)}.`); continue }
    const v = voiceOf(id)
    const todo = lines.filter((l) => !l.skip && voiceOf(l.speaker)?.id === id).filter((l) => {
      const rawHash = hash([l.say, p.voice_id, DEF.tts_model, settingsFor(l.speaker), DEF.output_format])
      const have = manifest[l.speaker]?.[l.key]
      return !(have?.hash === finalHashOf(l.key, rawHash, v.fx) && fs.existsSync(path.join(OUT, have.file)))
    })
    if (todo.length) die(`${id}: ${todo.length} lines are not voiced yet, so the voice is still needed: npm run voice -- lines ${id} --go`)
    if (p.stand_in) {
      // Retired already: it is the stand-in that goes.
      await call(`/v1/voices/${p.stand_in}`, undefined, { method: 'DELETE' })
      console.log(`${id}: every line voiced; its stand-in ${p.stand_in} deleted on ElevenLabs, a slot freed.`)
      delete p.stand_in
      delete p.stand_in_since
      writeJson(PICKED, picked)
      continue
    }
    await call(`/v1/voices/${p.voice_id}`, undefined, { method: 'DELETE' })
    p.retired = new Date().toISOString()
    writeJson(PICKED, picked)
    console.log(`${id}: every line voiced; voice ${p.voice_id} deleted on ElevenLabs, a slot freed.`)
  }
}

/**
 * A STAND-IN for a retired voice: an Instant Voice Clone made from that voice's own clips
 * (raw/: our own designed voice, never a person's), so it can speak the lines it lacks.
 * It takes a slot; `retire <id>` deletes it again once every line is voiced.
 */
async function clone(ids) {
  needFfmpeg('to measure the clips the clone is made from')
  const picked = readJson(PICKED, {})
  const manifest = readJson(MANIFEST, {})
  for (const id of ids) {
    const p = picked[id]
    if (!p) die(`${id} has no picked voice.`)
    if (!p.retired) die(`${id} is not retired: its own voice is still on ElevenLabs.`)
    if (p.stand_in) { console.log(`${id} has a stand-in already (${p.stand_in}).`); continue }
    // Its own takes, longest first, to about two minutes (ElevenLabs asks for one to two).
    const takes = []
    for (const [speaker, keys] of Object.entries(manifest)) {
      if (voiceOf(speaker)?.id !== id) continue
      for (const e of Object.values(keys)) {
        const f = e.raw && path.join(RAW, speaker, `${e.raw}.mp3`)
        if (f && fs.existsSync(f)) takes.push({ f, s: probe(f)?.duration ?? 0 })
      }
    }
    takes.sort((a, b) => b.s - a.s)
    const use = []
    let total = 0
    for (const t of takes) { if (total >= 120 || use.length >= 25) break; use.push(t.f); total += t.s }
    if (total < 30) die(`${id}: only ${Math.round(total)} s of its own clips in raw/, too little to clone from.`)
    const form = new FormData()
    form.append('name', `${CONFIG.voices[id]?.name ?? id} (stand-in)`)
    form.append('description', `Stand-in for the retired designed voice of ${id}, cloned from its own clips.`)
    form.append('remove_background_noise', 'false')
    for (const f of use) form.append('files', new Blob([fs.readFileSync(f)], { type: 'audio/mpeg' }), path.basename(f))
    const res = await fetch(API + '/v1/voices/add', { method: 'POST', headers: { 'xi-api-key': apiKey() }, body: form })
    if (!res.ok) die(`ElevenLabs /v1/voices/add failed: ${res.status}\n${(await res.text()).slice(0, 800)}`)
    const { voice_id: standIn } = await res.json()
    p.stand_in = standIn
    p.stand_in_since = new Date().toISOString()
    writeJson(PICKED, picked)
    console.log(`${id}: stand-in ${standIn}, cloned from ${use.length} of its clips (${Math.round(total)} s). Next: npm run voice -- lines ${id} --go, then retire ${id} to delete it.`)
  }
}

/** Delete a stand-in whatever is left unvoiced: ElevenLabs may refuse one (it asks for the voice to be verified by reading aloud, which is not ours to do). */
async function drop(ids) {
  const picked = readJson(PICKED, {})
  for (const id of ids) {
    const p = picked[id]
    if (!p?.stand_in) { console.log(`${id} has no stand-in.`); continue }
    await call(`/v1/voices/${p.stand_in}`, undefined, { method: 'DELETE' })
    console.log(`${id}: stand-in ${p.stand_in} deleted on ElevenLabs, a slot freed.`)
    delete p.stand_in
    delete p.stand_in_since
    writeJson(PICKED, picked)
  }
}

function status({ lines }) {
  const picked = readJson(PICKED, {})
  const manifest = readJson(MANIFEST, {})
  const rows = []
  for (const [id, v] of Object.entries(CONFIG.voices)) {
    const mine = lines.filter((l) => l.speaker === id && !l.skip)
    const previews = readJson(path.join(PREVIEWS, id, 'previews.json'), { rounds: [] }).rounds.reduce((n, r) => n + r.previews.length, 0)
    const effects = mine.filter((l) => l.sound)
    const state = v.mute ? (effects.length ? 'sound effects' : 'mute') : v.use ? `uses ${v.use}` : picked[id] ? `${picked[id].retired ? 'retired' : 'picked'} #${picked[id].preview}` : previews ? `${previews} previews` : '-'
    const chars = mine.reduce((n, l) => n + (l.sound ? 0 : l.say.length), 0)
    rows.push([id, state, `${Object.keys(manifest[id] ?? {}).length}/${v.mute ? effects.length : mine.length}`, v.mute ? `${effects.reduce((n, l) => n + l.sound.seconds, 0)} s` : chars.toLocaleString()])
  }
  const w = [18, 16, 10, 8]
  console.log(['speaker', 'voice', 'voiced', 'chars'].map((h, i) => h.padEnd(w[i])).join(''))
  for (const r of rows) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(''))
  const speakers = new Set(lines.map((l) => l.speaker))
  const missing = [...speakers].filter((s) => !CONFIG.voices[s])
  if (missing.length) console.log(`\nNo design yet for: ${missing.join(', ')}`)
}

// ------------------------------------------------------------------ listen.html

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function page({ lines }) {
  const picked = readJson(PICKED, {})
  const manifest = readJson(MANIFEST, {})
  const parts = []
  for (const [id, v] of Object.entries(CONFIG.voices)) {
    if (v.use || (v.mute && !SOUNDS[id])) continue
    const rounds = readJson(path.join(PREVIEWS, id, 'previews.json'), { rounds: [] }).rounds
    const previews = rounds.flatMap((r) => r.previews.map((p) => {
      const file = v.fx && fs.existsSync(path.join(PREVIEWS, id, `${p.n}.fx.mp3`)) ? `${p.n}.fx.mp3` : `${p.n}.mp3`
      const mark = picked[id]?.preview === p.n ? (picked[id].retired ? ' <b>picked</b>, retired' : ' <b>picked</b>') : ''
      return `<div class="pv"><span>#${p.n}${mark}</span><audio controls preload="none" src="previews/${id}/${file}"></audio><code>npm run voice -- pick ${id} ${p.n}</code></div>`
    })).join('')
    const said = Object.entries(manifest[id] ?? {}).map(([key, m]) =>
      `<div class="ln"><audio controls preload="none" src="../../web/voice/${esc(m.file)}"></audio><span><code>${esc(key)}</code> ${esc(m.text)}</span></div>`).join('')
    const todo = lines.filter((l) => l.speaker === id && !l.skip && (!v.mute || l.sound)).length
    const about = v.about ?? (v.mute ? 'Mute: sound effects for his stage directions (sounds.json).' : v.description)
    parts.push(`<section><h2>${esc(id)}</h2><p class="d">${esc(about)}</p>
      ${v.mute ? '' : previews || `<p class="none">No previews yet: <code>npm run voice -- design ${id}</code></p>`}
      <details><summary>Lines voiced: ${Object.keys(manifest[id] ?? {}).length} of ${todo}</summary>${said}</details></section>`)
  }
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Voice Casting</title>
<style>
:root{--bg:#14110f;--fg:#efe6d8;--dim:#a99c88;--line:#3a322b;--gold:#d9b25c}
@media (prefers-color-scheme: light){:root:not([data-theme=dark]){--bg:#f7f2ea;--fg:#221c16;--dim:#6b5f50;--line:#ddd2c2;--gold:#8a6414}}
body{background:var(--bg);color:var(--fg);font:15px/1.5 Georgia,serif;margin:0 auto;max-width:960px;padding:16px}
h1{color:var(--gold);font-weight:normal}h2{margin:0 0 4px;color:var(--gold);font-weight:normal;text-transform:capitalize}
section{border-top:1px solid var(--line);padding:16px 0}.d{color:var(--dim);margin:0 0 10px}
.pv,.ln{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:4px 0}.pv span{min-width:70px}
audio{height:32px;max-width:100%}code{font:12px ui-monospace,monospace;color:var(--dim)}.none{color:var(--dim)}
summary{cursor:pointer;color:var(--dim);margin-top:8px}
</style>
<h1>Voice casting</h1>
<p class="d">Previews from <code>npm run voice -- design &lt;id&gt;</code>; keep one with the pick command beside it. Rebuilt after every command.</p>
${parts.join('\n')}`
  fs.writeFileSync(path.join(HERE, 'listen.html'), html)
}

// ------------------------------------------------------------------ main

const [cmd, ...args] = process.argv.slice(2)
const ctx = allLines()
switch (cmd) {
  case 'design': {
    // `design all` skips voices already picked or with previews waiting; name one to design it again.
    const picked = readJson(PICKED, {})
    const designed = (id) => fs.existsSync(path.join(PREVIEWS, id, 'previews.json'))
    const ids = args.includes('all')
      ? Object.entries(CONFIG.voices).filter(([id, v]) => !v.mute && !v.use && !picked[id] && !designed(id)).map(([id]) => id)
      : args.filter((a) => !a.startsWith('--'))
    if (!ids.length) die('Which character? e.g. npm run voice -- design dracula')
    if (args.includes('all') && !args.includes('--go')) {
      console.log(`Would design ${ids.length} voices (three previews each): ${ids.join(', ')}.\nEach design spends some credit. Add --go to do it.`)
      break
    }
    const refused = []
    for (const id of ids) if (!(await design(id, ctx))) refused.push(id)
    if (refused.length) console.log(`\nRefused: ${refused.join(', ')}. Reword the description (no real person, no famous quotes) and give a "sample" in voices.json, then: npm run voice -- design <id>`)
    break
  }
  case 'pick': if (args.length < 2) die('npm run voice -- pick <id> <preview number>'); await pick(args[0], args[1]); break
  case 'say': if (args.length < 2) die('npm run voice -- say <id> "text"'); await say(args[0], args.slice(1).join(' ')); break
  case 'lines': await voiceLines(args, ctx); break
  case 'redo': if (!args.length) die('npm run voice -- redo dracula/raise.1 [more...]'); await redo(args, ctx); break
  case 'retire': if (!args.length) die('npm run voice -- retire dracula [more...]'); await retire(args, ctx); break
  case 'clone': if (!args.length) die('npm run voice -- clone dracula [more...]'); await clone(args); break
  case 'drop': if (!args.length) die('npm run voice -- drop dracula [more...]'); await drop(args); break
  case 'status': status(ctx); break
  case 'check': check(); break
  case 'index': writeIndex(); break
  case 'page': break
  default:
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 18).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'))
}
page(ctx)

// Assembles dist/: only what the game loads, for the app (Capacitor copies
// dist/ into the iOS project). web/ itself is ~800 MB, nearly all of it the
// full-size puppet images the bench (#/puppet/<id>) uses for close-ups; the
// table loads the half-size copies. So the app has no bench.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const WEB = resolve(fileURLToPath(new URL('.', import.meta.url)))
const OUT = resolve(WEB, '..', 'dist')

if (!existsSync(join(WEB, 'bundle.js'))) {
  console.error('web/bundle.js is missing: run npm run build:web first.')
  process.exit(1)
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const copy = (rel) => cpSync(join(WEB, rel), join(OUT, rel), { recursive: true })

for (const f of ['index.html', 'style.css', 'bundle.js']) copy(f)
copy('art/rooms')
copy('art/map.webp')   // the tour map
copy('art/launch')     // the launch screen's figures
// The voices and the table's recorded sounds (art-tools/voice): the clips only;
// which exist and how long each is (index.json) is in the bundle.
for (const speaker of readdirSync(join(WEB, 'voice'))) {
  const dir = join(WEB, 'voice', speaker)
  if (!statSync(dir).isDirectory()) continue
  for (const f of readdirSync(dir)) if (f.endsWith('.mp3')) copy(`voice/${speaker}/${f}`)
}
// Each puppet: its half-size images (with the Stranger's accent masks) and
// the curtain call's portrait (with the Stranger's mask of it, for your face
// beside your name). rig.json and anim.json are in the bundle.
for (const id of readdirSync(join(WEB, 'art'))) {
  if (id === 'rooms' || id === 'launch' || !statSync(join(WEB, 'art', id)).isDirectory()) continue
  for (const rel of [`art/${id}/half`, `art/${id}/portrait.webp`, `art/${id}/accent/portrait.png`]) {
    if (existsSync(join(WEB, rel))) copy(rel)
  }
}

const size = (dir) => readdirSync(dir, { withFileTypes: true })
  .reduce((n, e) => n + (e.isDirectory() ? size(join(dir, e.name)) : statSync(join(dir, e.name)).size), 0)
console.log(`dist/ ready: ${(size(OUT) / 1e6).toFixed(0)} MB`)

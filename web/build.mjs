// Bundles the engine + UI into one classic script so web/index.html can be
// opened straight from disk. IIFE, not ESM, precisely so file:// works.
import * as esbuild from 'esbuild'
import { fileURLToPath } from 'node:url'
import { patchesApplied } from './patches.mjs'

// Absolute, so the alias below resolves the same way regardless of platform
// or which directory npm happens to run us from.
const here = (p) => fileURLToPath(new URL(p, import.meta.url))

// A stale poker-ts patch builds and runs fine -- and pays pots to the wrong
// player. See patches.mjs.
if (!patchesApplied()) {
  console.error(
    'node_modules/poker-ts is not patched with this checkout\'s patches/.\n' +
      'Run npm install (it puts poker-ts back and patches it), then build again.',
  )
  process.exit(1)
}

const watch = process.argv.includes('--watch')
// The apps' build (npm run build:app) minifies: a third of the size for a
// phone to read before the title. Names are kept, so stack traces and
// anything that reads a function's name still make sense.
const minify = process.argv.includes('--minify')
const unlock = !!process.env.UNLOCK_ALL || process.argv.includes('--unlock')
const opts = {
  minify,
  keepNames: minify,
  entryPoints: [here('app.ts')],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  outfile: here('bundle.js'),
  sourcemap: true,
  logLevel: 'info',
  // poker-ts is a node package; these are the only two builtins it reaches for.
  alias: {
    crypto: here('shims/crypto.ts'),
    assert: here('shims/assert.ts'),
  },
  // UNLOCK_ALL=1 (or --unlock, for Windows' cmd, which can't set it inline): a
  // test build with everything open (web/unlock.ts); off in every other build.
  define: { __UNLOCK_ALL__: unlock ? 'true' : 'false' },
}
if (unlock) console.log('UNLOCK_ALL: a test build, everything open (web/unlock.ts)')

if (watch) {
  const ctx = await esbuild.context(opts)
  await ctx.watch()
  console.log('watching...')
} else {
  await esbuild.build(opts)
}

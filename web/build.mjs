// Bundles the engine + UI into one classic script so web/index.html can be
// opened straight from disk. IIFE, not ESM, precisely so file:// works.
import * as esbuild from 'esbuild'
import { existsSync, readFileSync } from 'node:fs'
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

// App Check in the apps (web/online/appcheck.ts) asks the native Firebase SDK
// for a token only when the app carries its Firebase config: on iOS,
// GoogleService-Info.plist in the App target's resources (Firebase stops an
// app that asks for App Check without it); on Android, google-services.json
// (the plugin simply fails to load without it, but the same rule is kept).
// Drop the files in (OWNER-TODO.md), build again, and App Check is on.
const nativeFirebase = {
  ios: existsSync(here('../ios/App/App/GoogleService-Info.plist')) &&
    readFileSync(here('../ios/App/App.xcodeproj/project.pbxproj'), 'utf8').includes('GoogleService-Info.plist in Resources'),
  android: existsSync(here('../android/app/google-services.json')),
  iosGoogle: false,
}
// Google sign-in on iOS (web/online/keep.ts) also needs the config file's
// REVERSED_CLIENT_ID as a URL scheme in Info.plist: Google's SDK stops the
// app without it. Offered only once both are there (OWNER-TODO.md).
if (nativeFirebase.ios) {
  const reversed = /<key>REVERSED_CLIENT_ID<\/key>\s*<string>([^<]+)<\/string>/.exec(readFileSync(here('../ios/App/App/GoogleService-Info.plist'), 'utf8'))?.[1]
  nativeFirebase.iosGoogle = !!reversed && readFileSync(here('../ios/App/App/Info.plist'), 'utf8').includes(`<string>${reversed}</string>`)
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
  define: {
    // UNLOCK_ALL=1 (or --unlock, for Windows' cmd, which can't set it inline): a
    // test build with everything open (web/unlock.ts); off in every other build.
    __UNLOCK_ALL__: unlock ? 'true' : 'false',
    // APPCHECK_DEBUG=1: a test build sending App Check debug tokens (web/online/appcheck.ts).
    __APPCHECK_DEBUG__: process.env.APPCHECK_DEBUG ? 'true' : 'false',
    __NATIVE_FIREBASE__: JSON.stringify(nativeFirebase),
  },
}
if (unlock) console.log('UNLOCK_ALL: a test build, everything open (web/unlock.ts)')
if (process.env.APPCHECK_DEBUG) console.log('APPCHECK_DEBUG: a test build, App Check debug tokens (web/online/appcheck.ts)')
for (const os of ['ios', 'android']) {
  if (!nativeFirebase[os]) console.log(`App Check and account linking: off in the ${os} app (no Firebase config file yet; OWNER-TODO.md)`)
}
if (nativeFirebase.ios && !nativeFirebase.iosGoogle) console.log('Google sign-in: off in the ios app (its URL scheme is not in Info.plist yet; OWNER-TODO.md)')

if (watch) {
  const ctx = await esbuild.context(opts)
  await ctx.watch()
  console.log('watching...')
} else {
  await esbuild.build(opts)
}

// Bundles src/ into lib/index.js, the file Cloud Functions loads. The
// shared engine pieces (../src/engine-guard.ts) and poker-ts come in with
// it; only Firebase is installed by the deploy.
import { build } from 'esbuild'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

await build({
  absWorkingDir: dirname(fileURLToPath(import.meta.url)),
  entryPoints: ['src/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  // Firebase stays external (deploy installs it). Everything else is
  // bundled: above all poker-ts, from the repo root where patches/ is
  // applied. Left external it would load an unpatched copy, or none.
  external: ['firebase-admin', 'firebase-functions'],
  // poker-ts is CommonJS and requires node builtins; ESM needs a require.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  sourcemap: true,
  logLevel: 'warning',
})
console.log('server/lib/index.js built')

// The admin page (Firebase Hosting): its script, for the browser.
await build({
  absWorkingDir: dirname(fileURLToPath(import.meta.url)),
  entryPoints: ['admin/src/admin.ts'],
  outfile: 'admin/public/admin.js',
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  format: 'esm',
  minify: true,
  logLevel: 'warning',
})
console.log('server/admin/public/admin.js built')

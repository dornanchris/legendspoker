// Bundles src/ into lib/index.js, the file Cloud Functions loads. npm
// packages stay external (deploy installs them from package.json); anything
// imported by relative path is bundled, which is how Phase C will bring in
// the shared poker engine from ../src.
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
  packages: 'external',
  sourcemap: true,
  logLevel: 'warning',
})
console.log('server/lib/index.js built')

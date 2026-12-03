// `npm run emulators` (and `emulators:lan`): the local emulators for PLAYING,
// with online testing on (src/testing.ts: every figure open, "Add 2,000
// chips"). The emulator checks (`npm run check:emu`) run without it, so they
// test the rules the game launches with. Set here rather than in
// .env.demo-legendspoker, which both read; the functions emulator passes this
// process's environment through to the functions. A script, not
// `ONLINE_TESTING=1 firebase ...`, because npm runs scripts in cmd on Windows.
import { spawn } from 'node:child_process'

const args = ['emulators:start', '--project', 'demo-legendspoker', ...process.argv.slice(2)]
const child = spawn('firebase', args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, ONLINE_TESTING: '1' },
})
child.on('exit', (code) => process.exit(code ?? 0))
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig))

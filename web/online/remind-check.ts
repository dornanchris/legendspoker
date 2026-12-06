/**
 * The top-up reminder's rule (remind.ts), checked: `npx tsx web/online/remind-check.ts`.
 * When the reminder is set, never what the phone does with it (that needs a phone).
 */
import { nextReset } from '../../server/src/ledger'
import { reminderAt } from './remind'

let failures = 0
const eq = (got: unknown, want: unknown, what: string) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failures++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
}
const now = Date.UTC(2026, 11, 5, 15, 30)
const next = nextReset(now)
const c = (outside: number, atTable = 0, debt = 0, at = next) => ({ outside, atTable, debt, next: at })

eq(next, Date.UTC(2026, 11, 6, 0, 0), 'the next window after 15:30 UTC is midnight UTC')
eq(reminderAt(c(1400), now), next, 'under 2,000: reminded at the next window')
eq(reminderAt(c(0), now), next, 'out of chips: reminded')
eq(reminderAt(c(2000), now), null, 'at 2,000: nothing to top up, no reminder')
eq(reminderAt(c(50_000), now), null, 'well over: no reminder')
eq(reminderAt(c(0, 1500), now), next, 'seated with 1,500 and an empty wallet: reminded')
eq(reminderAt(c(0, 2500), now), null, 'seated with 2,500: no reminder')
eq(reminderAt(c(500, 1600), now), null, '500 in the wallet and 1,600 at the table: over 2,000, none')
eq(reminderAt(c(100, 0, 50), now), null, 'refund debt: no top-up, no reminder')
eq(reminderAt(c(100, 0, 0, now - 60_000), now), next, 'a window the server named that has passed: the next one instead')

if (failures) { console.error(`remind check FAILED (${failures})`); process.exit(1) }
console.log('remind check passed')

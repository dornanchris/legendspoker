/**
 * BEGINNING AGAIN, checked (tour.ts beginAgain; the owner's prestige).
 *
 * Win the finale and the tour can go back to the first table. The owner's
 * rule: "never remove a player's characters they have unlocked or paid for or
 * anything like that. It should just reset the campaign back to table 1".
 * This plays a whole tour with made-up results, begins again, and checks that
 * only the tour started over: every table sealed behind the White House, and
 * everyone beaten, every mark, every open table, the Phoenix's gauntlet, the
 * career record and the settings exactly as they were.
 *
 *   npm run check:again
 */
import { TOUR, TABLES, TABLE_BY_ID } from './content.js'
import { freshSave, migrate, type Save } from './save.js'
import {
  applyOutcome, beginAgain, canBeginAgain, canPlayOpenTable, everCleared, isVisible, lossesThisTour,
  nextTable, tableState, type TableOutcome,
} from './tour.js'
import { marksForCareer } from './marks.js'

let failures = 0
const fail = (msg: string) => { failures++; console.log(`  FAIL ${msg}`) }
const ok = (msg: string) => console.log(`  ok   ${msg}`)

const sit = (save: Save, table: string, place: number, mode: 'tour' | 'open' = 'tour') => {
  const t = TABLE_BY_ID[table]
  const o: TableOutcome = {
    table, mode, won: place === 1, place, hands: 40,
    sat: place === 1 ? [...t.seats] : [], missed: [], respectTier: 2, respectPoints: 10,
  }
  return applyOutcome(save, o)
}

console.log('\nBeginning again\n')

// refused until the finale is won
{
  const s = freshSave()
  for (const t of TOUR) sit(s, t.id, 1)
  if (canBeginAgain(s) || beginAgain(s)) fail('offered before the finale was won')
  else ok('not offered before the finale is won')
  if (s.prestige !== 0 || !s.tables[TOUR[0].id].cleared) fail('a refused begin-again changed the save')
}

// a whole tour, with losses on the way and a seat left at a tour table
const s = freshSave()
s.player = { name: 'Ada', invitedAt: '2026-12-01T00:00:00.000Z' }
s.settings.avatar = 'lincoln'
sit(s, TOUR[0].id, 3)                 // a loss at the White House first
for (const t of TABLES) if (t.kind !== 'hidden') sit(s, t.id, 1)
sit(s, 'finale', 2)                   // and one at the finale after winning it
s.marks.pulled_up_a_chair = { at: '2026-12-01T00:00:00.000Z', table: TOUR[0].id }
s.phoenix.seconds = [TOUR[0].id, TOUR[1].id]
s.record.hands = 900
s.active = { table: TOUR[2].id, mode: 'tour', seats: [...TABLE_BY_ID[TOUR[2].id].seats], seed: 1, decisions: [], startedAt: '', respectTier: 3, respectPoints: 18, engine: 0 }

const before = JSON.parse(JSON.stringify(s)) as Save
if (!canBeginAgain(s)) fail('not offered with the finale won')
if (!beginAgain(s)) fail('beginAgain refused with the finale won')
else ok('offered, and taken, once the finale is won')

// the tour starts over
if (tableState(s, TOUR[0].id) !== 'open') fail('the first table is not open')
if (TABLES.some((t) => t.id !== TOUR[0].id && t.kind !== 'hidden' && tableState(s, t.id) !== 'sealed')) fail('a table after the first is still open')
else ok('back to the first table: every table after it sealed')
if (nextTable(s)?.id !== TOUR[0].id) fail(`the tour goes next to ${nextTable(s)?.id}, not the first table`)
if (Object.values(s.tables).some((r) => r.cleared || r.respectTier || r.respectPoints)) fail('a table kept its clear or its respect')
else ok('every table a stranger\'s again')
if (TABLES.some((t) => lossesThisTour(s, t.id) !== 0)) fail('losses from the last tour count on this one')
else ok('Death welcomes each table as new: no losses on this tour')
if (s.active !== null) fail('the seat at a tour table was kept')
else ok('the seat at a tour table is given up')
if (s.prestige !== 1) fail(`prestige is ${s.prestige}, not 1`)

// nothing won is taken
const same = (k: keyof Save, what: string) => {
  if (JSON.stringify(s[k]) !== JSON.stringify(before[k])) fail(`${what} changed`)
  else ok(`${what} kept`)
}
same('characters', 'everyone met and beaten (the figures, the open-table chairs)')
same('marks', 'every mark (and the looks they earn)')
same('phoenix', 'the Phoenix\'s gauntlet')
same('record', 'the career record')
if (JSON.stringify({ ...s.settings, avatar: before.settings.avatar }) !== JSON.stringify(before.settings)) fail('a setting changed')
else ok('the settings kept')
if (s.settings.avatar !== 'revenant') fail(`the new tour is played as ${s.settings.avatar}, not the Revenant`)
else ok('the new tour is played as the Revenant')
same('player', 'the signed name')
for (const t of TABLES) {
  const a = before.tables[t.id], b = s.tables[t.id]
  if (!a) continue
  if (a.attempts !== b.attempts || a.wins !== b.wins || a.losses !== b.losses || a.fastestWin !== b.fastestWin || a.firstClearedAt !== b.firstClearedAt) {
    fail(`${t.id}'s tally changed`)
  }
}
ok('every table\'s tally kept')
if (TOUR.some((t) => !canPlayOpenTable(s, TABLE_BY_ID[t.id]) || !everCleared(s, t.id))) fail('an open table closed')
else ok('every open table stays open')
if (!isVisible(s, 'finale')) fail('the finale left the map and the book')
else ok('the finale stays in the book, sealed')

// the reward
const marks = marksForCareer(s)
if (!marks.includes('the_second_invitation')) fail('"The Second Invitation" is not earned')
else ok('"The Second Invitation" is earned')
if (marksForCareer(before).includes('the_second_invitation')) fail('"The Second Invitation" earned without beginning again')

// once more only after winning the finale again
if (beginAgain(s)) fail('began again twice without winning the finale between')
else ok('not offered again until the finale is won again')
for (const t of TABLES) if (t.kind !== 'hidden') sit(s, t.id, 1)
if (!beginAgain(s) || s.prestige !== 2) fail('a second tour won did not let the player begin again')
else ok('a second tour won: begun again a second time')

// an open table's seat is not the tour's
{
  const t = freshSave()
  for (const x of TABLES) if (x.kind !== 'hidden') sit(t, x.id, 1)
  t.active = { table: TOUR[0].id, mode: 'open', seats: [...TABLE_BY_ID[TOUR[0].id].seats], seed: 1, decisions: [], startedAt: '', respectTier: 0, respectPoints: 0, engine: 0 }
  beginAgain(t)
  if (t.active?.mode !== 'open') fail('a seat at an open table was given up')
  else ok('a seat at an open table is kept')
}

// the count survives a save's round trip; nonsense does not
if (migrate(JSON.parse(JSON.stringify(s))).prestige !== 2) fail('prestige lost in a round trip')
else ok('prestige survives a save\'s round trip')
if (migrate({ ...JSON.parse(JSON.stringify(s)), prestige: -3 }).prestige !== 0) fail('a negative prestige was kept')
if (migrate({}).prestige !== 0) fail('a fresh save has prestige')

console.log(failures ? `\n${failures} failed\n` : '\nall passed\n')
process.exit(failures ? 1 : 0)

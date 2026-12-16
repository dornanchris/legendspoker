/**
 * THE SAVE SCHEMA.
 *
 * Everything the game remembers between sessions, in one versioned object.
 * web/store.ts keeps it (native Preferences in the apps, a file on the
 * desktop, localStorage in a browser); nothing here touches storage, so node
 * scripts can build and check saves too.
 *
 * MID-TABLE STATE IS A SEED PLUS A DECISION LOG. A table's deal, every bot
 * decision and every equity rollout come from one seeded RNG (src/rng.ts),
 * and the only other input is what the human did. So `active` stores the
 * seed and the human's decisions, and resuming REPLAYS the table silently up
 * to the next decision the player has not made. That reconstructs, exactly
 * and for free: stacks, blind level, button, whose turn it is, the pot, the
 * board, every tilt value, respect, and which lines have already been said --
 * the whole list CLAUDE.md says a save must capture -- without a single
 * field that could drift out of sync with the engine. `npm run check:replay`
 * is the test that it holds.
 */
import type { Action } from './decide.js'
import type { Card } from './equity.js'

export const SAVE_VERSION = 1

/**
 * Bump this whenever a change would make an old decision log replay
 * differently: engine rules, decide(), a quirk, any character's dials, the
 * cast of a table, or anything else that draws from the game's RNG. A seat
 * saved under a different number is not replayed -- it would deal different
 * cards and the "save" would be a lie -- and the player is told why.
 *
 * 2: poker-ts's hand ranking and side pots fixed (two sets of trips, the
 *    quads kicker, all-in players dropped from pots). Some pots now go to a
 *    different player, so the stacks after them differ.
 * 3: bets are read (equity against the bettor's range, the `betRespect`
 *    dial), the `committed` quirk counts chips put in, cheap all-ins get called.
 * 4: the Green Knight keeps his appointment -- knocked out, he retakes his
 *    own chair 50 hands later. Built on a branch that numbered it 2; merged
 *    on top of 2 and 3 above, so every older save is released.
 * 5: the uninvited guest (the six-seven banishment and Loki) and the table's
 *    callouts, from the same branch, which numbered them 3.
 * 6: blinds climb every 8-9 hands (12 at the finale) instead of 22-30; the
 *    Green Knight returns after 20 hands, not 50.
 * 7: bets have reasons -- a real value bar, chosen bluffs, raises that call
 *    first and then add; `patient` spares ordinary opens; Death re-dialled.
 * 8: a tight player needs a hand worth playing before the flop, whatever
 *    the price (the entry floor in decide()).
 * 9: the `skill` dial -- reading bets in context, the particular bettor and
 *    tells -- set by table; tells drawn in every game, watched or not; the
 *    first three tables' tells sharpened.
 * 10: Scipio takes Rome's fourth chair (and Rome's blinds climb every 8
 *    hands, as at the other tables a sixth player joins).
 * 11: the hidden visitor -- JFK takes an empty chair at the White House when
 *    the player wins a pot holding a three and a five.
 * 12: the Cheshire Cat takes Alice's chair at Baker Street.
 * 13: Jekyll or Hyde (50/50 a sitting) takes the Monster's chair at
 *    Transylvania, and the other half can walk back in.
 * 14: a player put all in by a blind is no longer asked to act (they could
 *    fold chips already posted), and the first hand of a blind level is
 *    played on that level's big blind, not the last one's.
 * 15: the playtest's fixes (PLAYTEST.md). Tells show on a share of decisions,
 *    the same whatever the hand (TELL_RATE); skilled players read heads-up
 *    blinds by real equity, drop the entry floor heads up, narrow re-raises
 *    before the flop, and read the player by their raise rate and by what
 *    their bets show down; a hand worth betting is bet on the river; `patient`
 *    defends the blind against ordinary opens; `committed` minds the price;
 *    AI bets come in round numbers; Death, the Phoenix, Blackbeard and Caesar
 *    re-dialled.
 * 16: Death made very hard. A skilled reader takes the share of bluffs in
 *    the player's range from what they show down (not a flat fifth), narrow
 *    ranges are drawn from enough hands to be narrow, and skill 0.75 and up
 *    counts with more rollouts; a skilled reader believes their read of the
 *    player as far as their skill; Death aggression 0.75, bluffs 0.1,
 *    adaptivity 1.
 * 17: the uninvited guest at an empty chair: no one is shown out, he is
 *    simply in it, and the player decides whether he stays (with an average
 *    stack). Never while anyone is due a chair. The answer is saved.
 * 18: Loki made a real player (the owner: he was losing badly). Bluffs 0.3
 *    (was 0.42), believes bets 0.8 (was 0.45), skill 0.76 (was 0.7), a
 *    check-raise, and his river story only into one or two players who fold
 *    (river_bluff's new minFoldRate and maxOpponents, off for everyone else).
 * 19: Baker Street reseated so the coats alternate, grey, blue, grey, blue:
 *    the Cheshire Cat, Nemo, Holmes, Javert (the owner: the two blue coats sat
 *    side by side on the left and the two greys on the right, and then the Cat
 *    was hard to see against the wall in seat 2). The order deals differently.
 * 20: Transylvania's two-man chair (Jekyll or Hyde) and the Headless Horseman
 *    swapped seats: Van Helsing, the Horseman, the Wolf Man, Jekyll/Hyde (the
 *    owner: Van Helsing and Jekyll looked alike side by side). The order
 *    deals differently, and the 50/50 toss is keyed by the chair's index.
 */
export const ENGINE_VERSION = 20

export type Pace = 'unhurried' | 'normal' | 'brisk'
export type DialogueLevel = 'all' | 'less' | 'story' | 'off'

export type Settings = {
  /** Presentation clock only. Never reaches the game loop. */
  pace: Pace
  /** Unused (kept so older saves still read): the log's switch is `log` now. */
  showLog: boolean
  /** The play-by-play beside the table, on a computer only (the owner); off by default. */
  log: boolean
  /**
   * How much table talk is shown: all of it, less of it, only the lines the
   * story needs (Beat.chatter in director.ts), or none. Presentation only.
   */
  dialogue: DialogueLevel
  reduceMotion: boolean
  /** Offer the fast-forward control while you are out of a hand. */
  fastForward: boolean
  /** Larger text across the whole game. */
  largeText: boolean
  /** Card and chip sounds. */
  sound: boolean
  /** 0..1. */
  volume: number
  /** The player's colour (web/puppet/accent.ts): presentation only. */
  accent: string
  /**
   * Who the player is drawn as where they are seen (a heads-up table, the
   * finale): 'stranger', or anyone they have beaten (the design doc: avatars
   * are unlocked by beating them; Death once the finale is won). Presentation
   * only: the figure acts out the player's own actions, never a tell.
   */
  avatar: string
  /** The figure last chosen to sit down as online (online-pick.ts). The
   *  server keeps the real choice; this only opens the picker on it. */
  onlineFigure: string
  /**
   * Send anonymous play statistics (tables tried, time played, how online
   * seating went) to the game's own server (server/src/telemetry.ts).
   * Never cards, names or anything personal. Presentation only.
   */
  shareStats: boolean
  /**
   * The strongest reason to keep the online account the player said "Not
   * now" to (web/screens/online-keep.ts): the ask stays away until there is
   * more to lose. Presentation only.
   */
  keepDismissed?: string
  /** The online stake last chosen on the map's Online card
   *  (server/src/stakes.ts). Presentation only: it opens the card on it. */
  onlineStake?: string
  /**
   * A phone notification at the next top-up while the player's chips are
   * under 2,000 (web/online/remind.ts). Undefined: never asked (the Online
   * card asks once); false: no. The apps only. Presentation only.
   */
  topUpReminders?: boolean
}

export type TableRecord = {
  attempts: number
  wins: number
  losses: number
  /** 1 is a win. null until a sitting has finished. */
  bestPlace: number | null
  respectTier: number
  respectPoints: number
  cleared: boolean
  firstClearedAt: string | null
  fastestWin: number | null
  /** The open table the player last set here: who sits in each of the room's chairs (null: empty). */
  openChairs?: (string | null)[]
  /**
   * The losses here before the player last began again (tour.ts beginAgain):
   * the tally stays the whole career's, and `losses - priorLosses` is this
   * tour's, which is what Death's welcome back to a table goes by.
   */
  priorLosses?: number
}

/**
 * What the player has SEEN of a character: public actions only, never their
 * hole cards unless shown down. The ledger turns these into words.
 */
export type CharacterRecord = {
  met: string | null
  beaten: string | null
  /** Hands dealt in while the player was at the table with them. */
  hands: number
  vpip: number
  pfr: number
  bets: number
  calls: number
  faced: number
  foldsToBet: number
  showdowns: number
  /** Mannerisms the player has seen them make, in words. */
  habits: string[]
  youKnockedOut: number
  knockedYouOut: number
}

export type CareerRecord = {
  hands: number
  potsWon: number
  biggestPot: number
  knockouts: number
  showdownsWon: number
  allInsWon: number
  /** Best hand the player has won a showdown with. rank indexes RANKINGS. */
  bestHand: { rank: number; cards: Card[]; table: string } | null
  tablesWon: number
  tablesLost: number
  deathLosses: number
  deathWins: number
  secondsPlayed: number
}

export type SavedDecision = { action: Action; betSize?: number; thinkMs?: number }

export type ActiveTable = {
  table: string
  /** 'open' is play at a cleared table, with a cast the player picked. */
  mode: 'tour' | 'open'
  /** Opponent ids in chair order; the player is always chair 0. */
  seats: string[]
  /**
   * Which of the room's chairs each opponent is drawn in (an open table: the
   * chairs the player put them in, the ones left empty kept empty). The
   * screen's only: the engine never reads it.
   */
  chairs?: number[]
  seed: number
  decisions: SavedDecision[]
  /**
   * The player's answers when the uninvited guest appeared in an empty chair
   * (true: he stays), in order. Replayed like the decisions. At most one a
   * sitting today.
   */
  answers?: boolean[]
  startedAt: string
  /** Respect the sitting started from, so a replay starts from the same place. */
  respectTier: number
  respectPoints: number
  /** ENGINE_VERSION when the seat was taken. */
  engine: number
}

export type Save = {
  version: number
  player: { name: string; invitedAt: string } | null
  settings: Settings
  tables: Record<string, TableRecord>
  characters: Record<string, CharacterRecord>
  /** Mark id -> when and where it was entered in the ledger. */
  marks: Record<string, { at: string; table: string | null }>
  record: CareerRecord
  active: ActiveTable | null
  story: { firstMapSeen: boolean; endingSeen: boolean; lastPlayed: string | null }
  /**
   * The Phoenix's hidden gauntlet (tour.ts): the story tables where the player
   * has finished second since the last reset, and whether its table is open.
   */
  phoenix: { seconds: string[]; open: boolean; attempts: number }
  /**
   * The copy kept for the online account this save last matched
   * (web/online/cloudsave.ts, server/src/saves.ts): the account and when its
   * copy was written. Null until it has been sent there once.
   */
  cloud: { uid: string; at: number } | null
  /**
   * How many times the player has begun again after winning the finale
   * (tour.ts beginAgain; the owner's prestige). Never on screen as a number:
   * it earns the Revenant figure and Death's second invitation, and nothing
   * the player won is taken away by it.
   */
  prestige: number
}

export const defaultSettings = (): Settings => ({
  pace: 'normal',
  showLog: true,
  log: false,
  dialogue: 'all',
  reduceMotion: false,
  fastForward: true,
  largeText: false,
  sound: true,
  volume: 0.8,
  accent: 'teal',
  avatar: 'stranger',
  onlineFigure: 'stranger',
  shareStats: true,
})

export const newTableRecord = (): TableRecord => ({
  attempts: 0,
  wins: 0,
  losses: 0,
  bestPlace: null,
  respectTier: 0,
  respectPoints: 0,
  cleared: false,
  firstClearedAt: null,
  fastestWin: null,
})

export const newCharacterRecord = (): CharacterRecord => ({
  met: null,
  beaten: null,
  hands: 0,
  vpip: 0,
  pfr: 0,
  bets: 0,
  calls: 0,
  faced: 0,
  foldsToBet: 0,
  showdowns: 0,
  habits: [],
  youKnockedOut: 0,
  knockedYouOut: 0,
})

export const newCareer = (): CareerRecord => ({
  hands: 0,
  potsWon: 0,
  biggestPot: 0,
  knockouts: 0,
  showdownsWon: 0,
  allInsWon: 0,
  bestHand: null,
  tablesWon: 0,
  tablesLost: 0,
  deathLosses: 0,
  deathWins: 0,
  secondsPlayed: 0,
})

export function freshSave(): Save {
  return {
    version: SAVE_VERSION,
    player: null,
    settings: defaultSettings(),
    tables: {},
    characters: {},
    marks: {},
    record: newCareer(),
    active: null,
    story: { firstMapSeen: false, endingSeen: false, lastPlayed: null },
    phoenix: { seconds: [], open: false, attempts: 0 },
    cloud: null,
    prestige: 0,
  }
}

/**
 * Accepts anything that came out of storage and returns a valid Save. Unknown
 * or missing fields fall back to defaults field by field, so an older save
 * gains new fields instead of being thrown away. A save from a NEWER version
 * than this build is kept as-is rather than silently downgraded.
 */
export function migrate(raw: unknown): Save {
  const base = freshSave()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<Save>
  const tables: Record<string, TableRecord> = {}
  for (const [id, t] of Object.entries(r.tables ?? {})) tables[id] = { ...newTableRecord(), ...t }
  const characters: Record<string, CharacterRecord> = {}
  for (const [id, c] of Object.entries(r.characters ?? {})) {
    characters[id] = { ...newCharacterRecord(), ...c, habits: [...(c?.habits ?? [])] }
  }
  return {
    version: Math.max(SAVE_VERSION, Number(r.version) || 0),
    player: r.player && typeof r.player.name === 'string' ? r.player : null,
    settings: { ...base.settings, ...(r.settings ?? {}) },
    tables,
    characters,
    marks: { ...(r.marks ?? {}) },
    record: { ...base.record, ...(r.record ?? {}) },
    active: r.active && Array.isArray(r.active.decisions) ? r.active : null,
    story: { ...base.story, ...(r.story ?? {}) },
    phoenix: {
      ...base.phoenix,
      ...(r.phoenix ?? {}),
      seconds: Array.isArray(r.phoenix?.seconds) ? [...r.phoenix.seconds] : [],
    },
    cloud: r.cloud && typeof r.cloud.uid === 'string' && typeof r.cloud.at === 'number' ? { uid: r.cloud.uid, at: r.cloud.at } : null,
    prestige: Number.isSafeInteger(r.prestige) && r.prestige! > 0 ? r.prestige! : 0,
  }
}

export function tableRecord(save: Save, id: string): TableRecord {
  return (save.tables[id] ??= newTableRecord())
}

export function characterRecord(save: Save, id: string): CharacterRecord {
  return (save.characters[id] ??= newCharacterRecord())
}

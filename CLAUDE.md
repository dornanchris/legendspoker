# CLAUDE.md — Legends Poker: Death's Invitational

Read this before touching anything. It is the short version of the decisions
that are already settled, so we don't re-litigate them every session.

**Art work (drawing and building the cast): read `ART-PIPELINE.md`** for the
workflow, the build steps and the queue, and `FIX-LATER.md` for what is owed
(the owner: make the next characters as they are needed, then go back and
fix).

**Branches: read and keep `BRANCHES.md`.** Every change goes on its own
branch and is merged only once tested (the owner). That file lists each
branch main does not have, its stage (building, checks pass, owner tested,
merged) and what the owner should try. Add a branch the moment it has a
commit; edit the file only on main, never on a feature branch.

## WHAT THIS IS

A single-player, character-driven Texas Hold'em "world tour". Eight themed
tables of recognizable legends, one recurring dealer (Death), who is revealed
as the final opponent. Spiritual successor to *Imagine Poker* (Candywriter,
2008). Full design rationale lives in `character-poker-design-doc.md` — read
it before proposing anything about roster, story, or tone.

**Context that governs scope:** solo dev, side project. Prefer the cheap,
boring, working solution. Do not add infrastructure for problems we don't
have yet. **Online play is now in scope (the owner, November 2026):** a
shared play-money multiplayer on Steam ($4.99), iOS and Android (free),
backed by Firebase pay-as-you-go. Its build order, rules and open decisions
live in `ONLINE-PLAN.md`; read it before touching anything online. The
campaign stays exactly as it is.

## NON-NEGOTIABLE RULES

1. **`decide()` NEVER branches on character identity.** There is exactly one
   decision function shared by every character. Personality lives entirely in
   data (dials + quirks). If you find yourself writing `if (id === 'dracula')`
   in `decide.ts`, the answer is a new dial or a quirk, not a branch. This is
   what makes 40 characters affordable.

2. **Tells are signal-plus-noise, never deterministic.** No single animation
   means anything on its own. Meaning lives only in *combinations* that pay
   off *during a live hand*. Everything else is deliberate ambient noise. A
   tell the player can learn once and be done with is a bug.

3. **Multiplayer avatar emotes must have ZERO correlation to the player's
   hand.** In single-player, tells are honest signals. In multiplayer, a tell
   tied to your real cards is an information leak that plays you against
   yourself. Cosmetic loop only, and ideally a different animation set so
   players don't try to read noise.

4. **Landscape orientation only.** Locked. Four opponents plus dealer plus
   your seat plus board plus controls does not fit portrait. Do not design,
   lay out, or prototype for portrait.

5. **Public domain only.** Every character must be verifiably out of
   copyright. Modern franchises (Star Wars, Star Trek, Alien, Doctor Who,
   Terminator, HAL 9000) are forbidden. See `ASSETS.md`.

6. **Fast-forward is PRESENTATION ONLY — never simulation.** The hand must
   resolve identically whether or not the player is fast-forwarding: same RNG
   draws, same decisions, same order. Speed scales the *presentation clock*
   (chip tweens, card timing, thinking pauses), never the game loop. Coupling
   these will produce desyncs and non-reproducible hands — this is a bug
   waiting to happen, so keep the two clocks separate from the start.
   - Voice lines are **cut** (not sped up or truncated) while fast-forwarding.
     Half-played speech sounds broken; silence reads as intentional.
   - Auto-cancels at the **showdown reveal** — NOT at pot collection. The
     reveal is where the player learns how an opponent played a hand they
     folded to, and it's the main source of reads on opponents. Also cancels
     when new cards are dealt.
   - Idle animations keep running at normal rate. Characters breathe normally
     while the chips fly.
   - Rationale: folded hands are the only pressure-free time the player has
     to study tells. A control that blanks the table would quietly gut the
     core mechanic. It's a fast-forward, not a skip.

## NOT BUILDING (do not add these back)

No chat, no quick chat, no emote button, no XP/levels/reputation score, no
reward-progress bars, no daily rewards, no energy, no currency, no IAP, no ads,
no leaderboards, no separate tutorial mode. These came from AI-generated
concept mockups importing free-to-play scaffolding from other poker apps.
Progression is **respect** (diegetic, per-table); unlocks come from beating
characters. If a UI element doesn't serve reading opponents, the tour, or the
story, it's noise on an already-busy landscape screen.

**The one exception is ONLINE play (the owner, November 2026):** play-money
chips, a twice-daily top-up to 2,000, chip packs (Release 2) and cosmetic
characters bought with chips exist there and only there (`ONLINE-PLAN.md`),
and so does one phone notification, a reminder when the top-up is due (the
owner, December 2026; `web/online/remind.ts`).
Everything else on this list stays out of online too: no chat, no emote
button, no leaderboards, no XP. The campaign never sees chips or a store.

## REPO LAYOUT

```
src/
  equity.ts       hand strength: Chen-ish preflop, Monte Carlo postflop
  personality.ts  Personality/Quirk/Tell types + the FROZEN Phase 2 cast
  quirks.ts       the generic, parameterised quirk library (data picks them)
  decide.ts       THE shared decision function. Read this first.
  game.ts         loop over poker-ts; stats, tilt, events, late ARRIVALS
  rng.ts          the one seeded RNG; state() is what makes saves resumable
  engine-guard.ts refuses to deal on an unpatched poker-ts (plays two
                  stacked hands first; Game and the web boot both call it)
  content.ts      loads data/ and builds Personalities; the only file that
                  knows where content lives (explicit imports, see gotchas)
  tour.ts         pure tour rules: unlocks, respect tiers, open tables
  director.ts     one sitting as the ROOM sees it: dialogue, respect flips,
                  marks, observations. Own seeded RNG. Event-driven.
  chatter.ts      callouts (what they say as they act: their own lines,
                  rationed, else most often a plain word from data/basic.json)
                  and needles, from PUBLIC information only; its own seeded stream
  marks.ts        mark (achievement) conditions, generic over data/marks.json
  save.ts         the save schema; mid-table state = seed + decision log
  sim.ts          `npm run sim [hands] [table|all]` — balance test (cash)
  play.ts         `npm run play [hands]` — watchable CLI with tells
  tourney.ts      `npm run tourney [tables] [table]` — every table must end
  pot-conservation.ts `npm run check:pots` — guards the poker-ts pot patch:
                  chips conserved AND paid to the right player
  hand-check.ts   `npm run check:hands` — poker-ts ranks hands as pokersolver does
  data-check.ts   `npm run check:data` — the type checker for content
  replay-check.ts `npm run check:replay` — save mid-hand, resume, identical
  loki-check.ts   `npm run check:loki` — the hidden six-seven event, forced (spoilers)
  visitor-check.ts `npm run check:visitor` — JFK's three-five arrival, forced (spoilers)
  phoenix-check.ts `npm run check:phoenix` — the Phoenix's gauntlet rules (spoilers)
  again-check.ts  `npm run check:again` — beginning again: only the tour starts
                  over, nothing won is taken (tour.ts beginAgain)
  other-check.ts  `npm run check:other` — Jekyll/Hyde: the 50/50 chair and the other half's return, forced
  look-check.ts   `npm run check:look` — Holmes's deerstalker: earned by beating him heads up again, forced
  roster.ts       `npm run roster` — regenerates ROSTER.md from data/
  reads.ts        `npm run reads` — how each character reads a bet (a report)
  headsup.ts      `npm run headsup [matches] [ids]` — who beats whom one on one,
                  ranked by a Bradley-Terry fit (a report, for difficulty)
data/
  characters/     one file per character: dials, quirks, tells, idles, profile
  tables/         one file per table: seats, champion, arrival, room, hook
  dialogue/       one file per table + dealer.json (Death's general lines)
                  + uninvited.json (the hidden guest's scenes; spoilers)
  marks.json      the ledger's marks (achievements), with generic conditions
  basic.json      the plain words anyone who speaks says as they act ("Fold.",
                  "I call."), voiced per character (no contractions: Death too)
  story.json      the invitation, the ending, the epigraph
web/
  app.ts          boot + hash router (#/tour, #/ledger/..., works from file://)
  store.ts        the Save, guarded; live-only persistence. The apps keep it
                  in native Preferences, the desktop in a file (preload
                  bridge), a browser in localStorage; the apps' and desktop's
                  old localStorage copy is brought across once, left as is
  online/         online play's client: config.ts (the real project,
                  legends-poker; ?emu or ?emu=HOST plays against the local
                  emulators; ?player=2 is a second account in one browser),
                  platform.ts (Steam/iOS/Android/web,
                  only for which figure is worn), telemetry.ts (anonymous
                  play statistics, queued; off against the emulators and
                  when Settings says so), net.ts (anonymous sign-in, the calls,
                  live reads of the table and your own cards), names.ts (a
                  guest name per player from their id, until display names),
                  appcheck.ts (App Check: App Attest / Play Integrity through
                  the native plugin, a Steam-ticket token on desktop,
                  reCAPTCHA Enterprise in a browser; off under ?emu),
                  remind.ts (the top-up reminder: a LOCAL notification at
                  the next window while the chips are under 2,000; the apps
                  only; fed by every wallet read and the table's stack),
                  cloudsave.ts (the campaign save follows the account: sent
                  at a table's end, looked at once the account is known;
                  another device's newer copy offered back, "Keep this
                  device's save or the account's?" (screens/cloud-save.ts),
                  taken quietly where nothing was played; never makes an
                  account; off in the unlocked test build),
                  keep.ts (keeping the account: Google and Apple linked
                  onto the anonymous user in a browser, Game Center /
                  Play Games / Apple / Google through the native plugin in
                  the apps, Steam's claim on desktop; a sign-in already on
                  another account offers the switch, never a merge;
                  ?emu&idp=NAME fakes the provider, the pane opens no popups;
                  an app offers only the sign-ins listed in READY, set up
                  and tried: none listed, no ask and no Settings entry)
  screens/online.ts  #/online: a table of two to five (quick play or a
                  private code). Draws what the server writes, sends intents,
                  ticks when dueAt passes; never works out a hand itself
                  (ONLINE-PLAN.md). Plays each move back with the campaign's
                  flights (fx.ts), your own move at once. Staged in a room:
                  every player in the figure they chose, driven only by the
                  public table and chance (rule 3), Death dealing
  screens/online-card.ts  Online's place on the MAP (#/tour/online): chips,
                  the ways to a table, the testing "Add 2,000 chips"
  screens/online-pick.ts  the figure picker before every seat (#/online/
                  pick/quick|start|join/CODE), with Random
  screens/online-words.ts  what they say, seatAs() (colour + first name),
                  shareCode() (the phone's share sheet, else the clipboard)
  screens/online-store.ts  the chip store (packs as buttons; free while
                  testing, closed otherwise: no payment is connected) and
                  stakeLine() ("Buy-in 10,000 · blinds 50/100")
  screens/online-keep.ts  "Keep your account": the ask (on the Online card
                  and after a purchase, only when the wallet says so,
                  "Not now" until there is more to lose) and its Settings
                  entry (what is linked; the sign-ins this copy offers)
  screens/online-remind.ts  the top-up reminder's ask (once, on the Online
                  card, the first time the chips are short) and its switch
  screens/        title, invitation, map+intro, open (the open table's
                  chairs), table, results, ledger, settings+about, ending.
                  table.ts keeps the 3b presentation queue
  fx.ts           flights: cards out of Death's hands, chips across the felt
  puppet/         the puppet player: bones, clips, face (blink, gaze, brows,
                  speech, idle), table-rail layering; stage.ts draws a room
                  and its figures under the table screen; see its README
  art/<id>/       a puppet: rig.json + images (GENERATED by pose_rig.py),
                  half/ (the table's half-size copies, web_half.py) and
                  anim.json (authored: face timing, clips, tell cues)
  art/rooms/<id>/ a staged room: backdrop, table, room.json (room_web.py)
  art/launch/     the launch screen's figures: CSS sprite sheets and
                  launch.css (GENERATED by art-tools/build/launch_frames.cjs)
  sound.ts        the table's card sounds and knocks, RECORDED (web/voice/
                  table/, a take at random) with the synthesised ones as the
                  fallback; the chips stay synthesised (the owner's ear); and
                  the voices: say(speaker, key) as a line's bubble goes up (a
                  callout never cuts off a line), hush() under fast-forward;
                  web/voice/index.json says which clips exist
  index.html      markup; style.css is landscape-only by design
  shims/          browser stand-ins for the node builtins poker-ts needs
  build.mjs       esbuild -> web/bundle.js (gitignored, regenerate it);
                  --minify for the apps (build:app): 2.4 MB, not 5.8
  serve.mjs       dependency-free static server; it stays (no Vite or React:
                  the owner, 9 December 2026)
  dist.mjs        assembles dist/ for the app: bundle, rooms, each puppet's
                  half/ and portrait (~120 MB of web/'s ~800; no bench)
ios/              the Capacitor iOS project (Xcode, Swift Package Manager);
                  landscape only. capacitor.config.json is at the root;
                  its `server` block PINS the apps' origins (never change it)
android/          the Capacitor Android project (Android Studio); landscape
                  only. `npm run android` builds dist/, syncs and opens it
desktop/          the Electron shell for Steam: loads dist/index.html from
                  disk, landscape window. `npm run desktop` runs it;
                  `npm run desktop:win|mac` packs it (electron-builder.json,
                  out/). steam.cjs + preload.cjs: a Steam Web API ticket for
                  the Steam figures, once steam.json names the app id; and
                  the campaign save, save.json in com.cddevs.legendspoker
                  under the system's app data folder (main.cjs)
ONLINE-PLAN.md    online play: build order, card-security rules, open decisions
OWNER-TODO.md     the running list of what only the owner can do or decide
                  (images, accounts, devices, decisions): keep it current
server/           the online backend, its own npm package (cd server; npm install)
  src/ledger.ts   the chip ledger's rules, PURE: wallet / escrow / debt, the
                  opening grant, the twice-daily top-up, reconcile()
  src/wallet.ts   runs a ledger request in one Firestore transaction,
                  idempotent by the entry id; writes a purchase's alert
  src/catalog.ts  the store's catalogue (versioned, stable ids, shared with
                  the client): the Stranger, five Fortune skins, three Steam,
                  and every campaign legend (`legend_<id>`, 100-500 chips by
                  table; the picker lists one once the save says the player
                  knocked them out: the owner, 9 December 2026), and the
                  Revenant (free like the Stranger, listed once the campaign
                  is begun again; `owns` counts any free item as everyone's).
                  Online a legend plays fidgets and public actions, never a tell
  src/beta.ts     the beta testers' figure (the Diver, `beta_tester`): the
                  hand that settles grants it to everyone dealt in while
                  testing, or before BETA_UNTIL; kept for good, never sold
  src/stakes.ts   the stakes (buy-in, FIXED blinds, 100 big blinds; one
                  quick-play pool each) and the chip packs, shared with the
                  client; a bust holds the seat REBUY_MS (tables.ts) to buy
                  back in (`rebuy`); `buyChips` grants a pack only while testing;
                  a wallet under 2,000 sits (or buys back in) at the smallest
                  stake with all it has (`seatWith`; the owner)
  src/store.ts    Steam grants from a ticket checked with Steam, one Steam
                  account per game account, an audit record per grant
  src/metrics.ts  analytics and fraud rules, PURE: the day's economy, who
                  holds the chips, two-party transfers and the flag rule,
                  the client event schema
  src/telemetry.ts  `track`: events COUNTED into daily_metrics/player_stats
  src/daily.ts    the daily job (economy, hands, supply check, fraud flags,
                  milestones), the weekly reconcile, the weekly summary
  src/alerts.ts   alerts raised once by id; mailed ones become `mail` docs
  src/admin.ts    the admin calls: the admin claim, all logged (a second
                  factor too only if REQUIRE_SECOND_FACTOR: off, the owner)
  src/account.ts  deleting an account: the ledger's close (a tombstone),
                  the player's data (the campaign save's copy too), then
                  the sign-in
  src/saves.ts    the campaign save kept per account (campaign_saves/{uid},
                  `campaignSave` and `putCampaignSave`): size and shape
                  checked, never read; a write over another device's newer
                  copy is refused ('conflict') for the game to ask
  src/links.ts    keeping an account, PURE but for two reads: what is
                  linked (the ID token's identities + Steam's claim), when
                  to ask (beta figure > a figure > chips over the 2,000
                  top-up; never new, never once linked), and the apps' switch
                  (switchToken: a native sign-in's ID token -> that
                  account's custom token)
  site/           Firebase Hosting: the public pages (privacy, terms,
                  support, account deletion; DRAFTS) and site/admin/, the
                  admin page (its script built from admin/src/)
  scripts/make-admin.ts  give an account the admin claim
  scripts/emulators.mjs  `npm run emulators`: local play, ONLINE_TESTING on
  src/hand.ts     one online hand, PURE: the record (setup + secure deck +
                  moves) rebuilds poker-ts on every request, as a save
                  resumes; intents checked, timeouts, view() / holeCards()
  src/tables.ts   quick play, five chairs, a hand from two players, joins
                  between hands, the fullest open table first; private tables
                  by a six-character code (real chips): one transaction
                  per request loads table + hand + accounts, applies hand.ts
                  and ledger.ts (settle()), writes it all; tick moves time on.
                  Screens check in every 20 s (presence/{uid}); 90 s quiet
                  and the player is taken off (ABSENT_MS), at any table
  src/index.ts    the Cloud Functions: wallet, quickSeat, act, tick, leave,
                  and a sweep every 5 minutes
  src/testing.ts  ONLINE_TESTING=1 in .env.<project>: every figure open and
                  "Add 2,000 chips" (addTestChips). OFF before launch
  src/appcheck.ts App Check's ONE switch (ENFORCE_APP_CHECK: monitoring, not
                  enforcing, until OWNER-TODO.md says so) and the Steam
                  build's token, minted from a Steam ticket
  build.mjs       bundles src/ AND the patched poker-ts from the repo root into
                  lib/index.js (left external, a deploy loads it unpatched)
  firestore.rules clients read their own account, entries, cards and
                  counters, and the public table; they write nothing
  test/ledger-check.ts  `npm run check:ledger` (root or server/): random
                  requests and retries, the book must reconcile every step
  test/online-hand-check.ts  `npm run check:online [hands]` (root): 10,000
                  server hands with cheats, retries, timeouts and a JSON round
                  trip per step; no card leaked, paid as the textbook says
  test/metrics-check.ts  `npm run check:metrics` (root or server/)
  test/appcheck-check.ts  `npm run check:appcheck` (root): every callable
                  takes the switch, the Steam token's rules, the client's gates
  test/links-check.ts  `npm run check:links` (root or server/): what is
                  linked, when to ask, the switch's refusals, the plugin's
                  wiring (alias, providers, no Facebook, the native gates)
  test/emulator-check.ts, test/table-emulator-check.ts, test/ops-emulator-check.ts,
  test/link-emulator-check.ts  `npm run check:emu`
                  (server/): races, tables, disconnects, every rule and the
                  functions end to end, in the local emulators (needs Java
                  11+; the demo-legendspoker project needs no account)
ROSTER.md         GENERATED casting book: never edit by hand
ART-PIPELINE.md   the art workflow, step by step, and the queue of characters
FIX-LATER.md      what we go back to: redraws, layout bugs, owed decisions
LAUNCH.md         the store pages, disclosures, forms and the staged playtest
ONLINE-CHARACTER-PROMPTS.md  GENERATED (art-tools/prompts/online_cast.py): the
                  eight online figures' prompts, drawn over the Stranger's poses
PLAYTEST.md       the October 2026 playthrough: what was fixed, what is next
ACT-OUT.md        the shot list: every stage direction the game tells and could show
art-tools/
  split_parts.py  cuts an AI-generated parts sheet into layers + parts.json
  cut_sheet.py    split_parts plus each kit's fixes as data (<id>_parts/cut.json):
                  pieces that touched, a prop drawn across the next head
  build_puppet.py init/render a layout to preview puppet assembly
  dracula_parts/  Dracula, Transylvania's champion (built; rig_spec.json);
                  old_parts/ is the pre-gothic parts kit
  seat_puppet.py  builds a seated three-quarter puppet from a small spec
                  (<id>_parts/seat.json): trims the cuffs, writes the layout
  faces_preview.py  a strip of every head swap on the seated puppet
  fdr_parts/, roosevelt_parts/, washington_parts/  the White House cast, each
                  with seat.json and <id>_layout.json; see each README
  jfk_parts/      JFK, the White House's hidden visitor (built; rig_spec.json);
                  jfk/ and sources/jfk_sheet_old.png are the old one-face kit
  phoenix_parts/  the Phoenix, the hidden heads-up opponent (built; rig_spec.json)
  loki_parts/     Loki, the uninvited guest (built; rig_spec.json; spoilers)
  diver_parts/    the Diver, the beta testers' online figure (built; no
                  tells, no face: the helmet nods to talk)
  avatar_parts/   the Stranger: the player's own figure at the finale, in
                  their colour (accent masks), and later the default ONLINE
                  avatar (built; cosmetic, no tells: rule 3); revenant.py
                  makes the Revenant from his images (ash grey, the colour
                  kept), his rig and clips reused (cast.ts)
  socrates_parts/, leonidas_parts/, medusa_parts/, cyclops_parts/,
                  odysseus_parts/  the Athens table (seats 1-4 and its late
                  champion): pose sheets, face sheet, pose_rig.json;
                  blackbeard_parts/, kidd_parts/, silver_parts/, davy_jones_parts/: the
                  Pirate Cove, the same way; merlin_parts/, lancelot_parts/,
                  green_knight_parts/, green_knight_bare_parts/, arthur_parts/: Camelot;
                  cerberus_parts/, scipio_parts/, spartacus_parts/, pope_parts/,
                  caesar_parts/: Rome (all built); nemo_parts/, javert_parts/, sherlock_parts/ (built),
                  sherlock_deerstalker_parts/, cheshire_cat_parts/:
                  Baker Street (all built); van_helsing_parts/, jekyll_parts/,
                  hyde_parts/, wolf_man_parts/,
                  headless_horseman_parts/ (built): Transylvania; monster_parts/ (rejected, a record);
                  astronaut_parts/, robot_parts/, the_ai_parts/ (built; the AI is
                  the Robot recoloured), martian_parts/, grey_alien_parts/ (built): the Station
  lincoln_parts/  Lincoln's kit, three-quarter, hats on and off (the hat tip),
                  arms resting along the rim: the model for the next sheets;
                  ik_split.py cuts his IK arm from a pose (the IK prototype)
  death_parts/    Death's kit (front-on dealer: deal, shuffle, deck, his card
                  back); death_layout.json assembles him
  angel_parts/    Pravuil, the Recording Angel, who deals the finale while Death plays
                  (the owner's call): built, front-on like Death's kit (two ferryman
                  draws rejected); death_avatar_parts/ is Death as a player
                  (built, three-quarter)
  voice/          voice lines (README.md): voices.json, a written ElevenLabs
                  Voice Design per speaker; voice.mjs (`npm run voice`) designs,
                  picks and voices every callout and line into web/voice/ with a
                  manifest; sounds.json, sound effects for the mute (Cerberus,
                  the Horseman; the Phoenix stays silent); narration has its own
                  voice. Every line is voiced (3,183 clips, December 2026). 30
                  voice slots: a fully voiced voice can be retired (`retire`),
                  nine were. The game plays them (sound.ts)
  prompts/        generators for the two art-prompt files below
                  (characters.mjs + parts.mjs, rooms.mjs)
  rooms/          finished room art: table.webp (the one table every room
                  shares) and a folder per venue: its backdrop, and its
                  pieces (pieces.json: the cut, where they stand, story
                  pieces and loops). white_house/, athens/, pirate_cove/, camelot/, rome/,
                  baker_street/, transylvania/
  mock_screen.py  draws the table screen with the current art: game first
  room_web.py     publishes a room to web/art/rooms/: its rim curve, chairs
                  and pieces (preview one: web/index.html?room=athens)
  web_half.py     the half-size puppet images the table screen loads
  face_rig.py     bakes a face-overlay sheet into seam-free eye/brow/mouth
                  layers on a master head
  build/          the build helpers: pose_boxes, corner_regs, fit_master,
                  frames_sheet (python), bench_shots, room_shot, table_shot
                  (playwright), store_shots.cjs (Electron: the store's
                  1920x1080 screenshots), app_icon.py (iOS AND Android)
  pose_rig.py     builds a puppet from complete pose drawings: one-piece
                  forearm+hand assets on elbow pivots (the White House
                  table's and Death's game rigs)
MOTION-SPEC.md    the animation parts list, tagged MECH/IDLE/BEAT/TELL
ASSETS.md         every free/CC0 source + licensing traps
CHARACTER-ART-PROMPTS.md  image prompts per character: a reference portrait,
                  then face / body / hands / props parts sheets
ROOM-ART-PROMPTS.md       per venue: backdrop plate, table and chair, moving
                  and story pieces, and the layer order for a room
```

Stack: Node 22, TypeScript, ESM, run via `tsx`. `poker-ts` v1.5.0 for rules
(exports a **named** `Table`, not default), `pokersolver` v2.1.4 for eval.

## CURRENT STATE

**Working:** the engine. Phases 1 and 2 are complete and pass their exit test
— three distinct play profiles emerge from one shared function. Representative
1000-hand run: Dracula VPIP 33.7 / AF 0.66 (tight trapper), Snowman VPIP 74.5
/ AF 0.24 (calling station), Cleopatra VPIP 62.7 / AF 3.18 (aggressive).
After bets started being read (ENGINE_VERSION 3), `npm run sim 2000`: Dracula
35.2 / 0.73, Snowman 75.1 / 0.23, Cleopatra 63.7 / 3.54 -- same three people.
After bets got reasons (ENGINE_VERSION 7): Dracula 18.4 / 0.67, Snowman
76.0 / 0.11, Cleopatra 53.0 / 3.18 -- still three, all a little tighter.

**Phase 3a is complete: the tournament model.** Stacks persist, players are
eliminated, blinds climb on a hand count (each table's `handsPerLevel`: 9 at
a five-seat table, 8 where a sixth player arrives and at the champions'
tables, 12 at the finale; the frozen Phase 2 instrument keeps 25), and a
table ends when one player holds every chip. 100/100 tables terminate with
zero stalls. `decide()` now
has a stack-depth term, so short stacks widen and push instead of folding
their way to death; it is neutral above 20bb, which is why the cash profiles
above are unchanged.

**Phase 3b is built: human seat + throwaway DOM table.** (It was played
against the frozen Phase 2 cast; the tour tables have since replaced that
cast in the web build — see below.) Action buttons are built from the
engine's legal actions, and the engine rejects an illegal action outright
rather than trusting the UI.

The piece worth keeping when this UI is thrown away is the **presentation
queue**, now in `web/screens/table.ts`: the engine resolves as fast as it can and pushes
events, the UI plays them back on its own clock, and the only place they meet
is a one-way wait before the player is asked to act. That is the separation
Phase 6's fast-forward needs. `?pace=0.1` scales the presentation clock and
nothing else — the hand resolves identically at any speed.

**Phase 3b's exit test is PASSED.** Played voluntarily, the three read as
different people without reading the code: Cleopatra smart, Dracula patient,
the Snowman calls everything — which maps exactly onto loose-aggressive-
adaptive, tight-passive trapper, and calling station. That is the whole
data-driven personality thesis confirmed by a person rather than a stats
table, and it is what makes character #33 nearly free.

**The shell, the tour and the save schema are built — ahead of the plan's
order, at the owner's request.** This is Phase 4's "screen shell early"
plus a first pass of Phase 7 and 9 *content*, all still without art:

- **Screens:** title → invitation (sign your name; onboarding without a
  tutorial) → tour map (**the owner's painted world map**, `web/art/map.webp`,
  source in `art-tools/map/`: a marker per table at its place, nudged into the
  sea with a thread where places crowd, off-map tables on the compass roses and
  the Station over the Pacific; `SPOTS` in map.ts. Tap one for its card: where,
  when, the hook, who sits there, your record, Take your seat / Open table /
  In the ledger. On a phone only the numerals show until one is chosen; the bar's
  right corner is kept for more modes, online, later) → table intro (Death's narration) → table → results →
  ledger / settings / about → ending. Hash-routed plain DOM, no framework.
- **All 12 tables playable:** the 8 story tables, Champions' Tables I and II
  ("The Hall of Doors"), the finale ("The Last Crossing", hidden from the
  map until it opens), and the Phoenix's hidden table (below). 36 roster characters + Death, all data. Late champions
  arrive per the design doc via `Arrival` rules in `game.ts`; Odysseus is
  missable. The Green Knight keeps his appointment: knocked out, he retakes
  his chair 20 hands later if the table is still going, at any table he sits
  at (`returns` in his character file; an Arrival whose `afterEliminationOf`
  is himself, so the event has `replaces === id`). **Open tables** unlock
  at cleared tables, and the PLAYER picks who sits (the owner: "mix and
  match at each location"): `web/screens/open.ts`, the open intro, shows
  the room's four chairs around Death, each a drawn portrait with arrows
  through everyone the player has PLAYED AGAINST (`met`; the owner's words,
  wider than the design doc's "beaten"; a never-met Odysseus is not there,
  the Phoenix still has to be beaten), and under them every face by table,
  tap to seat. One to four opponents; heads up against anyone is allowed;
  so is a man beside his other half or his own second look (the owner:
  Jekyll and Hyde, the Robot and the AI, two Green Knights, two Holmeses,
  "perfectly fine"; `isOpenCast` in tour.ts). **Second looks** sit as
  players of their own: `looks` in a character file (`LookData`) makes a
  copy under the look's puppet id, with its own nameplate and a mark that
  unlocks it -- the Green Knight unhelmed is **Bertilak** (his name in the
  poem; "The Return Blow"), Holmes in the deerstalker is **Sherlock** ("The
  Deerstalker"). Same dials, tells and callouts, no return or other half;
  never on the ROSTER or a table's seats (check:data); his play and his
  beating are kept on the original's ledger page (`ledgerId`). At an open
  table the earned hat is not put on Holmes: the pick says who wears it.
  "Deal me a table"
  deals a full one at random, one chair kept for the room. The picks are
  kept per table (`openChairs`), and the table is STAGED in its room with
  everyone in the chair they were put in, empty ones left empty
  (`chairs` in the active seat, `Stage.chairsFor`; presentation only, no
  ENGINE_VERSION bump). Nobody is crowned at an open table. Everything at
  the tour tables works there too (checked with both Holmeses and both
  halves seated, and with two chairs left empty): banners and chip stacks,
  tells held as poses with each look's own cues, the Menu (quitting ends the
  open sitting as a loss), the Dialogue setting.
  **Heads up, the player is SEEN** (the owner): pick ONE opponent and the
  table is laid out the finale's way, the player's figure in the left chair
  (the room's second of four), the opponent across in the third, Death
  dealing; the Pyre the same (an easter egg); two or more opponents play as
  before. `headsUp` in table.ts, `youAt`/`youAs` on the Stage (the finale's
  `you` from its room.json, or the heads-up chair). **Your figure** is chosen
  in the Ledger's Your Account (`figurePicker`, `settings.avatar`): the
  Stranger in the player's colour, or anyone beaten, Death (as
  `death_player`) once the finale is won (`avatarChoices`/`avatarPuppet` in
  shared.ts; a choice no longer earned falls back to the Stranger). It shows
  wherever the player is seen, the finale included; it acts out the player's
  actions and random fidgets, never a tell. Presentation only. **Its head is
  your face at every table** (the owner: so you see how you look, and it
  suits multiplayer): round, in a gilt ring at the left end of your banner,
  the Stranger's hat band in your colour (`avatarFace` in shared.ts: the
  portrait tinted through `accent/portrait.png`, which portraits.py cuts from
  the master head's mask; a canvas, never read back, for file://). The
  Ledger's figure picker shows the same faces, recoloured as you pick.
- **Dialogue system:** `src/director.ts` plays the established schema — intro,
  the one plant, pair banter, tiered player-directed lines, Death's asides,
  arrivals, heads-up, bust-outs, defeat — plus Holmes's `reads_you` (lines
  keyed to the PLAYER's observed habits: his signature, as data). ~1,500
  lines, **all draft**, written to the design doc's rules, not yet
  human-edited. Plus **callouts**: 720 short lines characters say as they
  fold/check/call/bet/raise/go all in (`callouts` in each character file;
  mute characters get `[gestures]`), rationed in `src/chatter.ts` (~1 per
  hand at a full table, ~1 per 5 hands heads-up), shown as a seat bubble on
  its own timer and cut under fast-forward. **Plain words** (the owner, once
  the voices played: "They need to talk more, basic stuff like 'I raise' 'I
  call' 'Fold' ... more often than not"): most actions the own lines leave
  silent say one of `data/basic.json`'s plain words in the speaker's voice
  (`BASIC_CHANCE`, about 0.5-0.85 by action; a check is still often a tap),
  not rationed and not counted against the own lines. Only someone whose
  own words for the action are not all gestures says them (data, not a
  branch), and the table shows one only if it can be HEARD: its clip
  exists, sound is on, and nobody is speaking (`sound.busy()`; a callout
  cuts off a plain word, a line cuts off anything, `SAY` in sound.ts). **Needles**: a pair's one-off
  exchange when one folded to the other's bet and the other won
  (`banter_pairs.<pair>.needles`). **Showdown lines**: `win` and `lose`
  pools in `callouts`, said once two hands are turned over and nobody else
  has spoken (`showdownWord` in director.ts, about 0.45 of the time, never
  two hands running). The cards are public by then, so these, and only
  these, may name a hand: this is where the puns live (Lincoln's "I do
  proclaim: this pot is mine"). A pool can name the winning hand
  (`win_flush`, `lose_full_house`: FDR's "the only thing you have to fear
  is the flush draw", Lincoln's full house that CAN stand), preferred when
  it fits, and **`beat_<id>`** is the winner's line for one loser in
  particular (Odysseus to the Cyclops: "You lost to Nobody"), said far
  more readily (0.85). **`reraised`**: said calling or raising when one's own bet was
  just raised over on that street (Teddy's Panama ditch), a reply, so it
  may follow the raiser's words. Each joke comes from the character's own
  legend, never a modern wink; Death stays dry. Written for the whole tour:
  the White House (the owner's dial), Athens (new pairs: Medusa and the
  Cyclops, Leonidas and the Cyclops, Socrates and Odysseus), the Pirate
  Cove (Blackbeard's "I'm on fire"), and since then Camelot, Rome, Baker
  Street, Transylvania, the Station and the guests (Loki's "Once I had to be
  a horse"), with `beat_` lines for the champions who meet again in the Hall
  of Doors (Washington to Odysseus: "I did not get lost"). The Phoenix is
  mute. All draft. None of this needs an ENGINE_VERSION bump.
- **Respect:** per table, points from pots / showdowns / knockouts, tiers at
  4 / 10 / 18, heads-up with the champion forces tier 2, a win forces tier 3.
  **The player is "Stranger" at every table and every tier** (the owner,
  December 2026: the earned names "felt weird, not like you're earning
  respect"). Nobody says the name the player signed; it stays on their
  banner throughout. The arc is in how "Stranger" is said, from an
  outsider's label to a name said with respect, and a tier is announced only
  by its first line: no toast (the design doc records the cost). Lines write
  "Stranger" out; check:data refuses `{name}`, `{nickname}` and `{title}`, so
  no line can say the signed name (and every such line can now be voiced).
- **The Ledger:** chosen from a sea, read over the whole screen (the owner:
  the swiped pages were "small and hard to read"; "like how the marks work").
  The Invited is every face at once, a group per table (a row per table on a
  phone), a blank for a chair at a sealed table, a late arrival not even that
  until met; the Tour is every room as a painted tile. A touch opens the entry
  in `viewer` (ledger.ts): a card over the whole screen, its portrait or room,
  name and status on the left, what it says on the right in type a size up,
  scrolling on its own; turned left and right by a swipe, the arrows at its
  sides or the arrow keys, closed by Close, Escape or the backdrop. The address
  follows (#/ledger/<tab>/<id> opens it). Marks are
  a grid of pictures, written ones first, each opening its entry on a card:
  each mark has one (`web/screens/mark-art.ts`, the owner: "images or
  something for each one"), made from art the game has: the face of whoever
  it is about, the room it was won in, the cards it was won with, chips, or a
  gold emblem (chair, skull, laurel, die...). A mark about a person or a
  table works out its picture from its condition; the rest are listed by id.
  Unwritten ones are grey; a face not yet met or a sealed room stays a
  question mark or a veil; the wax seal is pressed on the rim once written.
  Character pages (history, how they play in Death's voice,
  what YOU have seen them do in words, habits noted), venues, account,
  house rules, and **marks** — 52 achievements framed as Death's entries,
  including some for levity (six-nine is "Nice"; the owner's call, and the
  one meme-adjacent joke the tone rules allow). A `secret` mark is neither
  listed nor counted until earned; `hidden` (older) lists it as a blank.
- **The uninvited guest (hidden event — keep it out of every UI until it
  happens).** Win a pot holding a six and a seven and one eligible opponent
  says "six seven"; Death shows them out for the anachronism and Loki (role
  `guest`: on no table, off the ROSTER, Ledger page only once met) sits in
  that chair behind the same chips. `Banishment` in `game.ts`, built by
  `banishmentFor()`; lines in `data/dialogue/uninvited.json`; secret mark
  "Uninvited". Never at the finale, never the champion or the dealer, never
  anyone a late arrival waits on, once per sitting, never when Loki is
  already seated. Once met, he can be dealt in at open tables. He is the
  sequel's teaser (design doc, SEQUEL SLOT): he foreshadows, never explains.
  **With a chair EMPTY (ENGINE_VERSION 17; the owner's design)** nobody says
  it: Loki appears in the empty chair ("Someone called?"), Death asks the
  player "He was not invited. It is your table. Does he stay?", and the
  player answers (Let him stay / Show him out; `onGuestOffer` in Game, the
  answer kept in the save's `active.answers` so a resume replays it). Stay:
  he sits with the average stack (an arrival, `cause: 'summoned'`), one of
  the `stays` exchanges; out: one of `refused`, the chair stays empty. Both
  pools hint at the sequel (Odin, "my brother", other gods). Blocked while
  anyone is due a chair (`arrivalDue()`: a champion still to come, a
  triggered return), which keeps him rare. Secret marks "Your Table" and
  "Not Tonight" (`guest_answer`). check:loki forces both answers.
  **A reload in the middle of either scene plays it again** (`scene` in
  table.ts): the catch-up keeps the scene's lines, across the next deal for
  a banishment, until a saved decision or answer comes after them.
  **He plays well (ENGINE_VERSION 18; the owner: "kinda dog shit"):** still
  loose and aggressive (VPIP ~54 heads up, AF ~3), but bluffs 0.3 (was
  0.42), believes bets 0.8 (was 0.45), skill 0.76, check-raises, and tells
  his river story only into one or two players who fold 35% of the time
  (`river_bluff`'s `minFoldRate`, `maxOpponents`). Against scripted players
  (cash, 5,000-10,000 hands a pairing): four-handed with three of Rome he
  lost 131 bb/100 and now wins 72; with three of the White House he lost 91
  and now breaks even; heads up he went from 18 to 45.
- **Save/resume:** `npm run check:replay` is the exit test the plan asked
  for — save mid-hand, restore, play on, identical — and it passes on every
  table. Saved seats carry `ENGINE_VERSION`; see gotchas.
- **Noise dial:** exists (`noise`, 0–1). Presentation-only: an ambient idle
  scheduler shows idles and tell texts at that rate. Death is 0 with no tells.
- **The difficulty curve (ENGINE_VERSION 9): two axes, one idea -- reading.**
  (The owner: "each table should be harder ... Death needs to be #1 overall
  heads up ... without compromising the characters".) The style dials say
  what kind of player someone is; the **`skill`** dial (0-1) says how well
  they READ, and it rises table by table: 0 at the White House, 0.15 Athens,
  0.3 Pirate Cove, 0.45 Camelot, 0.55 Rome, 0.62 Baker Street, 0.68
  Transylvania, 0.74 the Station; a champion 0.05 above their table; Loki
  0.76; Death 1. At 0 a character plays exactly as ENGINE_VERSION 8 did. A
  skilled reader, in `game.ts` where equity is worked out:
  1. reads a bet in context (`readBet`): a first bet on the turn or river is
     a probe, far wider than its size says; barrels, flop raises, re-raises,
     overbets and postflop all-ins are narrower. Measured against what
     bettors really held; the plain read was off by 8-16 points of equity in
     raise wars (overrated) and 12 on river bets (underrated);
  2. reads the PLAYER (`Game.read`): how often you bet and fold, from a
     prior worth 30 actions at skill 0 and 6 at 1, as far as the reader
     adjusts to people at all (`adaptivity`). The player only: the legends
     know one another by reputation (the plain read). Reading one another
     this way moved the cast's own styles by up to ten points of VPIP (the
     Wolf Man tighter, the Robot looser, Holmes tighter). How often the
     players in a pot FOLD is read for everyone (it only sets bluffing,
     through adaptivity, and moved no style);
  3. reads tells (`readTell`): the same tell events the player sees, trusted
     by skill x (2 x reliability - 1). Death has none; nobody reads him;
  4. does not bluff again into someone who has raised them (`escalation` in
     decide: raise wars were where heads-up stacks were lost).
  Legibility runs the other way. The first three tables' tells were
  sharpened (reliability about 0.93 / 0.88 / 0.82, noise 0.05 / 0.1 / 0.15;
  later tables unchanged, down to about 0.55 and 0.5 at the Station), and
  there Death points out a tell that told the truth, once the cards are
  turned over (`lessons` in the table file: 0.9 / 0.5 / 0.25; the lines are
  `lessons` in dealer.json, filled with `{tell}`). One a hand, each
  character's tell once a sitting, never over the end of one. They teach a
  way of watching, never a rule.
  Nobody's style moved: in 3000-hand cash sims every character's VPIP is
  within about 3 points of ENGINE 8 and AF within about 0.2 (seed-to-seed
  noise is about 1).
  Result, heads-up ladder (`npm run headsup 24`): Death first at 63% (was
  8th at 53%), re-dialled for it (aggression 0.65, tightness 0.7, bluffs
  0.06; the design doc asks only that he be "unreadable, no tells,
  flawless"). Table averages: the White House 44%, tables 2-4 48-49%,
  tables 5-8 51-54%. Style still moves individuals by more than a table's
  step: Washington (51%) sits above Merlin, Lancelot and the Green Knight
  (45-48%); a calling station is weak one on one by nature. With a stand-in
  player in your chair who reads tells and bets like a skilled character,
  100 tables each: wins 33% at the White House, 15% at the Station (one in
  five is par).
- **The playtest (ENGINE_VERSION 15; PLAYTEST.md has the whole of it).** A
  bot played the tour through the real UI and beat Death on its first try, in
  13 hands; probe bots in the player's seat (tag, tag + tells, maniac,
  pusher, station, nit; ~5,000 sittings) found why. Fixed, all scaled by
  `skill` so the White House (skill 0) plays as it did:
  1. **Reading the player by what they show down** (`Game.read`): what their
     bets after the flop turned out to be (`shownStrength` in equity.ts,
     against the cast's 0.627, `SHOWN_BET`) and, before the flop, how often
     they raise and what their raises showed (`PFR` 0.228, `SHOWN_RAISE`
     0.417). The cast bluffs, so the plain read paid a player who only bets
     real hands off. Widening for a loose player is a power, not a multiple.
  2. `readBet` narrows preflop re-raises (x0.6 a raise after the first).
  3. In a hand DEALT heads up (`dealtIn` 2), with only the blind to call, a
     skilled player's equity moves from the strength score toward real
     heads-up equity, and the tight entry floor falls away with skill. Not
     when a full table folds round to the blinds: that loosened the cast by
     up to twelve points of VPIP.
  4. **Tells show on `TELL_RATE` (35%) of decisions, whatever the hand**
     (emitTell). They fired on every decision: a parade of poses, and a
     character with no "weak" tell gave himself away by keeping still.
  5. A hand over the value bar is always bet on the river; `patient` tests
     only raises over 3bb to call (at 4 Javert's VPIP went 25 -> 38); `committed` minds the price; AI bet
     sizes are rounded (fives, then 25s and 50s) in Game, not in decide().
  6. Death and the Phoenix lost `heads_up_pressure` (every extra bit of
     pressure made Death worse against a solid player); the Phoenix bluffs
     0.12 (was 0.24), aggression 0.65; Blackbeard 0.68 / 0.18 / skill 0.45,
     Caesar bluffs 0.18, skill 0.65.
  Result (first places per 100, TAG / TAG + tells): the finale 46/49 ->
  42/38 (300 each), Death still first on the heads-up ladder (58%, was
  64%), the Pyre 49/69 -> 53/48, Baker Street 36/22 -> 16/22, the Station
  7/12, the rest 13-29. The Pyre is still about even for a solid player.
  **Then ENGINE_VERSION 16, "Death needs to be very hard" (the owner):**
  the bluff share of the player's range is read from their showdowns
  (`loose` in Game, `equityVs(..., loose)`; it was a flat `RANGE_LOOSE`
  fifth), narrow ranges are drawn from enough candidates (`12 / range`, up to
  400), skill 0.75+ counts with more rollouts (`careful`: x4 at skill 1), and
  a skilled reader believes their read of the PLAYER as far as their skill
  (`belief = max(betRespect, skill)` for the player's bets; the cast keep
  `betRespect`, or full belief sank Death to 8th against the bluffing cast).
  Death 0.75 / tightness 0.7 / bluffs 0.1 / adaptivity 1, picked against the
  probes on 600 finales a setting. A solid TAG now wins ~25% of finales (a nit
  or station 3%, a maniac or an every-hand shover ~31%, about the floor at
  even stacks); the Phoenix ~41%; the ladder: the Phoenix 57%, Death 55%
  (within noise). The cast's styles held.
  Also since: table talk (`chatter`) plays on its own track over the next
  deal (`talkOn` in table.ts), **one voice at a time** (the owner: the Green
  Knight's return was lost under banter): a story line waits for the talk's
  line or any voice to finish (`quiet()`), and the talk waits while a story
  line is queued or up; Death's `comeback` line (dealer.json) for a
  player who doubled up from far behind; 37 of 41 `talk` frames rebuilt with
  the master head riding on them (the Cyclops, the Pope and Roosevelt still
  skip the gesture); ACT-OUT.md is the shot list of stage directions to act out.
  **What the art already had is wired** (the rows marked _wired_ there): a
  line or callout that says someone does something plays it, from `acts` in
  their anim.json (a line id or a callout's `pool.n` to clips in order;
  `@still` holds still, `name~` plays a held pose briskly; a callout's acts
  replace its action's clip; a parting line is acted before the chair
  empties; never a tell's clip: check:data). Death shuffles before the first
  hand dealt live; a lesson is his `watch_that` and then the tell again (the
  `lesson` on the line Beat). Rooms turn live (`turn` and `acts` in room.json,
  passed through by room_web.py; `Stage.setPresence(state, live)`): the
  Station's lights fail and come up amber, every pile of chips floats and
  falls (`weightless` in table.ts), and the room is itself again once the AI
  is out; Transylvania's fire sinks to a glow and "Nobody at the table moves"
  freezes the table (`Face.frozen`, `Stage.freeze`). Presentation only.
  On the table screen: **speech waits for the moving head** (`Face.heldBack`
  from `Puppet.mouthVisible()`: a whole-figure frame with its own drawn head
  hid the mouth for a third of every line), the mouth stops with its bubble,
  and a `talk` gesture that would hide the mouth is skipped (`hidesMouth`;
  41 of 44 do: they wait for a redraw with the moving head riding on the
  frame, Lincoln's way). Bubbles keep on screen, out of the notch and
  clear of the bar (Menu, fast-forward, hand count; `keepInView`): sideways
  while the pointer reaches the speaker, then beside the Menu with the pointer
  slanted back (seat 1), down over the speaker's own head only where they
  must; on a phone a line is wider (300 px), so shorter; the winning hand is named on the felt; heads-up losses no
  longer say "Second place"; places stop repeating when someone sits down
  mid-table; `ask()` in dom.ts replaces `confirm()`.
- **Fast-forward:** offered when folded / all in; presentation clock only;
  lines are cut, not sped; cancels at the showdown reveal and new deals.
- **Table motion and sound (an early slice of Phase 6):** Death shuffles and
  deals every card to every seat; blinds and bets slide from a stack to a
  chip pile in front of the seat; each street rakes them into the pot; the
  flop lands as three and turns one at a time; showdown hands flip over; an
  all-in is revealed FIRST and the board then runs out a street at a time;
  the pot slides to the winner. Every movement is on the presentation clock
  (pace and fast-forward scale it), zero in a resume replay and under
  Reduce motion. Sounds (riffle, deal, flip, chip clacks scaled to the bet,
  a knock for a check, muck, rake, your-turn) are generated, not recorded,
  with pitch jitter on every play; Settings has Sound and Volume. Audio
  unlocks on the first tap or key press anywhere.
- **The game's pieces grow with the screen** (the owner: cards and chips
  were "hard to see" on a monitor). `scaleGame` in table.ts sets `--s` from
  the window's height (1 up to a phone's 385 px, ~2.8 at 1080, the owner's
  4x from 1540 up) for the cards, chips and bet amounts, and `--s2` (half
  the growth) for the plates, their type, speech and the buttons; a straight
  4x at 1080 laid the board over your own cards. On the staged table your
  hand sits bottom left and the board starts under Death's plate. **A
  four-colour deck**: spades black, hearts red, diamonds blue, clubs green
  (a card's class is its suit).
- A pot nobody called is won **without showing**: the winner's cards stay
  face down. (The screen used to turn them up, a free read.)
- **The curtain call** (the owner: "something that lets you feel good that
  you won, and something that makes you feel good you lost"): the end of a
  table comes down OVER the felt (`curtainCall` in `web/screens/results.ts`),
  the room still breathing behind it, and plays in beats: the best hand the
  player took a pot with dealt in a fan, the verdict (gilded for a win), Death's
  word, the people who fell in the order they fell (their own drawn heads,
  `art-tools/build/portraits.py`, stamped Out 4th / Beaten / Outlasted, "by
  your hand" for a knockout), plain tallies (hands, pots, biggest pot,
  knockouts), the table's name for the player, then the ledger's gains. Gold
  dust falls on a win, ash rises on a loss; a loss leads with Rematch and what
  the player outlasted. A tap shows every beat at once; Reduce motion shows
  them still. The table screen counts the sitting from its events (`count` in
  table.ts, presentation only). `#/curtain/won|lost/:table` previews it from
  made-up numbers; `#/results` is the same panel as a page.
- **Begin again (the owner's prestige, December 2026).** Once the finale is
  won, Settings offers Begin again: the TOUR goes back to the first table
  (every later table sealed, respect a stranger's, a tour seat given up) and
  nothing won is taken (the owner: "never remove a player's characters they
  have unlocked or paid for or anything like that"): everyone met and beaten,
  marks and looks, the record and each table's tally, the open tables (kept
  open by `everCleared`: `firstClearedAt` survives), the Phoenix's gauntlet,
  the settings. `beginAgain` in tour.ts; `save.prestige` counts, never shown
  as a number; `priorLosses` keeps Death's welcome to each table as new
  (`lossesThisTour`). It earns the Revenant, the Stranger come back in ash
  grey, and the new tour is played as him (the owner: `settings.avatar` is
  set to him, changeable in the Ledger; `REVENANT` in shared.ts); online he
  is free like the Stranger, listed once begun again (`begunAgain` in
  catalog.ts; the server cannot see a campaign, so anyone may wear him who
  asks: cosmetic only). Also Death's second invitation
  (`invitation_again` in story.json, the name already signed) and the secret
  mark "The Second Invitation". Forget everything still erases the campaign
  whole; neither touches online chips or purchases. `npm run check:again`.

**Not started:** Rive integration, recorded audio and music, a real device.
**The table is laid out for a phone held sideways** (the owner, after the
first device test: "it is meant to be a mobile game"). **A Menu button, not
Leave** (the owner: cleaner, better on a phone): it pauses the table (the
presentation queue waits; the engine is ahead or waiting on you) and offers
Sound, Dialogue (All / Less / Story / Off), Table pace, the Log (a
computer only), Step away (the seat is kept, to the very hand) and Quit the
table (asks twice; the sitting ends as a loss, placed behind everyone still
seated, and the curtain call says you gave up your chair). Escape opens and
closes it. **Dialogue** filters table talk at presentation only: the director
marks asides, banter, needles and lines at the player `chatter` (Beat in
director.ts), and callouts are chatter too; Less shows about a third, one draw
per event so an exchange is heard whole; Story shows none; Off shows no line
at all, story lines included (arrivals and guests still take their chairs,
unexplained). **The log** is
off by default and offered only with a mouse (`canLog` in settings.ts:
`hover: hover` and `pointer: fine`); on, it sits in the room's top right
corner. It never shows tells, which are poses (below); otherwise it is a
screen-reader live region. On a staged table the room runs edge to edge, under the notch and the
home bar, and what the player touches keeps out of them (`--safe-*` in
style.css, `safeProbe` in table.ts). At phone height (460 px and under) the
bar floats over the ceiling, plates keep their height and are spread so none
overlap, the board sits below the plates it would reach, the pot beside it. **A seat is a
name-tag banner, not a box** (the owner: the boxes were "big character
blocks"; a box over the rim also hid the table edge and read as an empty
panel once its player folded): a gilt-edged ribbon with the name (gold while
they act), and under it their cards and their chips as a physical stack
(`drawTower` in fx.ts: a column per colour, as tall as the square root of
their share of the table's chips) with the count beside it, the last action
under that. A plate is as wide as what lies under its banner, and spread so
none overlap. Your own seat is the same at the bottom left, bigger: your
face at your banner's left end, rising above it, the banner over your stack
(above, not beside the chips: on a 667 px phone any width your seat takes
pushes the river card under the open raise panel), your two cards overlapping as a hand is held, well up
from the board's (the board is a size up too); where your seat would reach
the board on a short screen, the board moves right, and a bet that would lie
on your cards slides out toward its own side (`layoutStage`, `clearUnder`).
There are **no words for tells on the staged table** (the owner): the figure's
pose, held, is the tell (below); the words go only to the screen reader's
log. The plain table, where nobody is drawn, still shows them. The
turn prompt ("Check or bet") is hidden while the buttons say it. **Your
actions are colour-coded** (the owner): red gives the hand up (Fold), green
stays in it (Check, Call), gold puts chips in (Bet, Raise, and the raise
panel's confirm), lighter in that order so they read apart without colour. The raise
panel is a narrow column at the bottom right at every size, the amount on its
button ("Raise to 459"). **Its slider snaps to fives** (the owner; the least
raise and all in stay reachable exactly; the arrow keys move five) and has
some life: the bar fills green, through gold, to ember red as the bet nears
all in, the handle is a chip of that colour with the amount riding over it,
ticks mark ½ pot and pot, a light chip tick sounds as it moves (`sound.tick`),
and at all in it glows and the confirm turns ember ("All in 2,000"); while it is open the board slides left to stay
clear. Spoken bubbles go up and come down on a timer, so Reduce motion shows
them still instead of hiding them. The app turns off the web view's
scrolling and zoom (capacitor.config.json, index.html, style.css).
**Capacitor's iOS project is scaffolded** (the owner has a Mac now): `npm run
build:app` builds `dist/`, `npx cap sync ios` copies it into `ios/`, and on
the Mac `npx cap open ios` opens Xcode (signing: pick a Team in Signing &
Capabilities and Xcode makes the profile). `npm run ios` does all three.
The app has no bench: `#/puppet/<id>` needs the full-size images, which
`dist/` leaves out. **The icon is jovial** (the owner: Death's card back was "way too freaky"
for one): Arthur raising a toast (the owner's pick), from his own drawn
frame, on the green felt with a fan of the four-colour deck behind him, a
gold ring, no words. The launch
screen is the same icon small on the felt. **Then the launch screen** (the
owner: the grey screen while the app opened): `#boot` in index.html, Death
shuffling at his table with two guests drawn at random each launch (Lincoln
tipping his hat, Arthur's cup, the Cheshire Cat fading to his grin...), the
title on the felt, "Shuffling up...". It is plain HTML and CSS sprite sheets
(`art-tools/build/launch_frames.cjs` plays one clip of each puppet from the
bench, drops repeated frames and writes keyframes timing the rest, and places
each figure in the White House room's own chairs), so it moves from the first
paint, while the 4 MB bundle is still being read: index.html loads the bundle
only after that paint. `lift` in app.ts takes it down over the title after one
shuffle (2.8 s from page start) or at once on a tap; it is skipped when the page
opens on any route but the title (a reload in play, the bench) and with
`?boot=0`. `python3 art-tools/build/app_icon.py`
writes both into the Xcode asset catalogue (`CHOSEN` picks the design;
`--preview OUT` draws every design: Lincoln laughing or tipping his hat,
Arthur's toast or cheer, Lancelot cheering or fixing his hair, Teddy
cheering).
**Rive is shelved** (the owner: a hired animator is not affordable). The
brief and parts prompts written for one stay as a record
(`art-tools/roosevelt_parts/RIVE_PARTS.md`, `ANIMATION_BRIEF.md`, and his
six drawn parts sheets in `sources/rive_*.png`, which can feed his IK arms).
Animation goes the way of Washington's IK arms (below).

**Art direction (the owner's calls, from the FDR and Lincoln tests):** 2D
cut-out puppets in the bright cartoon style of those tests, not the dark
look of the table mock-ups. Characters sit waist-up around a ROUND table;
nothing below the table edge is ever seen (props go on the felt, in the
hands or on the body). Every opponent is drawn once at three-quarter view,
facing the table's centre, and mirrored for the other side; Death, dealing
from the far side, is front-on. The table layer's curved edge hides each
torso's lower half; forearms and hands resting on it sit above it. A puppet keeps
its own layer order (a sleeve can tuck under a cape); parts marked
`on_table` are drawn again over the table where they lie on it
(`build_puppet.py`, `mock_screen.py`).
**One table in every room: it is Death's table** (the owner's call), and the
room texts say so (the Cove's rum-tun lid, Camelot's curve of the Round Table,
the Station's bolted table and the finale's small table were reworded; at
Camelot the Round Table stands beyond it). `art-tools/rooms/table.webp`,
published once as `web/art/rooms/table.webp`. Rooms differ in their backdrop,
their story pieces and their light (`ROOM-ART-PROMPTS.md`); each backdrop is
drawn to the White House plate's camera, so the table, rim and chairs line up.
**Athens's room is built** (backdrop, the cup poured for Odysseus that is
drained once he arrives, flickering lamps). **Socrates is built**
(`#/puppet/socrates`, 25 clips): rest plus whole-figure frames with their own
drawn heads, placed by each drawing's rail. **Leonidas is built** the same
way (`#/puppet/leonidas`, 24 clips), and **the Cyclops** (`#/puppet/cyclops`,
24 clips, built a quarter bigger: the giant), and **Medusa**
(`#/puppet/medusa`, 24 clips, her snakes the tell surface), and **Odysseus**
(`#/puppet/odysseus`, 24 clips): **Athens is complete on the real table
screen.** A late champion's images preload with the room (`Stage.preload`),
and an `arrive` clip, if he has one, plays as he sits down (a clip asked for
before a figure has loaded waits for it).
A master head now runs below the collar (`cut_below`), or the join shows as
a dark seam.
Athens stays the plain table until all five have puppets.
`?room=athens` stages any table in it, to look at a room before its cast.
**The Pirate Cove is complete on the real table screen** too: its room
(flickering lanterns, glints on the water, a gull), **Kidd**
(`#/puppet/kidd`, 24 clips, seat 1), **Silver** (`#/puppet/silver`, 24 clips,
seat 2; Captain Flint is a prop on his shoulder, cut by colour), **Davy
Jones** (`#/puppet/davy_jones`, 24 clips, seat 3, mirrored; when his face
sinks into shadow the lantern nearest him gutters: `gutter` in anim.json)
and **Blackbeard** (`#/puppet/blackbeard`, 25 clips, seat 4). Their prompts
came from `<id>_parts/poses_spec.json` by `art-tools/prompts/poses.py`.
**Camelot's room is built** (candle wheels and sconces flicker; the hearth
fire and its sparks at the far left, on screens wider than 16:9);
`?room=camelot` previews it. **Merlin is built** (`#/puppet/merlin`, 24
clips, seat 1; his staff a prop cut by colour, over his head), rebuilt from
the navy redraw (the owner's pick); **Lancelot is
built** (`#/puppet/lancelot`, 24 clips, seat 2), the first drawn under the
style lock; **the Green Knight is built** (`#/puppet/green_knight` and
`#/puppet/green_knight_bare`, 24 clips each, seat 3, a quarter bigger), in TWO
looks (the owner's, and the design doc's "green armour"): helmed in green
plate, eyes in the visor slit, no mouth (he talks with helm and hands), a
red nick at his neck as he is knocked out; and after his return
(`green_knight_bare_parts/`), helm gone, beaten and colder (a human face, no
green skin: the owner; a bandaged neck, battered armour; his return lines
rewritten colder), a separate puppet the table seats when he comes back
(`RETURNED` in `web/puppet/cast.ts`). The helm has no mouth: a face with
`speech.nod` nods as it speaks. **Arthur is built** (`#/puppet/arthur`, 24
clips, seat 4): **Camelot is complete on the real table screen.**
**Rome has begun: Cerberus is built** (`#/puppet/cerberus`, 24 clips, seat 3,
a quarter bigger, the snakes kept as drawn). His master is the rest pose's
own three heads (the face sheet spaced them differently), with eyes and
muzzles on the middle head only; every head change is a whole-figure frame.
**Scipio is built** (`#/puppet/scipio`, 24 clips, seat 4, mirrored), the
ivory elephant by his right hand; his skin is the drawn rail's orange, so
`rail_orange` takes thresholds (`scipio_parts/README.md`).
**Spartacus is built** (`#/puppet/spartacus`, 24 clips, seat 1), the
shackle scar on his left wrist.
**The Pope is built** (`#/puppet/pope`, 24 clips, seat 2), his master the
rest pose's own head, as Cerberus's; his gold embroidery is the rail's
colour, so the rail test takes only long thin strips (`rail_long`).
**Caesar is built** (`#/puppet/caesar`, 24 clips, any chair, mirrored as
the seat needs; `arrive` sets the wreath on his head as he sits down):
**Rome is complete on the real table screen.**
**Baker Street's room is built** (`?room=baker_street`): the two gas-lamp
flames flicker in the gaps between seats 1-2 and 3-4, the coal fire by
Holmes's armchair at the far right (wider than 16:9 only). The V R sits at
58% across, high: a short screen's ceiling crop (`crop` 140) can take its top.
**Nemo is built** (`#/puppet/nemo`, 24 clips, seat 2; seat 1 until
ENGINE_VERSION 19), the great pearl on
the felt by his right hand (`keep_white` keeps its highlight).
**Javert is built** (`#/puppet/javert`, 24 clips, seat 4, mirrored; seat 2
until ENGINE_VERSION 19, when the table was reseated so the coats alternate
grey, blue, grey, blue: the owner), in a plain black
bicorne (the owner's call over a top hat: less recognisable).
**Holmes is built** (`#/puppet/sherlock`, 24 clips, seat 3, mirrored; seat 4,
nearest the fire, until ENGINE_VERSION 19),
bareheaded in his own sitting room (Javert asks about it, in banter). **His
deerstalker look is built too** (`#/puppet/sherlock_deerstalker`, 24 clips,
`"of": "sherlock"` in its anim.json, like `green_knight_bare`): the owner's
unlockable second look: once Holmes is unlocked, beating him heads up earns
the hat (the owner). Earning it is a mark, "The Deerstalker"
(`table_won_heads_up` with `rematch`: the last hand dealt was heads up with
him, the player won, and he was beaten before the sitting began; the director
reports `headsUpWith` and `beatenBefore` in its TableFacts). Once it is in the
ledger he wears it wherever he sits, curtain-call portrait included (`LOOKS` in
`web/puppet/cast.ts`, by mark), from the next sitting on: presentation only, no
ENGINE_VERSION bump. At an open table he is bareheaded and the hat is a pick
of its own ("Sherlock", a second look), so two Holmeses can sit at once. `npm run check:look` forces it.
**The Cheshire Cat takes Alice's chair** (the owner's call, ENGINE_VERSION
12: the Alice sheets drew as Disney's; seat 3 then, seat 1 since 19, where
the dark curtain behind him shows him better than the wall did). The design doc had
rejected him as unreadable; his tells answer that: his tail, eyes blinking one
at a time, and vanishing tail first, grin last (reliability ~0.8, the reading
table's legible guest). Loose and aggressive (3000 cash hands: VPIP 50, AF
1.4), the table's donor at -180 to -240 bb/100 (Alice was -91). His
dialogue replaced hers line for line; draft like the rest. **He is built**
(`#/puppet/cheshire_cat`, 24 clips), redrawn gothic the Wolf Man's way (his
Cerberus-style sheets are in `sources/old_style/`), with the big win and the
crushing loss; vanished parts are drawn as plain white, the grin left alone is
placed where his mouth is at rest, warped onto his three-quarter face's own
mouth line (`grin.py`, the owner: the face was at an angle, the grin level),
and he talks through the grin. He
PHASES out and back in (the owner: like a figure leaving its chair), his
`fade` clip's swaps fading 0.9 s each, back to back (the owner: no sitting
in the half-vanished drawing between them), the grin held clear of
the fades (tell_hold.py skips a fading swap), and played back at his own pace
after the hold (`snap: 1`):
**Baker Street is complete on the real table screen.**
**Transylvania has begun: Van Helsing is built** (`#/puppet/van_helsing`, 25
clips, seat 1), redrawn gothic like the rest of his table (his flat-cartoon
sheets are in `sources/old_style/`), his doctor's bag on the felt by his left
elbow, his spectacles the strong tell (off, polished, back on). **Transylvania's room is built**
(`?room=transylvania`): Dracula watches from the chair by the fire at 73%
across (a presence piece, mirrored to face the table) until he sits down;
the hearth fire flickers at the far right (wider than 16:9 only), the
candelabrum's three flames at 39%.
**Jekyll and Hyde take Frankenstein's Monster's chair** (the owner's
call, ENGINE_VERSION 13: the Monster's gothic sheet read as a handsome actor,
kept in `monster_parts/sources/rejected/`), now seat 4, mirrored (seat 2
until ENGINE_VERSION 20, when the chair and the Horseman swapped: the owner,
Van Helsing and Jekyll looked too alike side by side). ONE chair, TWO men: each sitting
deals Jekyll OR Hyde, 50/50, tossed once from the sitting's seed
(`sittingSeats` in content.ts; the save keeps the seats it was dealt). At an
open table the player picks, and may seat both. Once Dracula has sat down and the one dealt
in is knocked out, the OTHER walks back in to an empty chair the next time
the player WINS a pot holding the same two ranks as the hand that knocked him
out, whoever's hand that was (the player's or an AI's; ranks, not suits; a
later win, never the knockout itself): `other` in both character files, an
Arrival with `onHumanWinLike` + `afterArrivalOf` in game.ts, `npm run
check:other` forces it both ways round. It is a pure surprise (the owner,
December 2026: "excessively rare"): no line hints at it, and when it happens
the secret mark "The Other Half" is written (a `returned` condition naming
both). Jekyll is tight and apologetic (3000
cash hands: VPIP 24, AF 0.4), Hyde loose and aggressive (VPIP 62, AF 2.1);
`npm run sim` now runs a two-man chair's table twice, once with each. Both are
built (`#/puppet/jekyll`, `#/puppet/hyde`, 24 clips each), the first gothic
puppets (the Horseman's style); Hyde at 0.88 scale, small as Stevenson has
him, in Jekyll's coat; his sheets' table edge arcs up between his arms, cut by
pose_rig's `fill_rail`. **The Wolf Man is built** (`#/puppet/wolf_man`, 24
clips, seat 3, mirrored), redrawn gothic (his Cerberus-style sheets were never
built): a real wolf's head, his ears the tell surface, a howl for a big win.
**The Headless Horseman is built** (`#/puppet/headless_horseman`, 24 clips,
seat 2; seat 4, mirrored, until ENGINE_VERSION 20): a pumpkin on his collar is
his face, and its candle the tell surface (burning brighter, guttering); he talks by the light in his own
carving brightening, and never blinks. **Count Dracula is built**
(`#/puppet/dracula`, 24 clips, any chair, mirrored as the seat needs), in the
owner's look (young, caped, red-eyed, fanged; the cape is the 1927 stage
play's, ASSETS.md), his chalice on the felt; `arrive` sweeps his cape back as he
sits. **Transylvania is complete on the real table screen**, his arrival
included.
**The Station has begun: the Astronaut is built** (`#/puppet/astronaut`, 24
clips, seat 4, mirrored), a man (the owner's call), his helmet on the felt; his
sheets are the Station's style baseline (the Grey's first sheets drew airbrushed).
**The Robot is built** (`#/puppet/robot`, 24 clips, seat 3, mirrored): its chest
lamp, eye lamps and grille are the tell surface; it talks by its own grille
lighting up. **The AI is built** (`#/puppet/the_ai`, 27 clips): the Robot taken
over (the owner: "just change its glow"), made from the Robot's built images by
`art-tools/the_ai_parts/recolour.py`: its chest lamp a pale, cold white lens
(never red: HAL), its eye-lamps dark; its tells are the lens narrowing and
dimming (two frames made from the Robot's), `arrive` the slumped body sitting
back up in the Robot's chair. **The Station's room is built** (`?room=station`):
the open ceiling lens stands in its socket while the AI watches (and comes
down into view where a short screen cuts the ceiling off: `hang` on the
piece), and at the turn the room swaps to `after.webp` (lamps off, amber, never red; `backdropAfter` in
room.json, drawn once the presence is 'after', so a resumed sitting lands in
the right room). **The Martian is built** (`#/puppet/martian`, 24 clips, seat 2):
Wells's head in a brass seat, its two bunches of tentacles lying on the felt as
its forearms, its tentacles and odd blinking eyes the tell surface. **The Grey
is built** (`#/puppet/grey_alien`, 24 clips, seat 1), from the redrawn sheets:
its mouth never moves, so its face pieces are made from its own head
(`grey_alien_parts/eyes.py`): the sideways membrane (its blink, rare, and its
strong tell) and a glow in its eyes when it speaks. **The Station is complete on
the real table screen**, the turn included: the Robot knocked out, the room goes
amber and the AI sits down in its chair.
**The Phoenix is built** (`#/puppet/phoenix`, 24 clips, the Pyre's one chair):
the Station's graphic-novel style, its wings its forearms, its crest the tell
surface (flaring, dimming to embers), a beak that opens as Death translates, and
it burns down when knocked out. **Every room is built, and every table is
staged on the real table screen** (`#/intro/<table>`): the Pyre (heads up: the
Phoenix at seat 3's place, beside the rising sun), the Hall of Doors (two
plates of one room: `champions_1` with the left doors open, `champions_2` the
right), and the Last Crossing, in its own format (the owner's call): the one
time the player is SEEN, the Stranger (`#/puppet/stranger`) in the left chair
with the scarf, hat band and cuffs in the colour the player picks in Settings
("Your colour": baked masks tinted at load, `web/puppet/accent.ts`); Death as a
player (`#/puppet/death_player`, three-quarter, mirrored) in the right; and
**Pravuil, the Recording Angel** (`#/puppet/pravuil`, front-on, the dealer's
clips) dealing between them. "Pravuil keeps the books. Someone has to witness
this." The room says so in data (`dealerId`, `dealerName`, `cast`, `you`,
`youAs` in room.json, from pieces.json); Death's lines come from his chair
wherever he is seated, and the Stranger acts out the player's own actions,
peeks, wins and losses and fidgets at random: never a tell. A heads-up room
gives its own chairs in pieces.json (`seats`). The single-player game's art is
complete; Death and the Stranger as ONLINE avatars wait on online (FIX-LATER.md).
**Rome's room is built** (`?room=rome`), from the redrawn plate (the
first put both braziers behind seats 1 and 4; the prompt now gives exact
places): the brazier fires flicker in the gaps between seats 1-2 and 3-4,
and Caesar's wreath waits on the cushion in the niche by the door until he
arrives. The niche came out at 37%, behind seat 2's head, so the wreath
shows mostly once that chair is empty.
**The style lock** (the owner: Davy Jones and Merlin
drifted from the presidents' cartoon toward detailed illustration): each
character's first prompt used to borrow the LAST character's sheet, so the
style drifted a step each time. Now `poses.py` (`"style_lock": true`) names
one fixed style reference, Washington's pose sheet A, attached to every
prompt, and says the style in words (few lines, big smooth shapes, flat
colour, no texture). The redrawn Merlin is back in the presidents' style.
`CHARACTER-ART-PROMPTS.md` carries all of this, and every character is to be
redrawn under it. Lincoln was the first kit drawn that way (flat cartoon
style, the owner's pick); the whole White House table (Lincoln, FDR,
Roosevelt, Washington) is now built, all by `seat_puppet.py`, from
three-quarter expression sheets drawn to one layout (four heads each way,
cut by `cut_sheet.py`). Lincoln has his hatted heads and the same heads bare,
so he can tip his hat. **Arms rest along the table's edge, hands together
in front** (`"pose": "rim"`; the owner's sheets add seated reference poses
and draw forearms as plain tubes): all four are built that way, from rigging
sheets in Lincoln's layout. FDR has his naval cape back; Roosevelt has no
cigar (he did not smoke; FDR's holder is the table's one thing in a mouth).
**Animation has started: Lincoln (approved by the owner), then Washington.** `web/puppet/` is a generic canvas puppet
player: the pose is rebuilt from rest every frame and the face and each clip
add to it, so face and arms are independent and a clip that ends at zero
returns exactly to rest. Shapes swap, never cross-fade (no mouth ghosts),
unless a swap asks to fade (a third number: the seconds it takes; the
Cheshire Cat phasing out of his chair, clip.ts);
limbs rotate about elbow and wrist and may only foreshorten, never stretch.
Lincoln has blinks, gaze, brows, letter-driven speech, idle sway and breath,
and 26 clips: every poker action, his three tells beside their decoys
(beard / chin, leaning back / stretching, the small smile / amused), the hat
tip and greeting, and his beats. There is no clock in the White House room
(the owner): his clock-glance idle, the room's mantel clock and its ticking
were cut. His laced hands mean any gesture moves both arms, so
apart from the check every pose is a whole-figure frame, with the master head
riding on it or, where a hand is at his face or hat, its own drawn head. His puppet is built by `art-tools/pose_rig.py` from
the complete pose drawings (the owner's call: they are the source of truth):
each forearm, cuff and hand is ONE piece turning about the elbow (no wrist
joint), alternate pieces from other poses registered to hang on the same
elbow, the upper arms drawn over the joints, the rest pose validated against
its drawing. The laced hands of his rest pose cannot be parted, so the check
changes arm pieces at the start and end of the lift. Sheets B and C were
drawn at other sizes, so their poses carry a hand-set placement (`reg`). Preview it at `#/puppet/lincoln` (the bench: trigger,
loop, slow, scrub, beside the reference pose).
Washington is built the same way from his four pose sheets and face sheet
(`#/puppet/washington`), with all 23 clips: every poker action, his three
tells beside their decoys, and his beats. His hands rest apart, so a one-arm
gesture changes only that forearm, in the air. Poses that move his whole body
(bet, all in, collect, the heads-up lean) are whole-figure frames placed by
the table, with the master head moved onto their neck. His master head
replaces the poses' head outright (`replace_head`). FDR is built the same
way (`#/puppet/fdr`, 23 clips), his cigarette holder its own piece on its own
bone so his strong tell (holder up) is a tilt; his sheet B was redrawn after
the first drew Washington's lace cuffs. Death, the dealer, is built the same
way (`#/puppet/death`, 26 clips: the deal to either side and to you, burn,
flop, turn, shuffle, cut, rake, the pot to each side, the lesson gesture, the
guest's way out, heads-up steepled fingers, head turns, and the finale's own
actions); front-on, under a robe, so every pose is a whole-figure frame with
his talking head riding on it (cut-out hands did not meet his sleeves), and
his jaw talks. Roosevelt is built the same way (`#/puppet/roosevelt`, 24
clips): the whole White House table and its dealer are now animated puppets.
**They play on the real table screen** (`web/puppet/stage.ts`): a table whose
room is drawn (`ROOMS` in `web/puppet/cast.ts`) with a puppet for everyone
dealt in is STAGED, the room and figures on a canvas under the felt and the
game's plates, cards and chips over them; anywhere else keeps the plain
table. The figures act out only what the screen already shows: each
opponent's action, peeking at the deal, showing at showdown, reacting to a
win by its size (the owner: raking the pot in is the chips' job, and lame; an
ordinary pot is `win_small`, a nod and a smile built from the head and mouth
every puppet has, `art-tools/build/win_small.py`; a pot worth most of the
stack is the big win, `win_big`, hands raised, from a reactions sheet E (every
puppet has one: `art-tools/build/reactions_sheet.py`, ART-PIPELINE.md)),
losing a contested pot (`lose_big`, the crushing loss, the same way), going out, the
heads-up lean; Death deals (from his
deck: the card flights start there), lays the flop and turn, pushes each pot
toward its winner, shows the guest out; lips move to callouts and lines; a
tell or idle is acted by its WORDS (`cues` in anim.json, held to the
character's data by check:data), real tell and ambient noise alike, **held
on their pose 2.5 s, then snapping back** (the owner: "held for a few seconds
so that it's obvious he moved, then snap back, and if you miss it, oh well";
`hold` in the clip, `art-tools/build/tell_hold.py`; after the hold the rest
of the clip plays at `SNAP` = 3x, player.ts): every cued clip and fidget
alike, never the tells alone, or length would be the tell. A held gesture is
never cut short by the next action (`cue` in stage.ts: the action waits, and
is dropped if stale), or the ones cut short would be the noise. One at a time
(no ambient gesture starts while another seat's is playing), plus
wordless fidgets and decoys (`fidgets`). Clips run at the pace setting and
are never started in a resume's catch-up; an action's clip is never started
under fast-forward, but a gesture is (`gesture` in table.ts: folded hands are
when the table is watched, rule 6); an idle never interrupts anything; Reduce motion stops sway and breath. **Every figure
is alive at rest** (the owner: "living figures"): blinks, glances, breathing
(1.3% of the torso), head sway (1.1 degrees) and a slow weight shift of the
whole upper body (0.45 degrees about the table line; `sway.body`), Death at
half that, all set by `art-tools/build/life.py`. Going out, a figure plays
its `knocked_out` clip if it has one, then **fades from the chair** (0.8 s,
stage.ts; the owner: a line, then gone); a puppet with no heads-up drawing
leans in from its rest pose (`art-tools/build/fallback_clips.py`).
`python3 art-tools/build/puppet_audit.py` holds all 43 puppets to the same
list and prints 0 missing. The table
loads half-size images (decoded, the five full-size puppets are ~350 MB).
**IK arms, the owner's pick: Washington's way.** A two-bone IK arm on the
same Canvas 2D puppet player (`web/puppet/ik.ts`, `web/puppet/README.md`),
ON by default (`?ik=0` for the old clips). Two ways to make the parts were
tried side by side, and the owner chose hands DRAWN AS PARTS: Washington's
rigging-parts sheet (`art-tools/washington_parts/RIG_PARTS.md`, built by
`ik_build.py`; eight `_ik` clips: check, tap, peek, call, fold, show,
square, talk) over Lincoln's arm cut from a pose drawing (retired: his cast
entry no longer loads it; `ik_split.py` and his `ik.json` stay as a record).
The elbow bends to put the hand on the felt and returns exactly to rest; a
cut-short clip hands back over 0.15 s instead of snapping; a chain's `under`
image covers the smear a pose-built body has where the resting arm lay.
`#/iktest` shows Washington in seats 1 and 4; `npx tsx web/puppet/ik-check.ts`
checks every `_ik` clip. Each next character needs a rigging-parts sheet.
**Layering rule for the table screen:** the room's table covers a puppet only
below the puppet's own table line as well as below the rim (see
`web/puppet/README.md`); the end seats' rim curves up above the drawn rail.
**JFK is the White House's hidden visitor (ENGINE_VERSION 11; the owner's
call, which settles the rule 5 question his 1963 death raised: a real person
is a likeness question, not a copyright one; see ASSETS.md).** Win a pot at
the White House holding a three and a five while a chair stands empty, and
the thirty-fifth president walks in and sits in it with an average stack
(`visitor` in the table file; an Arrival with `onHumanWin` in game.ts; his
entrance is `visitor_arrival` and his banter `jfk_table` in the White House
dialogue). Tour and open tables alike, once a sitting, never if he is already
seated, never if the win ended the table. Role `guest`: off the ROSTER and the
map, a Ledger page once met, dealt in at open tables after that, secret mark
"Thirty-Five". `npm run check:visitor` forces it. Always "thirty-five", never
"3/5", which at a table with Washington and Lincoln reads as the Three-Fifths
Clause; and nothing ever refers to his death. His old seat_puppet kit has one
face; **the style-locked redraw is built** (`#/puppet/jfk`, 25 clips, from
`jfk_parts/POSES.md`): hands empty, the big win (fists raised) and the
crushing loss (a hand over his eyes) among his 24 poses, an `arrive` clip as
he walks in, any chair, mirrored as the seat needs. **Loki is built** the same
way (`#/puppet/loki`, 26 clips; his half smile and amber eyes are face swaps)
and plays `arrive` as he takes the banished player's chair. Both guests'
kits are written by `art-tools/build/rig_from_spec.py` from a short
`rig_spec.json`, the master their rest pose's own head
(`art-tools/build/own_master.py`).
**The Phoenix is the hidden grind (the owner's design: "a very rare character
to unlock").** Finish SECOND at all eight story tables (tour sittings, any
order, `save.phoenix.seconds`), then win the eighth, and its table opens: The
Pyre (`kind: 'hidden'`, `data/tables/pyre.json`, the temple of the Sun at
Heliopolis), one heads-up sitting, dealt by Death. Beat it and it is unlocked
(a guest with `unlockedBy: 'beaten'`, so meeting it is not enough to deal it
in at open tables; secret mark "From the Ashes"); lose and the gauntlet
RESETS: every second place forgotten, the pyre closed. Once beaten it never
reopens. Rules in `advanceGauntlet` (tour.ts), checked by `npm run
check:phoenix`; the results screen marks each step (the eighth second, the
opening, the reset). It is mute (Death translates), never tilts, and is the
second-best heads-up player in the game: 55% against Death 58% (`npm run
headsup 30` with the late champions). Its prompts: `phoenix_parts/POSES.md`;
its room: ROOM-ART-PROMPTS.md.
Lincoln wears his hat at all times. Death wears a black hooded robe with a
purple lining and a gold skull brooch (the owner's call, over the drafted grey
shroud); rooms keep enough light behind him that the black reads.
**The screen is game first** (the owner): laid out for 16:9, wider phones
show more backdrop. Five figures across the top half (Death dead centre,
furthest back), each about a fifth of the width, so a face is ~40 points on a
small phone and tells must be big shapes (props, hands, head). The felt fills
the bottom half and carries the whole game. `art-tools/mock_screen.py` checks
new art against that layout.

## KNOWN GAPS AND SIMPLIFICATIONS

- **The tell model is still one signal per decision** (`emitTell`, on
  `TELL_RATE` of them since ENGINE_VERSION 15) plus ambient noise. The design doc's real model — meaning only in COMBINATIONS
  during a live hand — is Phase 7's cluster logic and needs the Rive rig,
  which is shelved. **The owner, 9 December 2026:** a tell is very hard to
  pick up at the speed the figures move; make them more obvious.
  `claude/clearer-tells` (#13) holds every gesture about 4 s (was 2.5):
  in TestFlight 1.1 (3), not merged.
- **All content is draft.** Profiles, table text and dialogue were written to
  the design doc's rules and pass `check:data`, but no human has edited them.
  The facts below were checked against the primary texts (Gutenberg,
  Founders Online, Plutarch, Suetonius, the Eddas) and hold; four slips
  were fixed (the Edinburgh doctor came after the trampling; Washington's
  swearing order is 1775 as well as 1776; Caesar swam Alexandria's harbour;
  the kernels' smell hung in the air). JFK's "not the Republican answer"
  line was cut (the owner: no partisan lines about political parties, at all;
  history in a profile, like Teddy's third-party run, is not a line). Flagged were: Kidd's exclusion from the 1698 pardon,
  Javert's mother as a "tireuse de cartes", the Transylvania references
  (Lucy's four transfusions, "King Laugh", Van Helsing's rifle). From the
  banter pass: Kidd's bucket, Silver's "immortal Hawke" (Treasure Island
  ch. 7), Crassus standing surety for Caesar's debts, Washington's 1776
  order against swearing, Lincoln's 1842 line on the name of Washington,
  the Sussex Vampire index entries, the Long Island
  retreat. From Jekyll and Hyde's lines: Enfield's "about as emotional as a
  bagpipe" Sawbones, Dracula's Piccadilly house, the Count able to "grow and
  become small", Lanyon's phial of "blood-red liquor", "the smell of kernels"
  at Hyde's death.
- **The staged table (first pass) has gaps.** Someone without a puppet who
  sits down mid-table would leave the chair empty, plate only (both guests,
  JFK and Loki, now have puppets, and so does the Phoenix). Death's `rake`
  and `thumb` frames still draw chips and a card of their own; the deal now
  plays ONE deal clip a hand (its side by turns), timed so the thumbed card
  leaves as the first flight does, and the cards fly from just under his
  plate, never across it. Fixed since: every bubble (lines, narration,
  Death's line, callouts) is up on a timer as well as its animation, so
  Reduce motion shows it still, and a new bubble takes down any it would
  cover (`showBubble` in table.ts); bets lie under their plate, moved out
  toward their own side where they would lie on the board or your cards
  (`clearUnder`); the table bar grows with the screen; a window narrower
  than 16:9 carries the room's ceiling up into the dark (stage.ts); and
  nothing is dealt until the room is drawn (5 s at most). On the smallest
  phone (667x375) the board sits right of your cards, and at the river an
  open raise panel covers the pot (the board slides left only as far as
  your cards).
- **Roster count is 36, not 32.** The v4 table lists 5 characters at Athens,
  Transylvania and the Station (4 seats + a late champion), and Rome now has
  them too: **Scipio Africanus holds Rome's fourth chair** (the owner's call,
  ENGINE_VERSION 10), the "fourth NPC holding the chair" the design doc's rule
  asks for. Caesar still takes the first chair to come free. Scipio is the
  table's tight reader (3000 cash hands: VPIP 22, AF 1.2, against Spartacus
  44 / 1.6, the Pope 30 / 1.4, Cerberus 29 / 0.9, Caesar 39 / 1.8); his tell
  surface is an ivory elephant from Zama. His lines are draft like the rest.
- **Dials are tuned on 3000-hand cash sims** per table (`npm run sim 3000
  all`) — enough for VPIP/AF, not for win rates. Retune on more hands. The
  early tables keep deliberate caricatures (Roosevelt, Lancelot, the Cyclops
  lose heavily to bots) because beginner tables should be exploitable.
- **Bot-against-bot heads-up is mostly the cards.** Matches last 10-35
  hands and are settled by a few early all-ins. The ENGINE 8 ladder's spread
  (44-58%) was mostly noise: pairs differed by 11.4 points against 10.2 from
  luck alone. An experiment (never shipped) that let one side SEE the other's
  cards won only 68-80% of mirror matches; reading bets better was worth
  about nothing on its own; position awareness, thinner value against
  stations and trusting big bets more were tried as parts of skill and
  dropped (no gain in mirror or probe tests; position made Washington fold
  more to a maniac). What separates players here is reading tells, which is
  why the legibility curve and the skill curve had to move together. For
  "is this character hard to exploit", test against probes (a bully, a nit,
  a station, a regular) rather than against the cast.
- **Late arrivals never take the player's chair.** Caesar (Rome,
  `afterEliminations: 1`) took the first empty chair, so a player who went
  out first found Caesar in their seat and played on as him, no loss
  recorded; Dracula could do the same. Once the player is out, no arrival
  happens at all (`processArrivals`): the sitting is over.
- **Players out in the same hand are placed by the chips they started it
  with**, not by chair. Places still repeat when a late champion joins
  (Cerberus 4th, then Caesar 4th): the field grows mid-table. Left as is.
- **The final playtest's small presentation gaps are closed** (December
  2026): "Entered in the ledger" toasts come one at a time, and on a drawn
  room they are one slim line in the ceiling, clear of every face
  (`nextToast` in table.ts); the intro's buttons stay pinned to the bottom
  of a short screen while Death's words scroll under them; the uninvited
  guest's scene, played at 667x375, shows one bubble at a time (the later
  bubble work had already fixed it).
- **Blind pace (the owner: "blinds need to go up sooner").** Levels last 8-9
  hands (12 at the finale), under two orbits five-handed; the first three
  orbits are still 100bb/67bb deep. With a scripted player seated, tables
  take ~51 hands (were ~92) and the finale ~81 (was 140). The first bust
  comes at hand 5-9 at any pace -- the bots stack off deep -- so the pace
  only governs the 3-handed/heads-up back half. Anything counted in hands is
  coupled to this pace: the Green Knight's return (20), Odysseus's delay
  (10), Brief Acquaintance (25). `npm run tourney <table>` plays 4-handed
  with no player seat, so it understates real table length.
- **Tightness saturates.** Above ~0.75 the dial barely moves VPIP; the
  quirks (`patient`, `calls_small`, `steal`) move it far more. Tune with them.
- **No position awareness.** Tried with ENGINE 9 as part of skill and dropped
  (see above): still the most realistic thing missing, but not a difficulty
  lever in this engine.
- Adaptivity scales bluffing by the fold rate a player bets into. Unskilled,
  that is the table's, once it has faced 20 bets; with skill it moves toward
  the players actually in the pot, read sooner.
- **`readBet` and `readTell` were measured in ENGINE 8's room.** Skilled
  players change what bets and tells mean (they re-bluff less, so a re-raise
  is stronger still). Re-measure after big changes: log, for every bet faced,
  equity against the plain range and against the bettor's real cards, and
  bucket by street, raises and the bettor's bets this hand.
- **poker-ts destroyed chips when side pots formed — FIXED via a patch.**
  A pot's eligible-player list is fixed when its bets are collected, so a
  player who folded on a later street stayed eligible, could be judged the
  winner, and was paid via `_players[seat]?.addToStack()` — null for a
  folder, so the pot silently ceased to exist. Roughly 1 hand in 300 with
  uneven stacks. Fix lives in `patches/poker-ts+1.5.0.patch`, applied by
  `patch-package` on `npm install`; `npm run check:pots` is the regression
  guard. 1.5.0 is the latest release, so there is no upgrade to take instead.
  **If you ever bump poker-ts, re-run `npm run check:pots` and
  `npm run check:hands`** — the patch is pinned to 1.5.0 and will refuse to
  apply to a different version.
- **poker-ts paid side pots to the wrong player — FIXED, same patch file.**
  Every betting round it REPLACED the last pot's eligible list with whoever
  bet that round (or, if nobody bet, whoever could still act), and both
  leave out anyone all in. An all-in called for exactly their stack was
  dropped from the only pot they could win as soon as a later street was
  checked through; the chip-loss fix above then skipped anyone all in from an
  earlier street at showdown. Chips were conserved -- just paid to someone
  else -- so the conservation check never saw it: about 1 showdown in 240 at
  the tour tables, 1 hand in 20 with random play. The dealer now rebuilds the
  pots from what each player put in after every collection (the textbook
  method), and pays winners through its own record of who was dealt in.
  `check:pots` now settles every hand independently and compares.
- **poker-ts misranked hands — FIXED, same patch file.** Two sets of trips
  among seven cards (9-9-9 and 4-4-4) was scored three of a kind, not a full
  house, so nines full lost to fours full; four of a kind took the wrong
  kicker. `npm run check:hands` compares poker-ts with pokersolver.
- **A bet nobody could call is RETURNED, not won.** poker-ts makes it a side
  pot only the bettor reached and "wins" it with their hand, which read as
  "Arthur wins side pot 1 with two pair". `game.ts` marks such a pot
  `returned`; the table says "takes back", and the director does not count
  it as a pot won.
- **Bets are READ (since ENGINE_VERSION 3).** Equity used to be measured against
  any two cards, so a pair of eights was a 65% favourite against a pot-sized
  bet and the AI called it down: on calls into big bets the AI estimated 46%
  and actually held 10% against the bettor's real hand. Now, facing a bet,
  the bettor is dealt from a range (`betRange` in decide.ts: bigger bets and
  river bets narrower, a short stack's preflop shove wide), and each
  character believes it as far as its `betRespect` dial says -- low is
  the calling station, and the Green Knight keeps that job. Clearly bad
  calls into bets of 40%+ of the pot fell from 1180 to 759 per 4800 hands,
  on the river from 285 to 105.
  Calibrated against what AI bettors actually held: preflop the estimate
  matches (48% vs 46%); pot-sized and river bets needed the extra narrowing.
  Half-pot bets read PESSIMISTIC against AI bettors, because the AI's own
  "probe" bets weak hands at about half pot. That is left alone on purpose:
  people do not bet like that, and matching it would make the AI call the
  player's half-pot bets more.
- **Facing a raise before the flop, equity is real Monte Carlo** against the
  raiser's range, not the Chen strength score -- which rated 7-2 at 19%
  against a short stack's shove it beats 40% of the time, so big stacks
  folded for pennies. With nothing but the blind to call it is still the
  strength score. Quirks read `ctx.strength` (the scale they were tuned on)
  for hand quality and `ctx.equity` for prices.
- **A cheap call against an all-in needs only the price.** A tight player's
  margin shrinks with the share of their stack the call risks, and `patient`
  no longer folds to an all-in costing under 10% of the stack. A 5bb shove
  costing the big blind 5% of their chips: called 2-18% before, 71-77% now.
- **`committed` counts chips put in -- FIXED.** `contributed` in `game.ts`
  summed the change in stack + betSize per action, which a bet never
  changes, so it held only the blinds and the quirk never fired. It now
  measures the stack, and the quirk has a `minEquity` floor (default 0.2):
  stubborn, not suicidal. The "won't fold 8-3" calls were NOT this quirk --
  they were the any-two-cards equity above.
- **Bets have reasons (ENGINE_VERSION 7; the owner's Baker Street notes:
  Javert tight yet raising bottom pair, Nemo raising 7-2, predictable
  sizing).** With nothing to call, the value bar used to fall to about 20%
  equity, so the AI raised junk from the big blind and bet air at its
  aggression rate. Now: before the flop, unraised, the bar is a hand worth
  opening; after it, a share above an even split of the pot (heads-up about
  top pair; tightness is kept out -- it decides which pots to enter, not
  whether to bet a made hand). `bluffWeight` chooses bluffs: by strength
  score before the flop (7-2 gets none), then draws, then continuation bets
  by the player with the initiative, and on the river only hands without
  showdown value. Raises call first and then add a share of the pot
  (`raiseTo`, also used by every quirk's `potFraction`): min-raises were 45%
  of all raises and handed draws their price. Size comes from aggression,
  board wetness and a wobble, never from hand strength, so a bluff is sized
  like a value bet. Checked to, how OFTEN they bet now follows the hand
  (air 9%, top pair 39%) where it used to be flat. Still true: equity when
  checked to is against random hands; fold-rate reading waits for 20 faced
  bets; check_raise / overbet / charge sizes are true pot raises now and
  were not retuned; no position awareness.
- **Deals are reproducible — FIXED, same patch file.** poker-ts shuffled with
  `crypto.randomInt` and `Table` hardcoded its own `Deck`, so nothing was
  seedable. `Deck` already accepted a shuffle; `Table` just never passed one
  through. The patch adds an optional third constructor argument, and `Game`
  injects a Fisher-Yates drawing from `opts.rng`. One seed now determines
  cards, decisions and rollouts together — a 298-event transcript replays
  byte-identical. This is what non-negotiable #6 rested on, and what makes
  replay-from-save possible.
- `src/rng.ts` is the only RNG. `mulberry32(seed).state()` returns the whole
  generator state as one integer, so a save can resume the exact stream —
  without that, a restored game deals different cards and the save is a lie.
- Cash mode still resets stacks to the buy-in each hand. That is deliberate
  and must stay: it is what keeps the tuning numbers comparable.
- **Save/resume captures MID-HAND state — DONE, by replay.** `active` in the
  save is the seed plus the human's decision log (with think times). Resuming
  replays silently to the next undecided action, which reconstructs stacks,
  blinds, button, pot, board, tilt, respect and dialogue-already-used exactly.
  No field can drift from the engine because there are no such fields.
- Monte Carlo equity is ±6% at 60 rollouts.
- **Sounds are synthesised placeholders**, tuned from recipes, not by ear.
  Recordings (Kenney's CC0 casino pack, or our own chips and deck) can
  replace any of them by name in `web/sound.ts`; the table only ever asks for
  "chips" or "knock", never a file. **Now recorded** (ElevenLabs sound
  effects, `art-tools/voice/sounds.json`'s "table": four takes of a check's
  knock, a fold, the deal, a flip, the riffle), fetched once the audio
  unlocks. The chips and the rake were recorded too, but the owner liked the
  synthesised chips better (6 December 2026), so those stay synthesised; the synthesised ones play until they load,
  and always from file:// (a browser will not fetch there; the voices then
  go through `<audio>`). The slider's tick and the your-turn chime stay
  synthesised. Their levels were set by guess, not by ear.
- `MOTION-SPEC.md` layer 3 (per-character vocabulary) is an empty template.
  No character has an authored tell cluster yet.

## GOTCHAS THAT COST TIME BEFORE

- **Bump `ENGINE_VERSION` in `src/save.ts`** whenever a change would make an
  old decision log replay differently: engine rules, decide(), a quirk, ANY
  dial, a table's cast, anything that draws from the game RNG. A seat saved
  under another version is released with an explanation rather than replayed
  into different cards; a replay that hits an illegal action does the same.
- **Tells are drawn from the game RNG in every game** (ENGINE 9), watched
  or not, because the table reads them. Before, only a game with an event
  listener drew them, so a sim and the web game dealt differently from the
  same seed. `tell` events carry `correlate` and `honest`: hidden
  information. The screen must never show them; the director reads them only
  for seats whose cards were turned over.
- **Nothing on the presentation side may touch the game RNG.** The director
  has its own seeded stream (seed XOR a constant); ambient idles and
  "thinking long" use Math.random. Picking a line from the game RNG would
  change the next card. `check:replay` catches it.
- **A tight player needs a hand worth playing before the flop, at any price**
  (ENGINE_VERSION 8; the owner: "Javert needs to play good cards, not shit
  like 8/3"). Pot odds alone let rags in -- a small blind's half-bet, a big
  blind facing a small raise -- so `decide()` has an entry floor on the
  strength score: (tightness - 0.5) x 1.3, capped at 0.33 so small pairs
  (0.35) and A-9 stay playable. Not against an all-in, not under 12bb, and a
  free big-blind check is not an entry. Javert's voluntary junk showdowns
  fell from 41 to 16 per ~2,800 hands dealt; most junk he still shows is a
  free big blind checked down, which is correct poker. Tight VPIPs (3000
  cash hands): Lincoln 16, Dracula 15, Washington 20, Javert 23, Arthur 25.
- `patient` only counts a raise costing more than `openBB` (2) big blinds to
  call: an ordinary open against the big blind is not a test of patience.
- A quirk's `potFraction` facing a bet is call + fraction x the pot after
  the call (`raiseTo`), not a fraction of a pot that already holds the bet.
- **The table keeps TWO copies of where the chips are.** The engine runs
  ahead of the screen within a hand, so `chipsAt` in `table.ts` follows the
  events (updated as each arrives) and `shown` follows the screen (updated
  as each step plays). Work out what a step shows at EVENT time, draw it at
  STEP time. Reading event-time state inside a step, or step-time state
  while queueing, puts the next street's bets on the felt early.
- **The apps' origins are pinned** (`server` in capacitor.config.json:
  `capacitor://localhost`, `https://localhost`, Capacitor 8's defaults). The
  save left localStorage for Preferences in December 2026, but the old copy
  there is the fallback, and Firebase's sign-in is kept per origin too: a
  changed scheme or hostname opens the app as a stranger to both.
- **Erasing writes a fresh save, never deletes one** (store.ts): an empty
  Preferences key or a missing save file brings the old localStorage copy
  back across, which would undo the erase.
- **Persist only LIVE hands.** During a resume replay the web layer records
  nothing (it was recorded the first time); marks earned in replay are
  written with earnMark, which dedups.
- `src/content.ts` imports every data file explicitly — no glob — so the
  bundle opens from disk. A new character/table/dialogue file needs an import
  line there, and `npm run check:data` must pass.
- The default `npm run sim` / `tourney` never import data/: they run the
  frozen Phase 2 cast so old and new numbers stay comparable. Table args load
  content lazily.
- A late arrival marked `"watching": true` (only the Station's AI) may speak
  and banter before sitting down. Dracula watches from the fire in SILENCE:
  the Transylvania notes forbid his lines before the arrival.

- Win rates swing wildly under a few thousand hands. **Do not tune dials on
  fewer than several thousand hands** — you will be chasing variance, not
  bugs.
- `poker-ts` exports `Table` as a named export.
- Guard seat occupancy before `standUp` on busted players.
- Track VPIP per-hand, not per-action, or it double-counts.
- `poker-ts` calls `standUpBustedPlayers()` only inside `showdown()`, so a
  player who busts posting a blind into an all-fold hand is left sitting there
  with an empty stack. The tournament loop removes them itself.
- Call `startHand()` with NO seat argument in a tournament: poker-ts then
  advances the button past eliminated seats. Passing a button by hand lands it
  on an empty chair.
- **poker-ts never clears `_holeCards` on a fold**, so `holeCards()` still
  returns a mucked hand. Same root cause as the pot bug. Do not use it to ask
  "who is still in" — the game loop tracks folds itself, or showdown exposes
  folded players' cards and hands the player free reads.
- **`street` events stop when nobody can act.** With everyone all-in, poker-ts
  runs the board out internally and no further street fires, so a display
  driven only by those events freezes on the flop. The showdown event carries
  the final board for exactly this reason.
- **Conserved is not correct.** Chips can add up and still go to the wrong
  player; that is how the side-pot bug hid behind a passing conservation
  check. Chip-handling code needs a check of WHO is paid, not only how much.
- **Callouts key on PUBLIC information only** -- never `e.equity` or
  `decision.reason` in `src/chatter.ts`. check:data's leak-phrase list is
  the guard on wording ("nothing to", "bluff", "my cards"...), and a
  callout must never reuse the speaker's own tell text.
- **A banishment is not an elimination:** no place, no knockout, not in
  `busts`, no respect. The chips change owner and `chipsTotal` is untouched.
  A guest must never be put in a table's seats (data-check refuses it), and
  "six seven" may appear only in `uninvited.offence` (a data-check tripwire).
- In a mark condition `minRank` means "this or better"; use `rank` for an
  exact hand. data-check rejects unknown rank names, which used to match
  every hand silently.
- Any new chip-handling code needs a conservation check. `tourney.ts` has one,
  and it is the only reason the poker-ts pot bug was found rather than shipped.
- `patches/` is load-bearing. `npm install` runs `patch-package` via
  postinstall (`web/patches.mjs install`); if that step is ever skipped,
  chips start vanishing again.
- **Dev machine is Windows.** `new URL('.', import.meta.url).pathname` gives
  `/D:/...` there — a leading slash that path-joins into `\D:\...` and 404s
  everything. Use `fileURLToPath`. Node scripts must not assume POSIX paths or
  that npm runs them from the repo root.
- After pulling, `npm install` before `npm run web`. The web build needs
  esbuild, which older checkouts do not have.
- **A pull that changes `patches/` used to need `node_modules/poker-ts`
  deleted first.** `npm install` keeps the installed poker-ts (same version),
  so patch-package tries the new patch over the old one and fails -- and
  locally it used to exit 0, leaving the OLD engine in the bundle. That is
  how a player's nut flush lost a main pot to a pair of tens at Camelot,
  weeks after the side-pot fix. Now postinstall is `node web/patches.mjs
  install`: it stamps node_modules with a digest of `patches/`, and when the
  stamp is stale (or patching fails with no stamp) it puts each patched
  package back as published -- the lockfile's tarball, from npm's cache,
  unpacked over the old copy -- and patches again with `--error-on-fail`.
  So plain `npm install` is the cure. `npm run web` still refuses to build
  against any other stamp, and the game itself refuses to deal on the wrong
  rules (`src/engine-guard.ts` plays two stacked hands first). If you change
  the patch, check the guard's two hands still settle as it expects.

## NEXT MILESTONE

**The beta: stages 1 and 2 of LAUNCH.md's staged playtest.** Phase 4, the
platform shell, is done: the owner's iPhone runs every build, App Store
Connect has 1.1 (2) and 1.1 (3) for TestFlight, the Android and Steam
(Electron) projects build, and online play is live on `legends-poker` with
`ONLINE_TESTING` on. No Vite or React (the owner, 9 December 2026): every
screen stays a plain render function, built by esbuild.

Stage 1 is internal: 5 to 20 people on the real project (TestFlight
internal, Play internal testing, a Steam beta branch). Stage 2 is closed:
12+ testers on Google Play for 14 days (Play requires it before
production), TestFlight external (Apple reviews it) and Steam keys. Each
stage passes on the admin page's dashboard and alerts; LAUNCH.md has the
bars. What stands between here and there, cheapest first:

1. **Try what was merged untested** (BRANCHES.md, "Still to test"), now on
   TestFlight 1.1 (3): the legends online, the save following the account,
   Begin again, and the older device tests listed there. Then merge or
   drop `claude/clearer-tells` (#13: in 1.1 (3), not in main).
2. **The alarms before the people** (OWNER-TODO.md, "Accounts and setup"):
   the "Trigger Email from Firestore" extension with `ADMIN_EMAIL`, a
   billing budget alert and a function-error alert. Stage 1 is judged by
   them.
3. **Android on a phone** (from the PC: `npm install`, `npm run android`),
   then the Play Console: the app, internal testing, the SHA fingerprints,
   Play Integrity and Play Games (OWNER-TODO.md, "App Check" and "Account
   linking"). Each Android sign-in goes into `READY` once tried.
4. **The public pages** (`server/site/`): the placeholders filled, a
   qualified read, the hosting deployed. Both stores want the privacy
   policy's address before outside testers; the `noindex` header stays
   until launch.
5. **The code left before outside testers** (OWNER-TODO.md, "Coding
   left"): revoking Sign in with Apple when an account is deleted (Apple
   asks at review; it can be tried once Apple's key is in Firebase), the
   Sign in with Apple button's style, the rail hairline, FDR's long
   callout.
6. **Steam, if the beta includes it:** the app ID and Web API key
   (`desktop/steam.json`), `claimSteamItems` run against real Steam, then
   a beta branch or Playtest.
7. **For stage 2, the switches** (OWNER-TODO.md, "The launch switches"):
   `ONLINE_TESTING` out and deployed (with `BETA_UNTIL` if the Diver is
   still to be granted); `ENFORCE_APP_CHECK` once every build players use
   carries App Check and the dashboard agrees.

Also owed, since before Phase 5 and not blocking stage 1: a human edit pass
on the draft dialogue (it is all voiced now: a changed line is voiced again
by `npm run voice -- lines all --go`, in its own voice, or waits on a
retired one; art-tools/voice/README.md). The naming decisions are settled
(the owner): "The AI" stays the AI, the Pope is Alexander VI, "The Wolf
Man" stays (ASSETS.md).

**Two machines.** This checkout is on the owner's Mac, which makes every
iOS build and TestFlight upload (Xcode, the $99/yr Apple account; the
owner tests on their own iPhone, not simulators). Android has been built
from a Windows PC, so Node scripts must still not assume POSIX paths.

## HOUSE STYLE

- Small, readable, boring code. No frameworks we don't need.
- Characters, dialogue, and rosters are **data**, not code.
- **No line takes a side between political parties** (the owner), whatever
  its source: no "Republican answer", no party names in anything said. A
  profile's history may stay (Teddy's third-party run, Kidd's Whig backers).
  check:data's tripwires hold it.
- If a decision contradicts the design doc, stop and flag it rather than
  silently overriding — the doc records *why*, and the why usually matters.

## ONLINE GOTCHAS (before any server code: ONLINE-PLAN.md)

- **The online deck never comes from `src/rng.ts`.** mulberry32's 32-bit
  seed can be searched from two hole cards and a flop in minutes, and its
  code ships in the app. The server shuffles with `crypto.randomInt`, stores
  the order where no client can read it, and rebuilds hands from that order
  through the shuffle hook. The campaign keeps mulberry32 unchanged.
- **poker-ts keeps a folded player's cards** (`holeCards()` above): never
  use it to fill anything public online.
- The server decides cards, actions, outcomes, balances and entitlements.
  Clients send intents only.
- **A table never waits on someone who has gone.** Leaving the table screen
  leaves the table; there is no "return to your table" (the owner). A seat
  is kept only while its screen checks in (`here`, every 20 s); 90 s
  without one and the server plays their turns and cashes them out. Any
  new way to sit down must call `heard()` in the transaction, or the player
  counts as gone at once.
- **App Check in the apps waits for their Firebase config file.** The
  native plugin is installed under the alias `capacitor-firebase-app-check`
  (Swift packages are named by folder, and `@capacitor-firebase/app-check`
  would be `app-check`, which clashes with Google's package inside the
  Firebase SDK). On iOS, asking for App Check with no
  `GoogleService-Info.plist` in the app stops it, so `web/build.mjs` tells the
  game which apps carry their config (`__NATIVE_FIREBASE__`) and App Check
  stays off in the others. Every new callable takes `PLAYER` (or `ADMIN`)
  from `server/src/appcheck.ts`; check:appcheck refuses one that does not.
- **Account linking in the apps goes through the native plugin, by the
  same rules.** `@capacitor-firebase/authentication` is installed as
  `capacitor-firebase-authentication` (the alias, as App Check's), and only
  where `__NATIVE_FIREBASE__` says the app carries its config (iOS stops
  without it); Google on iOS also waits for `REVERSED_CLIENT_ID` in
  Info.plist (`iosGoogle`), or GoogleSignIn throws. Its iOS Swift package is
  taken with the `Google` trait only (`experimental.ios.spm.packageTraits`
  in capacitor.config.json): the default traits pull in Facebook's SDK. The
  native sign-in never becomes the JS one: the app links on a native user
  signed in by `linkToken` (a custom token for the same uid) and signs it
  out after; the switch sends the native ID token to `switchToken`.
  `linkWithPopup` needs `browserPopupRedirectResolver` passed per call
  (net.ts's `initializeAuth` has none, to keep the apps lean). The Auth
  emulator's refusal (`credential-already-in-use`) carries no credential,
  production's does: keep.ts asks the provider again when it is missing.
- **Opening any build without `?emu` talks to the LIVE project**, and the
  title screen sends `session_start` (an anonymous sign-in) within seconds.
  For a test run, open the page with `?emu`, or turn Share play statistics
  off first. (The browser pane's preview opens the plain address.)

# BRANCHES.md — what is on a branch and not yet in main

Every change goes on its own branch and is merged into main only once it
has been tested (the owner, December 2026: "so that I don't forget any
changes that we are making"). This file lists every branch that holds work
main does not have, where it stands, and what is left to test.

**Keep it current.** A branch gets an entry the moment it has a commit; its
stage moves when its checks pass, when the owner has tried it, and when it
is merged. Edit this file only in the main checkout, on main, as its own
commit, never on a feature branch, so it never conflicts in a merge. To see
what main lacks: `git branch -a --no-merged main`, or `git cherry -v main
<branch>` for one branch's commits.

## The stages

1. **Building**: a session is still working on it.
2. **Checks pass**: committed, and the automated checks named in its entry
   pass. Waiting for the owner to try it.
3. **Owner tested**: the owner has tried what its entry asks, on the
   platforms it names. Ready to merge.
4. **Merged**: in main (with the date). Kept in the list below for two
   weeks, then removed; its worktree can be cleaned up.

## Open branches

- `claude/finale-exit` (1 commit, `a38db57a`, 5 December 2026), stage 2,
  **checks pass**: the beaten champion stays in the chair for the closing
  scene. Death used to fade on his knockout and say his whole last scene
  from an empty chair; every champion said their defeat line the same way.
  Typecheck and `check:replay` pass; checked in the browser with `?emu`:
  Death stays through "Your deal." and his two lines after it, and fades as
  "He gets up, slowly, and goes out into the rain" is shown. Web only, no
  server change. **To try:** beat Death at the finale and watch his chair
  through the closing scene; beat any tour table's champion and they say
  their last line before they leave; at the Pyre the Phoenix still burns
  down at once (it has no line there).
- `claude/admin-google-only` (1 commit, `0abe883f`, 5 December 2026),
  stage 2, **checks pass**: the admin page needs no authenticator code (the
  owner: "rely on Google accounts"); the admin claim and a Google sign-in
  are enough. One switch, `REQUIRE_SECOND_FACTOR` in `server/src/admin.ts`,
  off. Server typecheck and build, the root typecheck, `check:appcheck` and
  `check:metrics` pass. `check:emu` was not run: the small-fixes session had
  the emulator ports, and the emulators never asked for the code anyway.
  Functions only; the page is unchanged. **Deployed to `legends-poker` on
  5 December 2026** from this branch: the five admin functions only
  (`adminDashboard`, `adminPlayer`, `adminQueue`, `adminResolve`,
  `adminAdjust`), the rest left as they were. Checked: the dashboard opens
  in the browser pane, signed in with Google, no code asked. **To try:**
  open https://legends-poker.web.app/admin/ in Safari or Chrome and sign
  in with Google. OWNER-TODO.md's admin line on main already matches the
  branch's, so the merge is clean.
- `claude/save-safe` (1 commit, `0f89894c`, 5 December 2026), stage 2,
  **checks pass**: the campaign save kept safe (FIX-LATER.md). The apps'
  origins are pinned in capacitor.config.json (Capacitor's own defaults);
  the apps keep the save in native Preferences and the desktop app in
  `save.json` (`com.cddevs.legendspoker` in the system's app data folder),
  each bringing the old localStorage copy across on its first launch and
  leaving that copy as it was. A browser keeps localStorage. Adds a package
  (`@capacitor/preferences`) and a Swift package. `npm run check` passes and
  `npm run build:app` builds; the browser and desktop paths were run in
  Electron with `?emu` (the old save brought across, the file read over the
  old copy, a change written, the old copy untouched, Forget everything not
  undone by a relaunch). The Preferences path has not run on a device.
  **To try:** on the iPhone, install this build OVER the current one (do
  NOT delete the app first: that wipes both copies and proves nothing),
  check your campaign is all there (name, tables, ledger, marks), play a
  hand or change a setting, close the app fully, reopen it, and check
  again. Android the same, from the PC (`npm install` first). The desktop
  app the same, run the way you ran it before (`npm run desktop` or the
  packed app: they share one save.json, so the first of them to open after
  this takes its own old progress across), and look for
  `%APPDATA%\com.cddevs.legendspoker\save.json`.
- `claude/delete-ask` (1 commit, `283bcbe4`, 5 December 2026), stage 2,
  **checks pass**: deleting the online account in Settings asks in the
  game's own panel (`ask()`, as the linking dialogs do), twice: "Delete it",
  then "Last chance: this cannot be undone", "Keep it" either time. It was
  the browser's `confirm()` and a typed-DELETE `prompt()`, the last native
  dialogs in the game. The button stays off while asking and the second
  question waits 400 ms, so a double tap cannot answer both. `npm run check`
  passes; checked in the browser against the emulators (`?emu`): "Keep it"
  leaves the account, a double click on the first "Delete it" stops at the
  second question, and "Delete for good" deleted the account. Web only; in
  `test/2026-12-05b` on the owner's iPhone. **To try:** on the iPhone,
  Settings, Delete my online account: the game's own panel, not a system
  alert with the app's name over it; answer "Keep it" (twice, to see both)
  unless you mean to lose your chips and the Diver. To see a real deletion,
  use a throwaway account in a browser (`?emu&player=9` against the
  emulators).
- `claude/privacy-name` (1 commit, `b4a11410`, 5 December 2026), stage 2,
  **checks pass**: the privacy policy DRAFT says the first name you signed
  with is shown to the other players at an online table (OWNER-TODO.md): a
  section of its own ("Your name at an online table": sent when you sit
  down, shown on your seat and in what the table says, kept with the seat
  and gone when you leave, changed in Settings, a guest name if what you
  signed is not a name), a line in the short version, and the campaign
  paragraph no longer says the name never leaves the device. Support asks
  for "the name the player was shown under", not "the guest name";
  `LAUNCH.md`'s App Privacy label and data safety answers list Name.
  `npm run check` passes (no code changed). In `test/2026-12-05b`, but
  nothing in the app changes. **Not deployed.** **To try:** read
  `server/site/privacy.html`, or `cd server && npm run emulators` and open
  http://127.0.0.1:5002/privacy.html (the hosting emulator serves the
  draft). It goes live with your next hosting deploy, with the other
  placeholders.
- `claude/card-shark-blink` (1 commit, `aeebb072`, 5 December 2026),
  stage 2, **checks pass**: the Card Shark blinks (FIX-LATER.md). Its
  sheet's eye pieces are front-on, so `card_shark_parts/eyes.py` makes the
  lid from its own head, the Grey's way: half down and shut, the shut lid's
  line joining the two lash strokes the drawing has; every 2.4-5.8 s, now
  and then twice. The rig was rebuilt (every existing image came out the
  same) and the half-size copies added. `npm run check` and the puppet audit
  pass; on the bench (`#/puppet/card_shark`, `?emu`) open, half and shut sit
  on the head, and it blinked seven times in 30 s on its own. Art only; in
  `test/2026-12-05b` on the owner's iPhone. **To try:** on a computer,
  `npm run web` and open `http://localhost:5173/?emu#/puppet/card_shark`:
  Hold half and closed, then watch it blink at rest. On the iPhone (every
  figure is open in the test build): Ledger, Your Account, Your figure, the
  Card Shark, then an open table with one opponent, where you are seen.

- `claude/small-phone` (1 commit, `6f08c5a9`, 6 December 2026), stage 2,
  **checks pass**: the final playtest's small-phone gaps. "Entered in the
  ledger" toasts come one at a time (they stacked at a table's end, over
  the faces); on a drawn room each is one slim line up in the ceiling,
  clear of the Menu, the hand count and every head, sized with the table.
  The table intro's buttons stay pinned to the bottom of a short screen
  ("Take your seat" was just below the fold at 667x375), with smaller cast
  portraits there. The uninvited guest's scene, played at 667x375 from a
  forced six-seven, already showed one bubble at a time: CLAUDE.md's note
  is closed. `npm run check` passes; seen in the browser (`?emu`) at
  667x375 and 1920x1080. Web only. **To try:** on the iPhone, open any
  table's intro (Take your seat is on screen without scrolling); earn a
  mark at a table (the toast is a thin gold line at the top, never over a
  face).
- `claude/station-lens` (1 commit, `822625f0`, 6 December 2026), stage 2,
  **checks pass**: the Station's ceiling lens (FIX-LATER.md). Its socket is
  drawn at the very top of the backdrop, and a phone held sideways cuts the
  top of the room off, so the open lens (the room watching for the AI)
  never showed on the iPhone. A room piece may now `hang`: where the
  ceiling is cut, the lens comes down to the top of what shows, over what
  is left of its socket. `npm run check` passes; seen at 874x402 (the
  iPhone's shape), 1920x969 and 667x375 (16:9, in its socket as before).
  Web only, presentation only. **To try:** sit at the Station on the
  iPhone before the AI takes its chair: a lit lens at the top centre, over
  the Earth.
- `claude/voices` (7 commits, `85417fd5`, 6 December 2026), stage 2,
  **checks pass**: the voices, from the ElevenLabs Creator plan, and the
  game PLAYS them (`web/sound.ts`): a line's clip as its bubble goes up,
  the bubble and mouth as long as the clip, cut under fast-forward, silent
  with Sound off or where the Dialogue setting hides the line. The table's
  own sounds are recordings now (four takes each of the check's knock, the
  fold, the deal, a flip, the riffle), the synthesised ones only until they
  load and from file://. Then only the SHUFFLE stayed recorded (the owner,
  on the phone: "I actually prefer most of the old sound effects, apart from
  the shuffle. The new ones are too distracting"): `RECORDED` in sound.ts;
  the other recordings are made but not played. A callout never cuts
  off a line still being said (it goes unsaid, its bubble shows); the owner
  heard lines cut short when they overlapped. Checked in the
  browser with `?emu` (every sound that played was a recording, FDR's raise
  line in his voice); `npm run check` passes. On the iPhone the first build
  was silent: Capacitor serves .mp3 with no HTTP status (0), which the
  loader took for a failure, so every clip fell back to the synthesised
  sounds and no line was spoken. Fixed (status 0 with a body is taken), and
  the phone's console now says `[sound] said lancelot/check.2`; the sound
  layer notes in the console whether the audio runs and any clip that fails
  to load. Every
  voice the owner picked has all its callouts voiced; Washington, JFK,
  Leonidas, the Cyclops, Medusa, Davy Jones, Merlin, Lancelot, Javert and
  narration have every line, dialogue too (web/voice/, 1,664 clips, 23 MB).
  Nine voices were retired once fully voiced (30 slots, 38 voices;
  `npm run voice -- retire`). Cerberus and the Horseman have 77 sound
  effects for their stage directions (sounds.json); the Phoenix is silent;
  narration has its own voice (a storyteller, not Death). Also folds in
  voice-prep's real test: ffmpeg and `npm run voice -- check` pass on the
  Mac, and real clips start at once and end cleanly. The game does not play
  the dialogue for everyone else yet: at Camelot only Lancelot and Merlin
  spoke their lines (the owner, on the phone: "Only Lancelot is talking").
  So, at the owner's word with 91,652 credits left, everyone's dialogue was
  voiced: 1,487 more lines, ~76,651 characters, no errors. Every line now
  has its clip (3,183, 50 MB) but stage directions and the 18 lessons that
  fill in a tell's name. The 30 voices still held were kept: new takes and
  the edit pass's changed lines use them. **Plain words** (the owner: "They
  need to talk more, basic stuff like 'I raise' 'I call' 'Fold' ... more
  often than not"): `data/basic.json`, said on most actions a character's
  own rationed line leaves silent (about 65% of actions now speak, ~9% their
  own lines), only when it can be heard (its clip, sound on, nobody already
  speaking). Voiced for the 30 voices held, and through stand-in clones of
  their own clips for Washington, JFK, Leonidas and the Cyclops (narration's
  voice retired for the slot). ElevenLabs flagged Medusa's stand-in (voice
  verification by reading aloud: not ours to do) and then blocked cloning
  ("may violate our Terms of Service"), so cloning stopped: **Medusa, Davy
  Jones, Merlin, Lancelot and Javert have only the plain words they already
  said**, and are quieter than the rest. Giving them the rest needs a new
  designed voice each and all their lines again (the owner's call; about
  13k credits left this month). The main checkout also holds
  `data/basic.json` uncommitted (the tool reads it there): discard it with
  the voice files before merging. **The main checkout holds the voice files uncommitted** (the
  tool runs there, with the key in .env): before merging, check they match
  the branch and discard them, or the merge refuses. **To try:** open
  art-tools/voice/listen.html (from the folder, or the local server's
  address) and listen to anyone's "Lines voiced"; ask for a redo of any bad
  take by its key (`cerberus/raise.0`). On the iPhone (test/2026-12-06):
  callouts heard as their bubbles show, checks and folds that knock and
  slide without a word, the hound and the Horseman's noises at Rome and
  Transylvania, Washington and JFK's lines at the White House, fast-forward
  cutting a line, Sound off silencing it all; say if the voices are too
  many, too loud or too quiet against the table.
- `claude/heads-back` (3 commits, `5d85bf1f`, 6 December 2026), stage 2,
  **checks pass**: the three art fixes the owner remembered making, found on
  `origin/claude/great-dijkstra-7pqags` (never merged; cut from main on 25
  October) and cherry-picked onto main: the Green Knight's rest head back
  on his neck, both looks (pose_rig.py's `mw` clash); Washington's raised
  talking hand a right hand (`talk_ik`); Lincoln's beard kept whole under
  his mouth as he talks, and no head jumping off its frame for a
  millisecond between frames (clip.ts, every puppet). Plus that branch's
  FIX-LATER notes on what is left of the heads. Main had changed none of
  the files but pose_rig.py, and that merged cleanly. The IK check, the
  puppet audit (0 missing) and `npm run check` pass; the three looked right
  on the bench (`?emu#/puppet/green_knight`, `green_knight_bare`,
  `washington` talk_ik, `lincoln` speaking). **To try** (on the iPhone,
  test/2026-12-06): the Green Knight at rest at Camelot, both looks;
  Washington's hand as he talks; Lincoln's beard while he speaks.

## Still to test (merged before the owner tried them)

These went into main at the owner's word before their device tests, so
the tests are kept here until done. Tick each off by deleting it.

The five merged on 5 December 2026 are all in the test build on the
owner's iPhone, and their server parts are live on `legends-poker`:

- **Loki** (from `claude/loki`): win a pot holding a six and a seven while
  a chair is empty; when Death asks whether Loki stays, close and reopen
  the app: the scene plays again, then the question. Win one at a full
  table, and after Loki takes the chair close and reopen before acting:
  Death's ruling and Loki's entrance play again. With Loki seated (an open
  table, once met) he should take pots off you, not hand them over.
  ENGINE_VERSION 18: a table saved mid-sitting under 17 is released.
- **Keep your account** (from `claude/keep-ask`): in the apps, play a hand
  (you get the Diver): no ask, and no "Keep your account" in Settings,
  until a sign-in is set up and listed in `READY` (web/online/keep.ts). In
  a browser, a fresh account (`?player=N`) sees no ask at 2,000 chips; win
  one pot and the Online card asks.
- **Under 2,000, sit with everything** (from `claude/short-buyin`): stand up
  from the 2,000 table with under 2,000; the Online card says "you sit
  down with all of it" and Find a table seats you with that many. Bust and
  buy back in with under 2,000 in the wallet: the button says the amount.
- **Jekyll's exit line** (from `claude/other-half`): knock him out at
  Transylvania: a plain good night, no hint of Hyde. "The Other Half" (the
  return) is too rare to play for; check:other forces it.
- **Top-up reminders** (from `claude/topup-reminders`): drop under 2,000 at
  a table and leave; the Online card offers the reminder; say yes, allow
  notifications, close the app; it arrives at the next top-up (5 am or
  5 pm your time) and a tap opens Online. Settings has "Top-up reminders".
  Android too, from the PC (`npm install` first: it adds a package).

- **"Stranger"** (from `claude/stranger-name`): play a table until the room
  warms to you: no "Respect" toast, and the line that marks it says
  "Stranger"; your banner shows the name you signed; the curtain call no
  longer says "The table calls you"; the ledger's house rules and the
  marks "Known by Name" and "Respected" read right.
- **Loki at an empty chair** (from `origin/claude/pensive-curie-fa15nj`):
  win a pot holding a six and a seven while a chair is empty; Loki appears
  and you choose. ENGINE_VERSION is now 17, so a table saved mid-sitting
  under 16 is released (with an explanation) rather than resumed.
- **App Check on the iPhone** (from `claude/firebase-apps`): `npm run ios`
  no longer prints "App Check: off in the ios app", and the app still
  opens and plays online; `npm run android` builds. It only counts tokens
  (monitoring), so a build without one still works.
- **Account linking** (from `claude/nice-kowalevski-dcf756`, `9a65b8ca`):
  - Against the emulators, on any computer: `cd server && npm run
    emulators`, then `npm run web`, and open
    `http://localhost:5173/?emu&idp=ada#/tour/online` (never the plain
    address). Pass 5,000 chips, then Continue with Google: "Kept." Then
    `?emu&player=2&idp=ada`: pass 6,000, Continue with Google, and "Switch
    to it" warns about the chips left behind and switches. On
    `player=3`, "Not now" stays hidden after a reload.
  - On devices, after the functions are deployed and the setup in
    OWNER-TODO.md's "Account linking" is done (Apple's Services ID and key,
    Game Center in Xcode and App Store Connect, Play Games Services, the
    Android SHA-1s, the iOS REVERSED_CLIENT_ID): link, reinstall, sign back
    in, and get the same account ID and chips. Google on Android; Apple on
    the iPhone (with Hide my email, then Continue with Apple on Android);
    Game Center on the iPhone (signed in to Game Center first); Play Games
    on Android as a tester. A Steam account is never asked.
  - The ask's rule is now the owner's (`claude/keep-ask`).

## Test builds

A test build is a throwaway branch that merges branches at stage 2, so
the owner can try them together on a device. It is never merged itself:
each branch in it is merged on its own once tested. Build it in the main
checkout (switch to the test branch, build, switch back to main): a new
worktree costs 2-4 GB, and on 3 December the Mac's disk was down to its
last 2 GB.

- `test/2026-12-06` (local only, built in the `claude/voices` worktree,
  because the main checkout holds the voice files uncommitted): main at
  `9e2f7fa6` + `claude/finale-exit` + `claude/admin-google-only` +
  `claude/save-safe` + `claude/card-shark-blink` + `claude/privacy-name` +
  `claude/delete-ask` + `claude/small-phone` + `claude/station-lens` +
  `claude/voices`, merged with no conflicts. `npm run check` passes (the
  one warning, FDR's long callout, is older). An unlocked Debug build
  (`build:test`) for the owner's iPhone, built on 6 December 2026, adds the
  voices and the recorded table sounds to everything in 2026-12-05b.
  Rebuilt at `8b0d263a` the same day with the status-0 fix (the first
  build on the phone spoke no lines); installed and playing voices. Rebuilt
  again at `e3a8c4c8` with `claude/heads-back` and the voices' latest (the
  synthesised chips, callouts that wait their turn); installed. And at
  `6693b709` with every line voiced (182 MB of dist/); installed. And at
  `5ba3ca49` with the plain words and only the shuffle recorded; installed.
- `test/2026-12-05b` (local only): main at `da8a6b0d` +
  `claude/finale-exit` + `claude/admin-google-only` + `claude/save-safe` +
  `claude/card-shark-blink` + `claude/privacy-name` + `claude/delete-ask`,
  merged with no conflicts. `npm run check` passes on it (the one warning,
  FDR's long callout, is older). An unlocked Debug build (`build:test`, every
  table and figure open, its save under `legends-poker/save-unlocked`) was
  installed OVER the old test build on the owner's iPhone on 5 December
  2026, so its first launch is the save migration's test. Nothing deployed
  from it (the admin functions went out from their own branch). The owner's
  tests are in each branch's entry. Adds `@capacitor/preferences`: on the PC,
  `npm install` before an Android build of it.
- `test/2026-12-05` (local only): main at `8fd06738` + `claude/loki` +
  `claude/keep-ask` + `claude/short-buyin` + `claude/other-half` +
  `claude/topup-reminders`. Installed on the owner's iPhone and the
  functions deployed from it on 5 December 2026. Everything in it is now in
  main (the same code): the branch can be deleted.
- `test/2026-12-03` (local only): main at `85cb7fdd` + `claude/stranger-name`
  + `claude/firebase-apps`. A Debug build of it was installed on the
  owner's iPhone on 3 December 2026. Everything in it is now in main: the
  branch can be deleted.

## Old branches never merged: decide each one

Checked on 3 December 2026: main has none of this work (no TESTFLIGHT.md,
no no-encryption flag in Info.plist, no Wi-Fi address in serve.mjs, no
portrait beside your name). All were cut from main in September or
October, so merging any of them now means conflicts; redoing the part
still wanted on a fresh branch may be cheaper. For each: merge, redo, or
delete.

- `origin/claude/great-dijkstra-7pqags` (8 commits, last 1 December): the
  TestFlight notes and the Info.plist flags an upload needs (no
  encryption, arm64); your figure's face beside your name; the Green
  Knight's head back on his neck; Washington's talking hand a right hand;
  Lincoln's beard staying when he talks; FIX-LATER notes. Holds all of
  `origin/claude/brave-bardeen-23f4ap` and the same change as
  `origin/claude/seat-banners-held-tells`. **The Knight, Washington and
  Lincoln fixes and the notes are now on `claude/heads-back`** (6 December);
  what is left here is TestFlight and the face beside your name.
- `origin/claude/brave-bardeen-23f4ap` (3 commits, October): TestFlight
  only; inside great-dijkstra.
- `origin/claude/seat-banners-held-tells` (1 commit, November): the Knight's
  head and Washington's hand; the same subject as a great-dijkstra commit,
  now on `claude/heads-back`: delete once that is merged.
- `origin/claude/confident-hamilton-vcy8hr` and
  `origin/claude/cool-curie-2nbhme` (2 commits each, 18 October): two
  tries at the Green Knight's helm and shoulder seams. ART-PIPELINE.md's
  prompt still names `cool-curie`.
- `origin/claude/iphone-setup-testing-qy9j6v` (1 commit, September): the
  web server prints the Wi-Fi address a phone should open.
- `claude/peaceful-brahmagupta-nsqrnx` (local only, 2 commits, October):
  an early Capacitor iOS project and phone layout. Main has both, built
  since another way: probably superseded.
- `origin/claude/seeded-rng-determinism-b0x3iq` (14 commits, September): an
  early line (Vite and React, GitHub Pages, its own save). Main went
  another way: superseded.

## Merged (the last two weeks)

- `claude/voice-prep`: the voice tool's finish (every clip trimmed, mono
  32 kbps; `npm run voice -- check`), merged 6 December 2026 at the
  owner's word (`b11588db`), before the first real voice run, which it had
  to precede. Tooling only. Its test is under "Still to test" above.

- `claude/loki`, `claude/keep-ask`, `claude/short-buyin`,
  `claude/other-half` and `claude/topup-reminders`: merged 5 December 2026
  at the owner's word, before their device tests (`ad4a7f8e`, `cd1460b0`,
  `8052ae2a`, `d268fef0`, `c962cbd4`); `npm run check` passes on main, and
  every emulator suite passed on the same code. The functions on
  `legends-poker` were deployed from that code the same day. The tests are
  under "Still to test" above.

- `claude/diver`: the Diver, the beta testers' figure (the puppet and the
  server grant, `server/src/beta.ts`), merged 5 December 2026
  (`00133394`). The owner tested it on the iPhone: picked, played, "yours
  to keep". Live on `legends-poker` since 5 December.
- `claude/online-stakes`: online stakes (four buy-ins, blinds that never go
  up), buying back in after a bust, and the chip store with no payment
  connected, merged 5 December 2026 (`493dba28`). The owner tested it on
  the iPhone. Live on `legends-poker` since 3 December. Its worktree
  (`.claude/worktrees/online-stakes`, which also held `claude/diver`) was
  removed on 5 December.
- `claude/stranger-name`: the player is "Stranger" at every table, merged
  3 December 2026 (`7fca98c3`). It carried `claude/nice-kowalevski-dcf756`
  at `2b9efcc0`: the voice lines and Loki at an empty chair
  (`origin/claude/pensive-curie-fa15nj`) and the monetization records
  (`origin/claude/monetization-user-retention-etgf4k`); those two GitHub
  branches can be deleted.
- `claude/firebase-apps`: the iOS, Android and Steam apps registered in
  Firebase, merged 3 December 2026 (`bb443da9`).
- `claude/nice-kowalevski-dcf756`: account linking, merged 3 December 2026
  (`f974132c`). Its worktree is still on disk (the account-linking
  session's).

- `claude/vigilant-mcclintock-6ad7e4`: App Check, merged 2 December 2026
  (`6251bb18`). Its worktree was removed on 3 December.
- `claude/strange-margulis-f04c4f`: Dr. Diamonds kept as drawn, merged by
  2 December 2026. Its worktree was removed on 3 December.

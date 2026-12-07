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

None. The ten branches in `test/2026-12-06` went into main together on
6 December 2026 as Release 1.1 (under Merged, below).

## Still to test (merged before the owner tried them)

These went into main at the owner's word before their device tests, so
the tests are kept here until done. Tick each off by deleting it.

The ten merged on 6 December 2026 (Release 1.1) are all in
`test/2026-12-06` on the owner's iPhone, and in the 1.1 store build. The
voices and the heads were tried there; these eight were not yet:

- **The champion stays for the last scene** (from `claude/finale-exit`):
  beat Death at the finale and watch his chair through the closing scene
  (he fades as "He gets up, slowly, and goes out into the rain" shows);
  beat any tour table's champion and they say their last line before they
  leave; at the Pyre the Phoenix still burns down at once.
- **Admin without a code** (from `claude/admin-google-only`, live since
  5 December): open https://legends-poker.web.app/admin/ in Safari or
  Chrome and sign in with Google; no authenticator code is asked.
- **The save kept safe** (from `claude/save-safe`): install OVER the
  current app (never delete it first: that wipes both copies and proves
  nothing), check the campaign is all there (name, tables, ledger, marks),
  play a hand or change a setting, close the app fully, reopen, check
  again. Android the same from the PC (`npm install` first: it adds
  `@capacitor/preferences`); the desktop app the same, and look for
  `%APPDATA%\com.cddevs.legendspoker\save.json`.
- **Deleting the account asks in the game** (from `claude/delete-ask`):
  Settings, Delete my online account: the game's own panel, twice, not a
  system alert; answer "Keep it". A real deletion only on a throwaway
  account (`?emu&player=9`).
- **Your name in the privacy draft** (from `claude/privacy-name`): read
  `server/site/privacy.html` ("Your name at an online table"). Not
  deployed: it goes live with the next hosting deploy, with the other
  placeholders.
- **The Card Shark blinks** (from `claude/card-shark-blink`): pick it as
  your figure (Ledger, Your Account) and play an open table with one
  opponent, where you are seen; or the bench,
  `http://localhost:5173/?emu#/puppet/card_shark`.
- **Small phone** (from `claude/small-phone`): any table's intro has Take
  your seat on screen without scrolling; a mark earned at a table shows
  as one thin gold line at the top, never over a face.
- **The Station's lens** (from `claude/station-lens`): at the Station
  before the AI takes its chair, a lit lens at the top centre, over the
  Earth.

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

- `test/2026-12-06` (local only, built in the `claude/voices` worktree):
  everything in it is now in main (Release 1.1, 6 December): the branch
  can be deleted, and the `claude/voices` worktree removed. It was main at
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
  `npm install` before an Android build of it. Everything in it is now in
  main (Release 1.1): the branch can be deleted.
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
  Lincoln fixes and the notes are in main** (from `claude/heads-back`,
  6 December); what is left here is TestFlight and the face beside your
  name. Its no-encryption flag would spare the export-compliance question
  App Store Connect asks of every upload (1.1 went up without it).
- `origin/claude/brave-bardeen-23f4ap` (3 commits, October): TestFlight
  only; inside great-dijkstra.
- `origin/claude/seat-banners-held-tells` (1 commit, November): the Knight's
  head and Washington's hand; the same subject as a great-dijkstra commit,
  in main since 6 December (from `claude/heads-back`): delete it.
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

- `claude/release-1.1`: **Release 1.1 (build 2)**, PR
  [#12](https://github.com/dornanchris/legendspoker/pull/12), merged
  6 December 2026 at the owner's word (`3924dee7`): `claude/finale-exit`,
  `claude/admin-google-only`, `claude/save-safe`, `claude/card-shark-blink`,
  `claude/privacy-name`, `claude/delete-ask`, `claude/small-phone`,
  `claude/station-lens`, `claude/voices` (every line voiced, plain words,
  only the shuffle recorded) and `claude/heads-back`, merged together with
  no conflicts, and the version bumped (iOS 1.1 (2), Android versionCode 2
  / 1.1, package.json 1.1.0). `npm run check` passes. The voices and the
  heads were tried on the owner's iPhone; the other eight's tests are under
  "Still to test". Five voices (Medusa, Davy Jones, Merlin, Lancelot,
  Javert) say fewer plain words: FIX-LATER.md, left for now (the owner).
  Archived from main (`build:app`, locked, not the test build) and
  uploaded to App Store Connect on 6 December 2026: "Upload succeeded",
  processing there. Export compliance is asked in App Store Connect (no
  `ITSAppUsesNonExemptEncryption` in Info.plist yet).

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

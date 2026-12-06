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

- **`claude/keep-ask`**, stage 2 (checks pass), from main at `045bfe65`.
  "Keep your account" is asked only when something would be lost: chips over
  the 2,000 top-up, or a figure (the owner's rule; it was 5,000 chips or 40
  hands). Also records the owner's decisions of 5 December in the docs
  (`053f50a6` adds the short-stack gap and the fraud flag's thresholds).
  `819add97`: in the apps the ask and its Settings entry stay hidden until
  a sign-in is set up and listed in `READY` (web/online/keep.ts; all empty
  now), so testers are never asked with buttons that fail.
  check:links and every emulator suite pass. Server code: it takes effect
  only with a functions deploy (`cd server && firebase deploy --only
  functions --project live`). To try, after the deploy: in a browser, a
  fresh account (`?player=N`) sees no ask at 2,000 chips; win one pot and
  the Online card asks to keep the account. In a new phone build, play a
  hand (you get the Diver): no ask, and no "Keep your account" in Settings.
- **`claude/topup-reminders`**, stage 2 (checks pass), `ec9fc2e4`, from main
  at `0fe45366`. A phone notification at the next top-up (midnight or noon
  UTC) while your chips, wallet and table together, are under 2,000: "Your
  chips are back up to 2,000. A seat is waiting." Local to the phone
  (`@capacitor/local-notifications`): no server change, no deploy. Asked
  once on the Online card the first time you are short, and switched in
  Settings; the browser and the Steam build show nothing. Typecheck,
  `web/online/remind-check.ts` and an iOS build (xcodebuild) pass; not run
  on a phone yet. It adds an npm package: on the PC, `npm install` before
  building. To try (iPhone or Android build of it): drop under 2,000 at a
  table and leave; the Online card offers the reminder; say yes and allow
  notifications; close the app; it arrives at 5 am or 5 pm your time, and a
  tap opens Online. Settings has "Top-up reminders".
- **`claude/short-buyin`**, stage 2 (checks pass), `4a884b3b`, from main at
  `0a209e5c`. Online: a wallet under 2,000 sits down at the smallest stake
  (or buys back in after a bust) with everything it has, instead of waiting
  up to 12 hours for the top-up (the owner's call). No chips are made; the
  bigger stakes still ask their whole buy-in. check:ledger, `npm run check`
  and every emulator suite pass. Server code: it takes effect only with a
  functions deploy, and the screens with a new build. To try, after both:
  play a few hands at the 2,000 stake, stand up with under 2,000, and the
  Online card says "you sit down with all of it"; Find a table seats you
  with that many. Bust and buy back in with under 2,000 in the wallet: the
  button says the amount.
- **`claude/other-half`**, stage 2 (checks pass), `7f72c450`, from main at
  `0a209e5c`. Jekyll's exit line no longer hints that the other half comes
  back ("If a small man in my coat..." is now a plain good night), and when
  Hyde walks back in for Jekyll, or Jekyll for Hyde, Death writes a secret
  mark, "The Other Half" (the owner: "excessively rare", so an achievement
  and nothing more). No ENGINE_VERSION bump. `npm run check` passes,
  check:other writes the mark in every seed it forces. To try: knock Jekyll
  out at Transylvania and read his exit line; the return itself is too rare
  to play for (check:other forces it).
- **`claude/loki`**, stage 2 (checks pass), `26dec658`, from main at
  `3999d20d`. Loki plays well now (bluffs less, believes bets, reads better,
  check-raises, no river bluffs into players who never fold), and a reload
  during his six-seven scene plays the scene again instead of skipping it.
  ENGINE_VERSION 18: a table saved mid-sitting under 17 is released, not
  resumed. `npm run check` passes; both reload cases were played in the
  browser (`?emu`). The unlocked test build is on the owner's iPhone (5
  December 2026; again in `test/2026-12-05`). To try:
  - Win a pot holding a six and a seven while a chair is empty; when Death
    asks whether Loki stays, close and reopen the app. The scene plays
    again, then the question.
  - Win one at a full table; after Loki takes the chair, close and reopen
    before acting. Death's ruling and Loki's entrance play again.
  - Play a few orbits with Loki seated (an open table, once he is met): he
    should take pots off you, not hand them over.

## Still to test (merged before the owner tried them)

These went into main at the owner's word before their device tests, so
the tests are kept here until done. Tick each off by deleting it.

- **"Stranger"** (from `claude/stranger-name`): play a table until the room
  warms to you: no "Respect" toast, and the line that marks it says
  "Stranger"; your banner shows the name you signed; the curtain call no
  longer says "The table calls you"; the ledger's house rules and the
  marks "Known by Name" and "Respected" read right.
- **Loki at an empty chair** (from `origin/claude/pensive-curie-fa15nj`):
  win a pot holding a six and a seven while a chair is empty; Loki appears
  and you choose. ENGINE_VERSION is now 17, so a table saved mid-sitting
  under 16 is released (with an explanation) rather than resumed.
- **Voices:** before the first generation with `--go`, set the output to
  32 kbps and trim the silences.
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

- `test/2026-12-05` (local only): main at `8fd06738` + `claude/loki` +
  `claude/keep-ask` + `claude/short-buyin` + `claude/other-half` +
  `claude/topup-reminders`. The unlocked Debug build of it was installed on
  the owner's iPhone on 5 December 2026. The functions are NOT deployed, so
  against the live server: keep-ask's new rule and short-buyin's seat with
  under 2,000 do not work yet (the card says "you sit down with all of it",
  the old server refuses). The app-only parts can be tried now: no "Keep
  your account" anywhere, the top-up reminder, Loki and his reload fix,
  Jekyll's line.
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
  `origin/claude/seat-banners-held-tells`.
- `origin/claude/brave-bardeen-23f4ap` (3 commits, October): TestFlight
  only; inside great-dijkstra.
- `origin/claude/seat-banners-held-tells` (1 commit, November): the Knight's
  head and Washington's hand; the same subject as a great-dijkstra commit.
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

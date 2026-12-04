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

### `claude/stranger-name` — the player is "Stranger" at every table

- **Stage: 2, checks pass** (3 December 2026).
- **Holds:** commit `295cf585`. No earned names and no respect toast; the
  characters call the player "Stranger" and the table banner shows the name
  they signed. Dialogue and presentation only, no ENGINE_VERSION bump.
- **Built on** `claude/nice-kowalevski-dcf756` as it was at `2b9efcc0`, so
  merging this also merges the voice lines, Loki at an empty chair and the
  monetization records (see that entry, and its owner's test).
- **Checks:** all of them on 3 December, and a look in the browser (with
  `?emu`); check:data and tsc again before the commit.
- **Owner's test:** play a table until the room warms to you: no "Respect"
  toast, and the line that marks it says "Stranger"; your banner shows the
  name you signed; the curtain call no longer says "The table calls you";
  the ledger's house rules and the marks "Known by Name" and "Respected"
  read right.

### `claude/nice-kowalevski-dcf756` — voice lines, Loki at an empty chair, monetization records, and account linking

- **Stage: 2, checks pass** (3 December 2026). Built by [Build account
  linking for online
  play](claude://claude.ai/epitaxy/local_ef268f34-e8a6-4ff5-ba6e-eef5f9a25fa4).
- **Holds:** the two cloud branches merged (`2b9efcc0`):
  `origin/claude/pensive-curie-fa15nj` (ElevenLabs voice designs and a
  generator; six-seven with an empty chair: Loki appears and the player
  decides) and `origin/claude/monetization-user-retention-etgf4k` (the
  owner's calls on chip packs and the Washington block, the Diver's
  prompts, save safety and back-burner figures in FIX-LATER). On top,
  `9a65b8ca`: account linking (keep the online account with Google, Apple,
  Game Center, Play Games or Steam; the ask "Keep your account"; Settings
  shows what is linked; a second device can switch to it). It touches
  none of claude/stranger-name's files.
- **Checks:** all of them passed on the merge, 3 December; after the
  linking commit, `npm run check` (with the new check:links), the server's
  check:emu (with the new link-emulator-check) and its tsc, and a run in
  the browser under `?emu`. Nothing native has been run yet: the linking
  adds a sign-in plugin that `npm run ios` / `npm run android` installs.
- **Know before merging:** ENGINE_VERSION goes 16 to 17, so a table saved
  mid-sitting is released (with an explanation) rather than resumed.
  Before the first voice generation with `--go`, set the output to 32 kbps
  and trim the silences. Linking on a phone needs the functions deployed
  and the console setup in this branch's OWNER-TODO.md ("Account linking"):
  Apple's Services ID and key, Game Center and Play Games Services, the
  Android SHA-1s, the iOS REVERSED_CLIENT_ID. The Token Creator role is
  already done (3 December).
- **Decision owed:** the ask appears at 5,000 chips or 40 hands
  (`KEEP_CHIPS`, `KEEP_HANDS` in server/src/links.ts): proposals, waiting
  for the owner's yes.
- **Owner's test:**
  - Loki: win a pot holding a six and a seven while a chair is empty; Loki
    appears and you choose.
  - Linking against the emulators, on any computer: `cd server && npm run
    emulators`, then `npm run web`, and open
    `http://localhost:5173/?emu&idp=ada#/tour/online` (never the plain
    address). Pass 5,000 chips, then Continue with Google: "Kept." Then
    `?emu&player=2&idp=ada`: pass 6,000, Continue with Google, and "Switch
    to it" warns about the chips left behind and switches. On
    `player=3`, "Not now" stays hidden after a reload.
  - On devices, once deployed and set up: link, reinstall, sign back in,
    and get the same account ID and chips. Google on Android; Apple on
    the iPhone (with Hide my email, then Continue with Apple on Android);
    Game Center on the iPhone (signed in to Game Center first); Play Games
    on Android as a tester. A Steam account is never asked.
- After it merges, the two `origin/claude/...` branches above can be deleted.

### `claude/firebase-apps` — the iOS, Android and Steam apps registered in Firebase

- **Stage: 2, checks pass** (3 December 2026).
- **Holds:** commit `8abb537d`, on main as it was at `6251bb18`.
  `ios/App/App/GoogleService-Info.plist` (in the App target),
  `android/app/google-services.json`, `DESKTOP_FIREBASE_APP_ID` in
  `server/.env.legends-poker`, and OWNER-TODO.md brought up to date.
- **Checks:** check:appcheck; Xcode opens the project with the plist in it.
- **Owner's test:** `npm run ios` no longer prints "App Check: off in the
  ios app", and the app still opens and plays online on your phone;
  `npm run android` builds. App Check only counts tokens (monitoring), so a
  build that has none still works.
- **After merging:** deploy the functions (`cd server && firebase deploy
  --only functions --project live`) for the Steam app id; not urgent, it
  matters only once Steam's keys are in.

## Test builds

A test build is a throwaway branch that merges branches at stage 2, so
the owner can try them together on a device. It is never merged itself:
each branch in it is merged on its own once tested. Build it in the main
checkout (switch to the test branch, build, switch back to main): a new
worktree costs 2-4 GB, and on 3 December the Mac's disk was down to its
last 2 GB.

- `test/2026-12-03`: main at `85cb7fdd` + `claude/stranger-name`
  (`295cf585`) + `claude/firebase-apps` (`8abb537d`); merge `33fa54cd`.
  check:data and tsc pass. A Debug build was installed on the owner's
  iPhone on 3 December 2026. Not in it: account linking (needs the
  functions deployed and the sign-in setup first). Try everything listed
  under claude/stranger-name, claude/firebase-apps, and Loki under
  claude/nice-kowalevski-dcf756.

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

- `claude/vigilant-mcclintock-6ad7e4`: App Check, merged 2 December 2026
  (`6251bb18`). Its worktree was removed on 3 December.
- `claude/strange-margulis-f04c4f`: Dr. Diamonds kept as drawn, merged by
  2 December 2026. Its worktree was removed on 3 December.

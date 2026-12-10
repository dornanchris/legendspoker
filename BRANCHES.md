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

`claude/one-voice`, from the owner's test of the three redone branches
(merged 7 December 2026, under Merged), `claude/talk-faces` and
`claude/baker-seats`. Not pushed or deployed.

- `claude/one-voice` (**checks pass**, 1 commit, `712d3c11`): one voice at
  a time. The owner, testing the three redone branches: the Green Knight returned
  while Merlin was talking to Lancelot, and the narrator's, the Knight's and
  Death's lines were lost (an older bug, on main too). Table talk and story
  lines now take turns: a story line waits for the talk's line or any voice
  to finish, the talk waits for the story. Presentation only. Checked:
  typecheck; Camelot played five minutes in headless Chrome with every clip
  logged: 10 cut-offs involving a line on main, none on the branch, the same
  pace. **To try:** play a few tables with sound on: no line cut off or
  spoken over, banter exchanges heard whole, arrivals and knock-outs heard
  in full, and play no slower than before.

- `claude/talk-faces` (**checks pass**, 5 commits, `7d327d22` to
  `58a6a901`; was `claude/sherlock-talk-face`): everyone talks with one
  face. The owner: as Holmes says "The dealer arranged it" in the
  deerstalker, "his face does not line up with his body", and "the same
  thing happened with Nemo"; then, of the rest, "yes, fix them". A talk
  gesture laid the moving head over a drawing that still had its own head,
  so any sway or glance down showed a second cap, brim, nose, jaw, crest or
  hood. Sixteen puppets now have that drawn head cut away: Baker Street's
  four (Holmes in both looks, Nemo, Javert, the Cat) and the Astronaut, the
  Grey, the Martian, the Phoenix (which now speaks with its own beak and
  crest), Dracula, the Horseman, Hyde, Jekyll, Caesar, JFK, Loki and Death
  as a player. Then the three leftovers ("Go ahead and fix those too"):
  Death's moving skull had see-through specks (its highlights, taken for
  paper), now kept; JFK's drawn chin tip is repainted as his coat and a band
  of drawn jaw line cut; Caesar's nape tuft is repainted as his neck. Art,
  plus two opt-in options in pose_rig.py (a fill that repaints from a chosen
  area; a lower bar for a master's drop_white); Dracula, rebuilt as a check,
  came out visually identical. Checked: the puppet audit and check:data
  pass; every talk pose at the extremes of the sway, offline; Holmes, the
  Phoenix and JFK on the bench. **To try:** watch anyone speak a line, at Baker Street
  first (Holmes's plant at hand 4, in the deerstalker and once bareheaded),
  then the Station, Transylvania, Rome's Caesar, the Pyre, a guest, the
  finale: one face riding on the collar, nothing beside the chin or behind
  the hat, and nothing missing from collars, capes or hands.

- `claude/baker-seats` (**checks pass**, 2 commits, `dd946f83` and
  `058c60aa`): Baker Street reseated so the coats alternate grey, blue,
  grey, blue: the Cheshire Cat, Nemo, Holmes, Javert. The owner: "two blue
  characters on the left and two gray on the right", and then, of the first
  swap, "Maybe swap the blues with the grays. right now Cheshire looks a
  little tougher to see against the background": in seat 1 he sits against
  the dark curtain. Holmes moves from the chair nearest the fire to the next
  one; his entrance line still says he is in his own chair by the fire (left
  as it is: it is voiced). ENGINE_VERSION 19, so a seat saved under 18 at
  any table is released with an explanation. Checked: typecheck,
  check:data, check:replay (24 tables), check:look, 20 Baker Street
  tourneys (no stalls, no chip leaks), and the staged table in the browser,
  at phone proportions too (the Cat whole, tail and all). **To try:** open
  Baker Street: the coats alternate, each figure faces the table's centre,
  and the Cat's tells, his fade among them, play in his new chair. It and
  `claude/talk-faces` both edit the Cat's and Javert's READMEs, in
  different places: they merge without conflict.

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

- `test/2026-12-07b` (local only): main at `1813a024` + the four open
  branches, merged with no conflicts (`b308584d`). An unlocked Debug build
  installed over `test/2026-12-07` on the owner's iPhone on 7 December 2026
  and launched: adds `claude/one-voice`. Nothing deployed.
- `test/2026-12-07` (deleted, `161e3ac5`; inside 2026-12-07b): main at `cb955893` +
  `claude/no-encryption` + `claude/face-by-name` + `claude/knight-seams`,
  merged with no conflicts. An unlocked Debug build
  (`build:test`, 1.1 (2), every table and figure open, its save under
  `legends-poker/save-unlocked`) was installed OVER the old test build on
  the owner's iPhone on 7 December 2026 and launched. Nothing deployed (none
  of the three touches the server). The owner's tests are in each branch's
  entry under Open branches.

The four test builds of 3-6 December (`test/2026-12-03` `33fa54cd`,
`test/2026-12-05` `21895beb`, `test/2026-12-05b` `a7c22d71`,
`test/2026-12-06` `5ba3ca49`) were deleted on 7 December 2026: they held
only merges of branches now in main.

## Old branches never merged: decide each one

Decided on 7 December 2026 (the owner: "Yes, do that").

Deleted (tips kept here, in case): `origin/claude/brave-bardeen-23f4ap`
(`6064be35`, TestFlight only, inside great-dijkstra),
`origin/claude/seat-banners-held-tells` (`a63db39e`, in main since
heads-back), `origin/claude/seeded-rng-determinism-b0x3iq` (`ea02795c`, the
September line main went another way from), `claude/peaceful-brahmagupta-nsqrnx`
(local, `bc339fd3`, an early Capacitor project and phone layout, superseded),
and `origin/claude/great-dijkstra-7pqags` (`35618b41`) once its two
wanted parts were redone (`claude/no-encryption`, `claude/face-by-name`).

Still here:

- `origin/claude/confident-hamilton-vcy8hr` (2 commits, 18 October): the
  Knight's helm cut, in main since `claude/knight-seams` merged (7
  December): delete it.
- `origin/claude/cool-curie-2nbhme` (2 commits, 18 October): the Knight's
  holly clean-up (ported in `claude/knight-seams`) and a rail hairline fix
  in `web/puppet/stage.ts` that is NOT ported: it touches every figure, so
  it wants its own branch (FIX-LATER.md). ART-PIPELINE.md's prompt still
  names this branch.
- `origin/claude/iphone-setup-testing-qy9j6v` (1 commit, September): the
  web server prints the Wi-Fi address a phone should open. Optional.

## Merged (the last two weeks)

- `claude/no-encryption`, `claude/face-by-name` and `claude/knight-seams`:
  merged 7 December 2026 at the owner's word, after their iPhone test in
  `test/2026-12-07` ("all good"): `956d5b3c`, `a848dfab`, `d4ebfc8d`.
  `npm run check` passes on main and puppet_audit finds nothing missing. Not
  pushed. The encryption flag shows on the next upload (App Store Connect
  should not ask). `origin/claude/confident-hamilton-vcy8hr` can now be
  deleted (its helm cut is in main).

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

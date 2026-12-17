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

The four in `test/2026-12-10` were pushed to GitHub on 15 December 2026,
each with its own pull request (#13 to #16), to be merged one by one.
A PR merged on GitHub needs
`git pull` on main here afterwards. On 15 December 2026 the owner chose to
skip the iPhone tests of #14 to #16 and try them on TestFlight, on other
phones too: they are merged untested, one by one, their tests moved to
"Still to test". The functions on `legends-poker` were deployed from
`test/2026-12-10` (`fd2f2c3c`) the same day, at the owner's word: the
server parts of legends-online, save-follows and begin-again are live.

- `claude/bubbles-in-view` (1 commit, `ac61d532`), from main at `c9f39cf0`.
  **Stage 2, checks pass** (`npm run check`; looked at in the browser).
  Your note of 16 December 2026: on the iPhone, speech bubbles were off the
  screen or covered things. On a phone held sideways a long line ran up to
  44 px off the top, an end seat's ran into the notch, and the Menu and
  hand count (drawn over the room) hid their words. Now a bubble keeps
  inside the screen, out of the notch, clear of the Menu, fast-forward and
  hand count: sideways first; seat 1's line sits beside the Menu with its
  pointer slanted back to the speaker; down over the speaker's own head
  only where it must. On a phone a line is wider (300 px, was 210), so a
  long one is three lines tall, not five. Death's lines too. Checked at the
  iPhone 16 Pro's size with its notch faked, the Pro Max's and the SE's, in
  every room and the finale; a sitting played through, nothing out of
  place. The Cyclops and Cerberus (big figures) still take a long line
  about 30 px into the top of their heads. **To try** on the iPhone: sit at
  the White House and watch Lincoln (seat 1, under the Menu) and Washington
  (seat 4, under the hand count) talk; then Athens (the Cyclops). Does
  anything run off the screen, sit in the notch, or cover a face, the
  Menu, your cards or the buttons? Not pushed. In `test/2026-12-16` on
  the iPhone.
- `claude/rail-hairline` (2 commits, `582b62cc` and `d60fb845`), from main
  at `c9f39cf0`. **Stage 2, checks pass** (`npm run check`; looked at in the
  browser). OWNER-TODO.md's
  Ready now item: near the table's ends a hairline of the rail's edge could
  show through a forearm. The table now covers a figure only below both its
  own line and the rim (`web/puppet/stage.ts`, redone from cool-curie's
  `fef744de`). Magnified, the end seats' forearms are whole; the figures
  sway, so an exact before and after was not caught. **To try**: at any
  table, look closely at the end seats' (1 and 4) forearms where they cross
  the rail: no thin line through the sleeve or cuff, and nothing else
  changed. Not pushed. In `test/2026-12-16` on the iPhone.
- `claude/beta-road` (1 commit, `3090b0fe`), from main at `d1adaf61`.
  **Stage 2, checks pass** (`check:data`). Docs only: CLAUDE.md's "Next
  milestone" rewritten as the road to the beta (LAUNCH.md's stages 1 and
  2: what is left, cheapest first), and OWNER-TODO.md's "Coding left"
  brought up to date (the 9 and 10 December decisions built, revoking Sign
  in with Apple moved to Ready now, TestFlight 1.1 (3) to try). Nothing to
  try on a device: read it and merge. Not pushed.
- `claude/clearer-tells` (2 commits, `a76ada5e`), PR
  [#13](https://github.com/dornanchris/legendspoker/pull/13), from main at `8e594215`.
  **Stage 2, checks pass** (typecheck, `npx tsx web/puppet/ik-check.ts`;
  watched on the bench). Your call of 9 December 2026: a tell was too fast to
  catch. Every held gesture now holds its pose 1.6 times as long (about 4 s,
  was 2.5), then snaps back as before. Tells, idles and fidgets alike, so a
  gesture's length still says nothing (rule 2). `GESTURE_HOLD` in
  `web/puppet/player.ts`. The first try also eased into the pose at 0.6x;
  on the iPhone that looked wonky and showed where the arms join (your
  words, 10 December), so the move into the pose is back at the speed it
  was drawn (the second commit). In TestFlight 1.1 (3) (`test/2026-12-15`),
  unmerged. **To try** (TestFlight, or `test/2026-12-10` on the iPhone):
  sit at the White House and Athens and watch the figures while you are
  folded: do the gestures look like they did before, only held longer, and
  does a tell now catch the eye?
- `test/2026-12-10`, from main at `03f9990b`: the four branches above
  (clearer-tells, legends-online, save-follows, begin-again; not
  settle-decisions, docs only) merged, `fd7d2dac`; clearer-tells'
  second commit merged in after, `fd2f2c3c`. One conflict, the
  expected one in `src/save.ts` (both fields kept). `npm run check`,
  `check:again`, `check:phoenix` and `check:look` pass on it. The REAL
  build, not the unlocked one (the save's copy is off in the unlocked
  build), so the legends you see are the ones you knocked out, and Begin
  again shows only once this phone's own campaign has won the finale.
  Installed over `test/2026-12-09` on the iPhone on 10 December 2026 and
  launched; installed again the same day with the tells fixed (the phone
  was locked, so it was not launched). The functions on `legends-poker`
  were deployed from it (`fd2f2c3c`) on 15 December 2026, after `npm run
  check`, `check:again` and all four `check:emu` suites passed on it.
  Its other three branches were merged into main on 15 December 2026;
  delete it once clearer-tells is merged or dropped. Never merged itself: each branch is merged
  on its own. (`test/2026-12-09`, `ac55a4b4`, the first three only, was
  deleted the same day: all of it is in this one.)
- `test/2026-12-15`, from main at `642b3069` (#14 to #16 merged, build
  1.1 (3)): `claude/clearer-tells` merged in, `137a0ca5`,
  no conflicts; the same code as `test/2026-12-10` plus the build number.
  Typecheck and `ik-check` pass on it (main's `npm run check` and
  `check:again` passed on the same code without clearer-tells). **Uploaded
  to App Store Connect as TestFlight build 1.1 (3)** on 15 December 2026,
  at the owner's word ("whatever has the most latest changes"): the locked
  store build (`build:app`, not the unlocked one), Release, team
  3UPB73492K, "Upload succeeded", processing there. Never merged itself;
  delete it with `test/2026-12-10` once clearer-tells is merged or dropped.
- `test/2026-12-16`, from main at `b46069bc` (keen-pasteur in it):
  `claude/rail-hairline`, `claude/bubbles-in-view` and
  `claude/clearer-tells` merged in, `14ddf4d9`, no conflicts. `npm run
  check` passes on it. The locked store build (`build:app`), Debug,
  **installed on the iPhone on 16 December 2026 and launched**, at the
  owner's word ("send to my iphone"). So the phone now has keen-pasteur's
  three changes too (below, under Still to test). Never merged itself;
  delete it once its three branches are merged or dropped (with
  `test/2026-12-10` and `test/2026-12-15`).

## Still to test (merged before the owner tried them)

These went into main at the owner's word before their device tests, so
the tests are kept here until done. Tick each off by deleting it.

Merged on 16 December 2026 from `claude/keen-pasteur-f2a9io` (another
session's three changes, brought in at the owner's word; in
`test/2026-12-16` on the iPhone):

- **Transylvania reseated**: Van Helsing, the Headless Horseman, the Wolf
  Man, then Jekyll or Hyde (the Horseman and the two-man chair swapped, so
  Van Helsing and Jekyll no longer sit side by side). ENGINE_VERSION 20: a
  Transylvania seat saved before is released with an explanation.
- **The board on a short screen**: once moved clear of your cards it grows
  to the right; to the river at Rome, the last card no longer lies on your
  own.
- **Lincoln's chin**: no second chin in his all in, collect, lean back, bet
  and peek poses.

Merged on 15 December 2026, to be tried on TestFlight 1.1 (3) (the owner: "see if
it works on other phones too"); their server parts are live on
`legends-poker`, online testing still on:

- **Beaten legends online** (from `claude/legends-online`, PR #14): Online,
  Choose your figure: only legends you have personally knocked out (taken
  their last chip; it counts as that hand is played, at any table) are
  listed, tagged Legend,
  with a note under the figures while any are hidden; no Buy button while
  testing is on (every listed one is free to wear). Knock out someone new
  (an open table heads up is quickest; the Ledger says "You have knocked
  him out N times" for those already done) and they are listed. Sit down
  as one: they act out the table and fidget, never a tell.
- **The save follows the account** (from `claude/save-follows`, PR #15):
  first check on the iPhone that Settings, Keep your account lists Google
  (it is the sign-in Chrome will use; on 9 December Google was found on
  another online account and offered the switch). Finish a table on the
  iPhone, then open the game in Chrome on the Mac (`npm run web`, no
  `?emu`: this test needs the live account), Settings, Keep your account,
  Google, and switch to your account when it offers: the iPhone's save
  comes back (quietly if Chrome has played nothing, else "Keep this
  device's save or the account's?"). Try both answers, and Escape (nothing
  changes; asked again next launch). On TestFlight, the same between two
  phones signed in to one account. Forget everything replaces the account's
  copy too.
- **Begin again** (from `claude/begin-again`, PR #16): offered in Settings
  only once this device's campaign has won the finale. Then: Death's
  second invitation ("The Invitational, Again", your name already signed),
  the map with only the White House open and every open table still
  offered; at the White House your face beside your name is the
  Revenant's (the Stranger in ash grey); the Ledger's Your figure has him
  chosen (try a colour), Marks has "The Second Invitation"; heads up at an
  open table you are the Revenant; Online, Choose your figure offers him
  free; Settings no longer offers Begin again. Without a won finale, the
  quickest way is the unlocked build (`npm run ios:test`): every table is
  cleared there, so Begin again shows at once; it keeps its own save (the
  real campaign is untouched), opens everything again at its next launch,
  and never sends its save to the account.

The two merged on 9 December 2026 were in no test build:

- **Everyone talks with one face** (from `claude/talk-faces`): watch anyone
  speak a line, at Baker Street first (Holmes's plant at hand 4, in the
  deerstalker and once bareheaded), then the Station, Transylvania, Rome's
  Caesar, the Pyre, a guest, the finale: one face riding on the collar,
  nothing beside the chin or behind the hat, and nothing missing from
  collars, capes or hands; Death's skull solid, JFK's chin single, Caesar's
  nape smooth.
- **Baker Street reseated** (from `claude/baker-seats`): the coats
  alternate grey, blue, grey, blue (the Cat, Nemo, Holmes, Javert), each
  figure faces the table's centre, and the Cat's tells, his fade among
  them, play in his new chair. ENGINE_VERSION 19: a seat saved under 18 at
  any table is released with an explanation.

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

- `test/2026-12-07b` (deleted 9 December 2026, `b308584d`; all four of its
  branches are in main): main at `1813a024` + the four open
  branches, merged with no conflicts. An unlocked Debug build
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
On 9 December 2026 (the owner: "Can go", "Delete it"):
`origin/claude/confident-hamilton-vcy8hr` (`298142d5`, the Knight's helm
cut, in main since `claude/knight-seams`) and
`origin/claude/iphone-setup-testing-qy9j6v` (`d2340137`, `npm run web`
printing the Wi-Fi address, not wanted).

Still here:

- `origin/claude/cool-curie-2nbhme` (2 commits, 18 October): the Knight's
  holly clean-up (ported in `claude/knight-seams`) and a rail hairline fix
  in `web/puppet/stage.ts`, redone in `claude/rail-hairline` (16 December
  2026): delete this one once that is merged. ART-PIPELINE.md's prompt
  still names this branch.

## Merged (the last two weeks)

- `claude/keen-pasteur-f2a9io` (3 commits, `1b302a49` to `989449bd`,
  another session's, on GitHub): Transylvania reseated (ENGINE_VERSION 20),
  the board grows right once moved clear of your cards, Lincoln's second
  chin gone. Merged 16 December 2026 at the owner's word (`c9f39cf0`), no
  conflicts; `npm run check` passes. Pushed to GitHub's main the same day.
  Its tests are under "Still to test".

- `claude/settle-decisions` (1 commit, `6811265a`): the owner's answers of
  9 December 2026 written into OWNER-TODO.md, ONLINE-PLAN.md, the design
  doc, FIX-LATER.md and CLAUDE.md. Docs only. Merged 15 December 2026 at
  the owner's word (`e0c3c620`), no conflicts; `check:data` passes. Never
  pushed as a branch; pushed to GitHub's main 15 December 2026.

- `claude/build-1.1.3` (1 commit, `d942e1b1`): the iOS build number to 3
  (`CURRENT_PROJECT_VERSION`; still version 1.1; Android and package.json
  unchanged) for the TestFlight upload. Merged 15 December 2026 at the
  owner's word (`642b3069`). Pushed to GitHub's main 15 December 2026.
  Uploaded as 1.1 (3) from `test/2026-12-15` (main plus clearer-tells).

- `claude/begin-again` (2 commits, `e9115681`), PR
  [#16](https://github.com/dornanchris/legendspoker/pull/16): Begin again,
  the prestige: back to the White House as the Revenant once the finale
  is won, nothing won taken. Merged 15 December 2026 at the owner's word,
  untested on a device (`91441a01`; the expected conflict in `src/save.ts`,
  both fields kept, `cloud` and `prestige`; its test is under "Still to
  test"). `npm run check` and `check:again` pass on main. Pushed to
  GitHub's main 15 December 2026. The Revenant online is live on
  `legends-poker` since the same day.

- `claude/save-follows` (1 commit, `58b626a6`), PR
  [#15](https://github.com/dornanchris/legendspoker/pull/15): the campaign
  save follows the account (`server/src/saves.ts`, `campaignSave` and
  `putCampaignSave`; `web/online/cloudsave.ts`). Merged 15 December 2026
  at the owner's word, untested on a device (`28054ffc`, no conflicts; its
  test is under "Still to test"). `npm run check` passes on main. Pushed to
  GitHub's main 15 December 2026. Live on `legends-poker` since the same
  day.

- `claude/legends-online` (1 commit, `ec9b2301`), PR
  [#14](https://github.com/dornanchris/legendspoker/pull/14): every
  campaign legend in the online catalogue (CATALOG_VERSION 3), listed in
  Choose your figure once this device's save says you knocked them out,
  for chips once testing is off. Merged 15 December 2026 at the owner's
  word, untested on a device (`3307868d`; its test is under "Still to
  test"). `npm run check` passes on main. Pushed to GitHub's main
  15 December 2026. Live on `legends-poker` since the same day.

- `claude/xcode-capabilities` (4 commits, `80305ead` to `81a14baa`): the
  iPhone's sign-ins to keep an account. The Xcode steps are written into
  the project (`App.entitlements`: App Attest in production, Game Center,
  Sign in with Apple; Google's URL scheme in `Info.plist`), and `READY.ios`
  lists Game Center, Apple and Google. Signed and installed on the owner's
  iPhone. Automatic signing added the three capabilities to the App ID.
  Game Center is ticked on version 1.0 in App Store Connect. The owner
  tested it ("We have success", 9 December 2026): Game Center linked from
  the Online card, Apple and Google from Settings, and Google offered the
  switch to the account it was already on. Merged the same day
  (`fcc90755`) with no conflicts. `npm run check` passes on main. Pushed
  to GitHub's main 9 December 2026.

- `claude/todo-coding-settle` (2 commits, `8086d00f` and `86541ca9`):
  OWNER-TODO.md's second pass of 9 December 2026: "To settle" and
  "Coding left", checked against the code. Docs only. Merged the same
  day at the owner's word (`78d2ed75`). Pushed to GitHub's main.

- `claude/one-voice` (1 commit, `712d3c11`): one voice at a time, story
  lines and table talk taking turns. The owner tested it ("good to go",
  9 December 2026); merged the same day (`fd4e2722`) with no conflicts.
  `npm run check` passes on main. Pushed to GitHub's main 9 December 2026.

- `claude/todo-revisit` (1 commit, `9a88daa3`): OWNER-TODO.md brought up
  to date against git, this file and the repo (stakes, the Diver, the
  voices and the online figures ticked; merge and deploy dates corrected;
  the online figures' two art leftovers moved to FIX-LATER.md). Docs only.
  Merged 9 December 2026 at the owner's word (`c0c1edfd`). Pushed to
  GitHub's main 9 December 2026.

- `claude/talk-faces` (5 commits, `7d327d22` to `58a6a901`; sixteen
  puppets talk with one face, and Death's skull, JFK's chin and Caesar's
  nape fixed) and `claude/baker-seats` (2 commits, `dd946f83` and
  `058c60aa`; Baker Street reseated, ENGINE_VERSION 19): merged 9 December
  2026 (`5428881e`, `0896ec7b`), with no conflicts. Pushed to GitHub's
  main 9 December 2026. Their
  checks passed on the branches, and on main once merged: `npm run check`,
  check:look, 20 Baker Street tourneys, puppet_audit. Their tests are under
  "Still to test".

- `claude/no-encryption`, `claude/face-by-name` and `claude/knight-seams`:
  merged 7 December 2026 at the owner's word, after their iPhone test in
  `test/2026-12-07` ("all good"): `956d5b3c`, `a848dfab`, `d4ebfc8d`.
  `npm run check` passes on main and puppet_audit finds nothing missing.
  Pushed to GitHub's main 9 December 2026. The encryption flag shows on the next upload (App Store Connect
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

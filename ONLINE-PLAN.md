# ONLINE-PLAN — play-money multiplayer, the economy and the store

The owner's six specs (November 2026: Multiplayer Requirements, Analytics
Framework, Cheating & Fraud Prevention, Character Collections, Chip Economy &
Monetization, Launch & Post-Launch Roadmap) mapped onto this codebase. The
specs are the source of truth for WHAT; this file is the build order and the
decisions taken. Values the specs mark "proposed" stay unresolved until the
owner settles them here.

## Settled (the owner)

- **Scope changed:** online play is in. Firebase pay-as-you-go (Blaze) for
  the backend; Steam's $100 app fee; Apple and Google accounts already paid.
- Steam $4.99, mobile free, shared play-money tables, cross-play, no ads, no
  cash-out, no transfers outside a table.
- **The campaign is untouched.** Its saves, unlocks and seeded RNG stay as
  they are; nothing online reads a local save to grant chips or cosmetics
  free. **Beaten legends** (the owner, 9 December 2026): a legend knocked
  out at a campaign table can then be bought online for a few chips (100 to
  500), a purchase the server grants, so an edited save only buys early.
  Online a legend plays cosmetic moves only, never a tell (rule 3).
- Currency, chip packs and the twice-daily top-up exist **online only**
  (CLAUDE.md, NOT BUILDING). Still not built: chat, an emote button,
  leaderboards, XP.
- **Chip packs stay** (the owner, 3 December 2026): they are expected to be
  the bulk of the revenue, so Release 2 sells chips, not cosmetics for cash.
  **Washington State is geo-blocked** for chip purchases (Big Fish, Risks
  below), on every platform, Steam included. Rewarded ads for chips were
  considered and dropped: they may not change the legal reading (the case
  turned on chips extending play, not on their price), they bring ad SDKs,
  tracking prompts and consent screens, and the rule above stays: no ads.
  The block covers **chip purchases only** (decision 11): single-player and
  free online play stay open in Washington.
- **Stakes, buying back in, and the store's flow** (the owner, 3 December
  2026: "tables with different values of buy ins", blinds that never change,
  and a player who busts can take more from their bankroll or buy more).
  Built on `claude/online-stakes`:
  - Four stakes (`server/src/stakes.ts`), each 100 big blinds, the blinds
    FIXED for the table's life: 2,000 at 10/20, 10,000 at 50/100, 50,000 at
    250/500, 250,000 at 1,250/2,500. Quick play keeps one pool per stake
    (`stake` on the table; a Firestore index on open + stake + seated); a
    private table is opened at a stake and friends pay its buy-in. An older
    client that names no stake gets 2,000. The Online card picks the stake
    and remembers it (`settings.onlineStake`).
  - **Busting:** the seat is held 60 s between hands (`REBUY_MS`, `bustedAt`
    on the seat). The player can buy back in for the table's buy-in from
    their wallet (`rebuy`, a ledger `rebuy` entry, wallet to escrow), buy
    chips first, or leave. The others play on meanwhile; heads up, the
    table waits. When the time runs out the seat is given up, as a leave.
  - **The top-up now counts a busted seat as empty:** a player whose only
    chips are an empty seat is topped up (the ledger used to refuse while
    any escrow entry stood, even at 0). Chips at another table still block it.
  - **Chip packs, DISCONNECTED** (`buyChips`, `PACKS` in stakes.ts, the
    store on the Online card, in the figure picker and at the table). No
    Apple, Google or Steam purchase is wired. While `ONLINE_TESTING` is on,
    a pack is granted free (a ledger `pack` entry, minted), so the whole flow
    can be tried; with it off the server answers `store-closed` and the store
    shows closed. Release 2 swaps the switch for a verified receipt.
    Sizes and prices are proposals (decision 7).
- **Account linking before the beta** (the owner, 3 December 2026): sign-in
  stays anonymous and frictionless; a player can link Game Center, Play
  Games, Sign in with Apple, Google or Steam (already built) to the SAME
  account (Firebase linking keeps the uid; never merged). Asked only when
  there is something to lose (the first figure owned, the beta figure, a
  chip balance worth keeping, a few online sessions), dismissible, and
  always in Settings; never a wall before the first hand. Google means Sign
  in with Apple too (Apple's rule, LAUNCH.md). No Instagram (Meta closed
  its consumer login), no Facebook, no email and password. A credential
  already on another account offers to switch to it, as Steam does. Then,
  separately, the campaign save follows the account (a small document per
  account, written at a table's end; online it only opens the purchase of a
  beaten legend). *Linking is built (B's status, below); the save following
  the account is not yet, and is wanted at launch (the owner, 9 December
  2026).*
- **A beta tester figure** (the owner, 3 December 2026): every account that
  plays an online hand while testing is on (or before a cutoff date set on
  the server) is granted a `beta_tester` figure, kept after launch. Granted
  on the server only: test builds live on after launch (a TestFlight build
  for 90 days, an emailed exe forever), so nothing that matters may be
  unlocked in the build itself. The figure is **the Diver** (the owner's
  pick): a Victorian deep-sea diver in the 1840s brass helmet, no face behind
  the glass, "went down first"; a full figure of its own (a recoloured
  Stranger was too easy to mistake), so other players ask how to get one.
  Prompts: `art-tools/diver_parts/POSES.md` (from online_cast.py). Cosmetic,
  no tells (rule 3). **Built (3 December 2026, branch `claude/diver`):** the
  puppet `diver` (19 clips, `art-tools/diver_parts/README.md`) and the grant
  (`server/src/beta.ts`): the hand that settles grants it to everyone dealt
  in while `ONLINE_TESTING` is on, or before `BETA_UNTIL` (an optional date
  in the functions' .env, so a beta can also run with testing off). The
  owned record names the hand. In the catalogue as `beta_tester`
  (CATALOG_VERSION 2), `unlisted`: the picker shows it only to its owners
  (and to everyone while testing); "Keep your account" names it first. Testers on Steam: a Playtest or
  keys rather than an emailed exe (unsigned, it warns on Windows, and links
  travel).

## Two releases

- **Release 1:** the campaign on Steam, iOS and Android, plus free
  multiplayer: 2,000-chip tables, the twice-daily top-up, Fortune skins bought
  with chips won at the tables, Card Shark and Leprechaun from owning the
  Steam game. No paid chips.
- **Release 2:** chip packs (Apple, Google, Steam), refunds, refund debt,
  the fraud review queue, after a gaming-law review (Washington State first);
  chip purchases geo-blocked in Washington (decision 11).

This takes purchase verification, refunds and most fraud work off the
launch path; the roadmap spec allows it ("defer those features rather than
compromise ... financial integrity").

## Build order (each phase ends in a pass/fail test)

**A. The campaign on every platform (no backend).** Capacitor Android beside
iOS; an Electron desktop shell for Steam (`desktop/`). *Test:* the campaign
plays through on a Steam build, an iPhone and an Android phone; saves
survive a restart.

**B. Backend foundation.** Firebase project with the local emulators
(`server/`). One account per player, platform identities linked explicitly
(Game Center, Play Games, Steam ticket via a custom token); never merged by
matching email. Firestore rules refuse every client write to wallets,
entitlements and game state. The ledger: integer chips, append-only
`chip_transactions`, wallet / table escrow / refund debt kept apart, an
idempotency key on every entry, `npm run check:ledger` in the style of
`check:pots`. The top-up, applied lazily on wallet access. *Test:* concurrent
buy-in, cash-out and top-up cannot overspend; two devices claiming one reset
window get one top-up; circulation reconciles.

*Deployed (2 December 2026):* the real project is `legends-poker` (Blaze,
a $25 monthly budget; Identity Platform with authenticator-app two-step
sign-in for the admin page; Firestore in nam5 with delete protection and
14-day daily backups). The rules, indexes, all 22 functions and the hosting
(https://legends-poker.web.app, `noindex` until launch) are live, and the
game talks to it by default: `?emu` plays against the local emulators
instead (`web/online/config.ts`). Deploys: `cd server && firebase deploy
--project live`.

*Status (25 November 2026):* the ledger, its Firestore transaction layer,
the `wallet` function and the rules are built; `check:ledger` and
`check:emu` pass (the races above, the function end to end with an emulator
sign-in, every rule). Defaults taken, each one constant in
`server/src/ledger.ts` and easy to change: a new account opens with 2,000,
which counts as that window's top-up; a window counts as used only when
chips are granted (busting later in a window, or standing up from a table,
still gets that window's top-up); a window opens exactly on its hour.
Left in B: the real Firebase project (the owner: Blaze plan, a budget
alert); platform sign-in and linking (Game Center, Play Games, a Steam
ticket exchanged for a custom token), which needs that project and each
store's setup. (The client shows its chips and next top-up since Phase C.)
*Steam linking is built (29 November 2026):* the Steam claim that guards
the Steam figures (`steam_claims/<steamId>`) is the account's link; on a
second computer the same Steam account finds its game account and may
switch to it (`claimSteamItems` with `switch`: a custom token for the
linked account; the lobby offers it; nothing is merged, the account left
behind stays). Tested in the emulators (the token signs in as the linked
account). In production the functions' service account needs the "Service
Account Token Creator" role to mint tokens.
*Account linking is built (3 December 2026; not deployed):* the owner's
decision above, on every platform.
- **How it links.** In a browser, Google and Sign in with Apple are linked
  onto the anonymous user (`linkWithPopup`), so the uid, and with it the
  wallet, figures and stats, never changes. In the apps, through
  `@capacitor-firebase/authentication` (installed as
  `capacitor-firebase-authentication`): Game Center, Sign in with Apple and
  Google on iOS, Play Games, Google and Apple on Android. The native SDK is
  signed in as the same account by `linkToken` (a custom token for the
  caller's uid), links the provider there, and signs out; the game's own
  sign-in stays the JS one. The Steam build keeps the Steam link (the claim
  above). `web/online/keep.ts`.
- **Already on another account** (`credential-already-in-use`): the game
  says what is left behind (the chips and figures of an account nothing
  links to cannot be reached again) and offers the switch. In a browser it
  signs in with the refused credential; in the apps the native sign-in's ID
  token goes to `switchToken`, which checks it (`verifyIdToken`, revocation
  included; only a Google, Apple, Game Center or Play Games sign-in counts,
  never the caller's own account or a deleted one) and returns that
  account's custom token. Never merged: the account left behind stays as it
  is. On a new device with no account, the same buttons sign straight in.
- **What is linked and when to ask are the server's** (`server/src/links.ts`):
  the `wallet` call returns `linked` (from the ID token's verified
  identities, plus the Steam claim) and `ask`, the strongest reason there
  is something to lose: the beta figure, then any figure owned, then chips
  over the top-up's 2,000 (wallet and tables, `KEEP_CHIPS`). None for a new
  account, none once anything is linked. The owner's rule (5 December 2026): ask
  only when there is something the player would lose, chips over the
  top-up or a figure; hands played are no longer a reason (it was 5,000
  chips or 40 hands).
- **The ask** is a small box on the Online card and in the figure picker
  after a purchase; "Not now" puts it away until a stronger reason comes
  (`keepDismissed` in Settings). It blocks nothing. **Settings, "Keep your
  account"**, shows what is linked and the sign-ins this copy offers. An app
  offers a sign-in only once its setup is done and tried (`READY` in
  web/online/keep.ts; the owner, 5 December 2026); an app that can link
  nothing yet, or has no Firebase config, shows neither the ask nor the
  Settings entry.
- **Tested** in the emulators: link keeps the uid, a second Google or Apple
  is refused (one of each), the refusal and switch, the account left behind
  untouched, every ask reason, the Steam claim counting as linked,
  `linkToken` and `switchToken` with each refusal (`npm run check:emu`,
  `npm run check:links`), and in the browser pane under `?emu` (the ask, a
  link, the switch dialog, Settings on a device with no account). The pane
  opens no popups, so `?emu&idp=NAME` hands the Auth emulator a fake Google
  or Apple ID token instead; it does nothing outside the emulators.
  **Game Center, Play Games and every native flow are device-only** and
  untested: each needs its provider set up (OWNER-TODO.md) and a real
  phone. The Sign in with Apple button may need Apple's own style for
  review.

**Top-up reminders (the owner, 5 December 2026: "notifications when users'
chips get topped off", so players come back).** A LOCAL notification set on
the phone (`@capacitor/local-notifications`; `web/online/remind.ts`): no
server, no push keys, no device tokens stored. While the player's chips,
wallet and table together, are under the top-up's 2,000 (and no refund
debt), one reminder is set for the next window, midnight or noon UTC:
"Your chips are back up to 2,000. A seat is waiting." A tap opens Online.
It is kept current from every wallet read and the table screen's own stack,
taken down at 2,000 or more, and never repeated: the top-up does not stack.
Asked once, on the Online card, the first time the player is short ("Remind
me" brings up the phone's permission prompt; "No thanks" is final), and
switched in Settings. The iPhone and Android apps only (the Steam build and
the browser are not running when it would fire). Android shows a spade in
the status bar (`ic_stat_spade`) and is never asked for exact alarms: a few
minutes late is fine. `npx tsx web/online/remind-check.ts` checks when it is
set; what the phone does with it needs a phone.

**C. The server-run heads-up table.** The hand logic split from the AI so the
server can import it. Clients send intents (hand ID, action, amount, expected
version, request ID); the server checks seat, turn, deadline, legal size and
stack. The deck and per-player cards as below. Server-side deadlines:
auto-check when legal, else fold. One settlement per hand under a unique ID.
Active-play seconds and contested showdown wins counted from here on (the
Victory and Time rewards credit them later). *Test:* two real devices play
heads up; a modified client cannot see cards, change balances or act out of
turn; a disconnect during an all-in or a server restart neither makes nor
destroys chips; 10,000 simulated server hands conserve chips AND pay the
right player.

*Status (25 November 2026): the server half is built.* `server/src/hand.ts`
(the hand as a record rebuilt per request) and `server/src/tables.ts`
(heads-up quick play, settlement through the ledger, timeouts, leaving,
the sweep). `check:online` plays 10,000 hands (about 8,300 showdowns, 6,700
with side pots, 9,000 cheats refused, 3,400 timeouts): no card leaked, chips
conserved, paid as the textbook settlement says. `check:emu` runs 78 checks
in the emulators: matchmaking and reconnecting, every cheat refused, a
duplicated move played once, settlement once, a disconnect during an all-in
with racing ticks, two timeouts taking a player off, leaving mid-hand, the
rules, and the functions end to end. Defaults taken (constants in
`hand.ts` / `tables.ts`): blinds 10/20 (100 big blinds deep); 30 s a turn
plus 2 s grace for the player's own late click; a 5 s pause between hands;
two timed-out hands in a row take a player off; every live hand is shown at
a showdown (no mucking); a heads-up table that loses a player after play
starts closes and cashes the other out, whose client looks for a new table.
*The client is built too (25 November 2026; since 2 December 2026 Online
is a place on the map instead, see G's status):* "Play online" on the title
menu opens `#/online` (`web/screens/online.ts`, `web/online/`). A lobby
(chips, the next top-up in local time, Find a table / Return to your
table) and the heads-up table: the campaign's plain table, banners, cards
and colour-coded buttons, its raise slider (snaps to fives, ½ pot / pot /
all in, "Raise to N"), a turn clock, the result named from the turned-over
cards, the pause before the next hand, Leave (tap twice in a hand), and the
end of a table. Sign-in is anonymous (one Firebase account per device,
kept). Played through by two players in the browser pane against the
emulators: seating, a raise and a call to the flop, a reload mid-hand
returning to the same hand and cards, both turns timing out, leaving
mid-hand, the table closing with the hand's result shown, chips right in
the ledger, and the short-stack refusal worded for the player.

To play it locally: `npm run web`, and in `server/` `npm run emulators`;
open `http://localhost:5173/#/online` in two windows, the second with
`?player=2` before the `#` (each window its own account). On phones on the
same Wi-Fi: `npm run emulators:lan` instead, and open
`http://<this Mac's address>:5173/#/online` in the phone's browser. The
emulators are found on the host that served the page; `?emu=HOST` overrides.

**Left in C:** the two-real-devices test in the apps (iOS, Android,
Steam), which wants the real Firebase project (`web/online/config.ts`,
REAL_PROJECT); the apps reaching the emulators over plain http would need
App Transport Security and Android cleartext exceptions for a test build
only. Not started: the bundle grew from 4 to 5.7 MB with Firebase (the web
build is not minified); a figure for each player (Phase D, the Stranger as
the default online avatar, rule 3).

**D. Full multiplayer.** 2–5 seats, joins between hands, reconnect to the
same seat, quick play (one shared pool at the 2,000 stake; the 50K table off),
private tables by code, cosmetic-only avatar loops (rule 3). *Test:* a mixed
Steam/iOS/Android table of five plays a session.

*Status (25 November 2026): quick play for two to five is built.* Server:
tables of five chairs, a hand dealt as soon as two are seated, newcomers
seated (and bought in) mid-hand and dealt in from the next hand, one shared
pool that seats each player at the FULLEST table with a free chair (a new
table only when none has room; racing seatings serialize on the lobby
document), a table plays on as players come and go and closes only when
one is left, who is cashed out. `check:emu` (85 checks) runs a race to
open the first table, a mid-hand join, two joins at once filling the
table, a five-handed hand, a disconnect during an all-in at five, a player
timed out twice and taken off while four play on, the pool choosing four
over one, and leaving one by one until the table breaks up. Client: two
to five seats round the table from the player, a guest name for each
(`web/online/names.ts`, two plain words from the player's id, until display
names exist), "Next hand" for a player waiting to be dealt in, every winner
of a multi-way pot named with their hand ("a flush, Ace high"), and a table
that breaks up sends its last player straight to another table. Played
through by three players in the browser pane: waiting alone, a second
player dealing hand 1, a third joining mid-hand, hand 2 dealt to all three
with the button moved, a three-way showdown, leaving mid-hand, and the
table breaking up with its last player re-seated at a new table.
*Private tables are built (25 November 2026), on real wallet chips (the
owner, decision 2).* "Start a private table" seats the player (the same
2,000 buy-in) and gives a six-character code (no 0/O or 1/I/L) to share;
"Have a code?" seats a friend, in any case. Same five chairs and rules as
quick play; never in the quick-play pool; a private table waits with one
player and closes only when empty, which retires its code (`codes/{code}`,
server only). Tables carry `kind: 'private'`, so fraud review (Phase F) can
look at private tables first. `check:emu` (101 checks) covers the code,
the pool, wrong and impossible codes, a friend leaving, the last leaving
and the code retired; played through in the browser pane too.
*Player figures are built (25 November 2026).* The online table is staged
in a room (the White House, the tour's first, so it spoils nothing:
`ONLINE_ROOM` in `web/screens/online.ts`) with Death dealing. Every other
player is the Stranger in the colour they chose in Settings ("Your
colour"), which each seating sends and the server keeps on the seat
(`colour`, one of the five offered, anything else teal), so every screen
draws a player alike. The others sit in turn order in the room's chairs
spread for how many there are (`CHAIRS`: one opponent takes the chair
right of Death, as the campaign's heads-up table seats one); the room is
laid out afresh when the count changes. Rule 3 holds by construction: the
figures are driven only by the public table and chance, never a card. Each
acts out its own move as everyone saw it (fold, check, call, bet or raise
as `bet`, all in), peeks at the deal, turns its cards over at a showdown,
and wins or loses by the pot's size; random fidgets as in the campaign.
Death deals, lays the flop and turn, and pushes the pot to a winner. The
plates sit in front of the figures by a trimmed port of the campaign's
staged layout; the plain table remains if the art fails to load. The
player is not drawn at a table of three or more (as at the campaign's
tables of several); **heads up the player is SEEN**, as in the campaign:
their own Stranger, in the colour their seat keeps, in the room's second
chair, across Death from the other (`YOU_CHAIR`), acting out their own
moves, peeks, showdowns and fidgets the same way (never a tell). Their
cards and stack stay bottom left. Checked in
the browser pane at 1280x720: two Strangers flanking Death, plates clear
of Death's and of the board, the board clear of your cards and the
controls, and a figure and Death playing their clips after a check.
Heads up checked at 1280x720: you in the left chair, the other in the
right, each acting out a check, Death laying the flop and pushing the pot.
**Left in D:** the mixed Steam/iOS/Android test of five (the real
project).

**E. Store and entitlements.** Versioned catalog, stable IDs. A Fortune
purchase is one transaction: debit, entitlement, burn record; all five owned
fires one alert. Steam ownership grants Card Shark and Leprechaun, selectable
on Steam only, seen by everyone (Apple's rules on content bought elsewhere:
verify). New puppets through ART-PIPELINE.md; online avatars need cosmetic
clips only, no tells. (Release 2: chip packs; RevenueCat for Apple and Google
receipts and refunds, Steam's microtransaction API by hand.)

*Status (27 November 2026): the store's server and lobby are built; the
art is the owner's (the prompts below).* `server/src/catalog.ts` is the
versioned catalogue (`CATALOG_VERSION` 1, stable ids, shared with the
client): the Stranger (everyone's), the five Fortune skins at the spec's
prices, and the Card Shark, the Leprechaun and the Phantom (Steam, worn
only on the Steam build). **A Fortune purchase is one ledger step**
(`purchase` in ledger.ts): price from the catalogue, chips wallet -> burn,
the entitlement written with that entry's id as its proof. Keyed by the
ITEM (`purchase:<uid>:<item>`), so a retried or doubled buy is a replay and
can never charge twice; chips at a table are never spent; not while refund
debt is owed. The fifth Fortune skin writes `alerts/fortune-complete:<uid>`
in the same transaction (its id dedups it; Phase F reads and emails it).
`reconcile` now also holds every chip-bought figure to its purchase at its
price, and every purchase to its figure. **Choosing a figure** is a ledger
request with no chips (`figure`): owned, and wearable from the platform the
client names; each seating copies it onto the seat (`figure`), so everyone
draws a player alike. The client says its platform (Electron = Steam,
Capacitor's iOS or Android, else web); it is believed only for which
figure is worn, nothing else. **Steam grants** (`server/src/store.ts`): a
Steamworks session ticket checked with Steam's Web API by the server
(publisher key), never a client claim; a family-shared copy grants nothing;
one Steam account dresses one game account (`steam_claims/<steamId>`);
each grant writes an audit record (`grants/<uid>:<item>`). The Phantom
needs `PHANTOM_WINDOW` (open decision 5), null for now. The callable
`claimSteamItems` refuses until `STEAM_APP_ID` and `STEAM_WEB_API_KEY`
exist (the key bound as a secret); the Web API calls are written but
UNVERIFIED until the Steam app exists. The Steam build still needs
Steamworks in Electron to get a ticket (steamworks.js or similar) and a
button that sends it. Functions: `buy`, `chooseFigure`, `claimSteamItems`;
`wallet` returns `owned` and `figure`. Rules: alerts, grants and Steam
claims are server-only. **The lobby** lists every figure under "Your
figure": wear what you own, buy a Fortune skin (asked twice), the Steam
ones marked as the Steam edition's. A figure with no puppet yet is drawn
as the Stranger, and the lobby says so. **The art:** every prompt in
`ONLINE-CHARACTER-PROMPTS.md` (generated by
`art-tools/prompts/online_cast.py`), each character drawn over the
Stranger's own 18 poses so its rig (`avatar_parts/pose_rig.json`) fits.
Tests: check:ledger (purchases, figures, the alert, all in the random run);
check:emu (ten racing buys charged once; all five, one alert; the Steam
claim's refusals and grants; a Steam figure worn on Steam and the Stranger
off it; the new functions; the rules). **Money Bags, Dr. Diamonds and the Card Shark
are built** (27-29 November 2026): `money_bags`, `dr_diamonds` and `card_shark`
in `PUPPETS`, 19 clips each, sheet C's loops as fidgets, no tells (each kit's
README); the table draws them through `puppetOf`. **Mr. Money, the Gold
Gentleman, the Miser (redrawn as a full dragon), the Leprechaun and the Phantom
are built** (`mr_money`, `gold_gentleman`, `the_miser`, `leprechaun`,
`phantom`, 19 clips each): all eight puppets. **Left in E:** Steamworks in the Electron build;
Apple's rules on showing content bought elsewhere (verify before iOS
release); Release 2's chip packs.

**F. Analytics and admin.** Events through our own backend on every platform
(Firebase Analytics does not cover a desktop Electron app). Daily summaries by
a scheduled function, incrementally. A small admin page on Firebase Hosting:
admin claim + MFA, every action logged. Email alerts for ledger mismatch,
cost spikes and milestones.

*Status (28 November 2026): built and tested on the emulators; the
owner's setup is listed below.* Everything counts incrementally; no job
scans raw events.
- **Events** (`server/src/telemetry.ts`, `track`): the game sends a small
  fixed set (session start, campaign table start/end and completion, play
  time, online seating) from every platform through our own function.
  Each is checked against a schema (no free text, nothing personal) and
  only COUNTED: `daily_metrics/<day>` (active players once a day by
  `active_days/<day>__<uid>`, by platform; new players; retention d1/d7/d30
  on each first day; the campaign funnel per table; play seconds, an hour
  at most per event) and `player_stats/<uid>`. Client events never decide
  chips or rewards; online play time is also counted by the server from
  real hands (`activeSeconds`, `totalSeconds`). In the game:
  `web/online/telemetry.ts` queues them in localStorage and sends batches;
  off against the emulators (`?emu`) unless `?telemetry` is added too
  and whenever the player turns off **Share play statistics** in Settings
  (on by default: decision 9, settled).
- **Hands**: each settled hand writes `match_summaries/<hand>` (players,
  net, showdown, timeouts) in its own transaction: one document per hand,
  so tables never wait on a shared counter.
- **The daily job** (`server/src/daily.ts`, 00:30 UTC): the day's ledger
  entries by kind (issued: opening, top-up, grant; removed: purchase,
  correction), hands, players, showdowns, timeouts; the bankroll bands,
  median and top shares; and the SUPPLY CHECK: circulation held to minted
  minus burned in one consistent snapshot, carried forward in
  `metrics/supply`; a mismatch is an urgent alert. A day runs once
  (`jobs/daily-<day>`). The one full read is the accounts collection:
  cheap at launch, revisit at hundreds of thousands of accounts.
- **Fraud flags** (decision 2's cost): every two-party transfer (one loser,
  one winner) adds to `pair_flows/<a>__<b>`; ten or more hands, 20,000+
  chips and 90%+ one way raises `fraud_flags/transfer:<pair>` (open, with
  the evidence and how many hands were private) and a review alert.
  The owner's thresholds (5 December 2026, kept as proposed; `FLAG_RULE`
  in metrics.ts); evidence, never a verdict.
- **Alerts** (`server/src/alerts.ts`): one document each, its id the thing
  it is about, so each fires once: ledger mismatch and a table that fails
  (urgent, mailed), all five Fortune skins and 10M chips (mailed),
  suspicious transfers (review queue), 100 hours (dashboard). A mailed
  alert writes a `mail` document for the "Trigger Email from Firestore"
  extension. Sundays a full `reconcile()` of the ledger; Mondays a weekly
  summary mail.
- **The admin page** (`server/admin/`, Firebase Hosting): dashboard (the
  last 14 days, supply, reconcile, open counts), the review queue (close
  with a note), a player lookup (account, stats, ledger, grants, flags) and
  chip adjustments as ledger entries (grant or correction, a reason
  required, the entry's ref the log entry). The functions require the
  `admin` custom claim; every call, lookups included, goes to
  `admin_log`. A second factor (an authenticator app, TOTP) was required
  too until 5 December 2026, when the owner chose to rely on the Google
  account's own security (`REQUIRE_SECOND_FACTOR` in `server/src/admin.ts`,
  off; Identity Platform's TOTP stays enabled for when it is turned back on).
- Tests: `npm run check:metrics` (pure rules), and `check:emu` now runs
  `test/ops-emulator-check.ts` (events, the daily job, flags, milestones,
  mail, the admin calls and their log, the weekly reconcile finding a
  tampered wallet, the rules). The admin page's signed-in screens were not
  driven in a browser (the pane cannot finish the sign-in popup); the
  calls behind them are tested end to end.

**The owner's setup for Phase F** (with the real project):
1. Authentication: upgrade to Identity Platform (free to 50,000 monthly
   users) and turn on multi-factor authentication with TOTP; turn on the
   Google provider for the admin page.
2. Sign in to the admin page once, then
   `npx tsx scripts/make-admin.ts <your email>` (server/), sign out and in,
   and set up the authenticator app the page offers.
3. Install the "Trigger Email from Firestore" extension (collection
   `mail`, an SMTP sender), and put `ADMIN_EMAIL=<you>` in `server/.env`.
4. Cloud Billing: a budget with email alerts (the cost-spike alert is
   Google's, not ours). Cloud Monitoring: an alert on function errors.

**G. Launch operations.** Steam page, privacy policy, account deletion,
support path, a staged playtest.

*Status (29 November 2026): what code can do is built; the rest is
`LAUNCH.md`.* **Account deletion** in the game (Settings, Online
account, asked twice): `deleteAccount` (`server/src/account.ts`) is
refused while seated; the ledger's `close` burns the chips and drops the
figures, leaving a tombstone (`closedAt`, nothing held) that refuses every
later request and still reconciles; the player's counters, active days,
Steam link and grant records are deleted, then the sign-in itself. The
ledger, hand summaries, flags and alerts stay as pseudonymous records (the
privacy policy says so). The account ID shows in Settings and the lobby,
for support. **The public site** (`server/site/`, Firebase Hosting):
home, privacy policy, terms of play, support, and deletion without the
game (Google Play's required URL); the admin page moved to `/admin/`. All
drafts with highlighted placeholders. The About screen links to them once
the real project exists (`SITE_URL`). **`LAUNCH.md`**: the Steam page copy,
content survey and AI disclosure, store art sizes; Apple's age rating,
privacy label and export answers; Google Play's closed-test rule (12
testers, 14 days, for new personal accounts), rating and data safety form;
the staged playtest (the room, internal, closed, launch) with its pass
tests. Tests: check:ledger (closing), check:emu (deleting end to end:
refused while seated and without the confirmation word, chips burned,
counters and sign-in gone, the tombstone refusing). Checked in the
browser: the Settings section shows the ID, deletes, and is gone after;
every page and `/admin/` served by the hosting emulator.
**Left in G (the owner's):** filling and reviewing the pages, the store
listings and art, the age ratings and forms, the playtest itself.
*App Check is built (2 December 2026), monitoring only, not deployed.* The
web key in the game is public by design (GitHub's scanner flagged it), so
the protection against scripts (mass anonymous sign-ups farming the
opening grant) is App Check: every call carries a short-lived token the
platform vouches for. iOS: App Attest; Android: Play Integrity, both through
the native plugin `@capacitor-firebase/app-check` (installed as
`capacitor-firebase-app-check`: the scoped folder name clashes with
Google's `app-check` Swift package), and only in an app whose Firebase
config file was there at build time (`web/build.mjs`; iOS stops an app
that asks without it). Browser: reCAPTCHA Enterprise, once a site key
exists (only the admin page runs in one today). **Steam:** a desktop has no
attestation, so `appCheckSteam` mints a one-hour token after Steam confirms
the ticket shows the game is owned (a family-shared copy counts as genuine).
Without the Steam app the desktop build can't get one. Server: ONE switch,
`ENFORCE_APP_CHECK` in `server/src/appcheck.ts`, false (monitoring):
tokens are checked and counted (the day's players with a valid token, by
platform, on the admin dashboard; every call's verdict in the functions'
logs), never required. The admin functions and `appCheckSteam` never
enforce, nor do the emulators (`?emu` skips App Check). Firestore and
Authentication enforcement are console switches, documented and not
flipped. Tests: `check:appcheck` (every callable takes the switch, the
Steam token's rules, the client's gates), `check:emu` (a token counted, the
Steam function open and refusing until Steam is set up). The iOS app builds
with the plugin and launches without its config file (simulator). The
Android build is untested here (no Android SDK on the Mac). The owner's
console steps and when to switch to enforcing: OWNER-TODO.md, "App Check".

*Status (2 December 2026), after the first test across an iPhone, a Galaxy
and a Mac (the owner: "a bit slow", "the chips animations were gone"):*
**Online is a place on the map** (`SPOTS.online`, a green spade in the Gulf
of Guinea; `#/tour/online` opens its card, `web/screens/online-card.ts`),
no longer on the title menu; the map's markers are larger. **A figure
picker before every seat** (`web/screens/online-pick.ts`): the figure drawn
breathing at a rail, every catalogue figure as a tile, Random (rolls through
them; the Stranger gets a random colour), buy a Fortune one (asked twice),
Sit down. It replaces the old lobby's figure list; the Ledger's figure
stays the campaign's (who you are when seen heads up).
**The legends were campaign-only online** (rule 3: an online figure must
not be read; the catalogue is the Stranger and the store figures). **The
owner, 9 December 2026:** a legend knocked out in the campaign becomes
buyable online for a few chips, worn with cosmetic moves only (not built).
**Names:** the invitation asks for a first name only (letters, up to 14),
and the server seats each player under the first word of the name they
send (`seatName` in tables.ts); the guest names stay for anyone without one.
**Speed:** the client warms the functions it is about to need, shows its
own move at once (chips, fold, check), estimates the server's clock from
each reply's `at` so a turn clock that runs out is ticked on time, and one
screen ticks first with the others backing it up; the server reads the
table, hand and accounts in parallel, answers an early tick without a
transaction, and pauses 3 s after a hand nobody showed down (5 s after a
showdown). `minInstances: 1` on act and tick would end cold starts for
about $8 a month each: not done (the $25 budget). **Motion:** the table plays
each change the server writes with the campaign's flights: the deal from
Death's deck, bets to the felt, the rake, the board, folds mucked, the
all-in run-out a street at a time, hands turned over and named, the pot to
the winner; the server now returns what each player put in, so the
showdown's last bets go in before the rake. Behind by more than one change,
it plays faster and lands on the newest. **Share code** on a private table
(the bar and the waiting line): the phone's share sheet (`@capacitor/share`
in the apps, `navigator.share` in browsers), else copied to paste.
**Testing mode** (`server/src/testing.ts`, `ONLINE_TESTING=1`): every figure
wearable and `addTestChips` (a ledger grant of 2,000, so the book still
reconciles), offered on the map's card and in the picker when a player is
short of a seat; on in `.env.legends-poker` and for `npm run emulators`
(`server/scripts/emulators.mjs`), off for every check, `check:emu`
included. Take it out before launch (OWNER-TODO.md). Played through by two
players in the browser pane against the emulators: the card, Add 2,000
chips, Random, a private table by its code, quick play, a bet, a call, the
rake, the turn, a showdown named on the felt, a fold, two timeouts taking a
player off, and leaving. Known: on the smallest phone (667x375) heads up,
the pot can sit on the other player's bet, as the campaign's own small-phone
gap.

**Who is still there (the owner, 2 December 2026: "I returned to a table
with someone in it... but none of my phones had it open"):** tables only
moved on when someone asked, and two absent players heads up never left
(each timed out on alternate hands, which reset the other's count), nor did
a player alone at a private table (nothing was ever due). Now every screen
at a table checks in every 20 s (`tick` with `here`, `hereAt` in tables.ts,
written to `presence/{uid}`, which no client can read or write), and acting
counts too. A player not heard from for 90 s (`ABSENT_MS`) is taken off:
their turns are played for them at once and their chips go back to the
wallet when the hand ends. The table's `dueAt` includes that deadline, so
the 5-minute sweep clears a table nobody has open, even one waiting alone.
Only a real move resets the timeout count. Quick play passes over a table
whose `dueAt` is more than 15 s gone (nobody is looking after it). There is
no "Return to your table" any more: leaving the table screen leaves the
table, and the map's card and the picker give up a seat left from before
(and wait for its hand to end) instead of offering to go back; only a
reload of the table screen keeps the seat. Nobody is charged for going
away (the owner: no fee, decision 10). Found while testing it: an automatic cash-out's
ledger entry was named by hand number and chair alone, so a player cashed
out at hand 1, chair 2 of one table and then of another collided with
their own entry, and the second table refused every request after that,
for good. It is now named by the table and its version too (check:emu has
the case), which also frees a table already stuck that way.

**After launch:** Victory Collection, Father Time, Hall of Fame (manual),
extra chip sinks.

## Online card security (non-negotiable)

- **The online deck never comes from `src/rng.ts`.** mulberry32 has a 32-bit
  seed and ships in the app: a player can search every seed against their two
  cards and the flop in seconds to minutes and know the whole deck. The
  server shuffles once per hand with `crypto.randomInt` and stores the order
  in `hands_private/{handId}` (rules: no client read or write). Rebuilding the
  hand passes that stored order to poker-ts through the same shuffle hook
  `seededShuffle` uses. A check refuses any import of `rng.ts` under
  `server/`.
- Each player's cards go to `tables/{id}/private/{uid}`, readable by that
  player only. Board cards reach the public table document only as they are
  turned; showdown cards only when the rules show them.
- **poker-ts never clears a folded player's cards** (CLAUDE.md gotchas):
  the server tracks folds itself and a test proves a folded hand is never
  written anywhere public.
- The Firebase admin key lives only in Cloud Functions: never in the app,
  never in git. MFA on the Firebase console.

## Open decisions (the owner's)

1. ~~Reset times~~ SETTLED (the owner, 5 December 2026): midnight and noon UTC,
   as built (`RESET_HOURS_UTC`). On the boundary, as built: a window opens
   exactly on the hour.
2. ~~Private tables' chips~~ SETTLED (the owner): real wallet chips, the
   same buy-in as quick play. The cost: two accounts at a private table can
   pass chips on purpose (chip dumping), which free-play chips would have
   ruled out. Covered by the fraud spec's signals (one-way transfers between
   the same accounts, repeated co-seating), reviewed in Phase F with
   private tables first.
3. Bots in public seats: none at launch (two-human minimum) unless the
   population needs them; if ever, labelled legends with no tells and a
   house bankroll.
4. ~~Fortune and Steam characters in the campaign?~~ SETTLED (the owner,
   5 December 2026): no. They are online exclusives, never in the campaign.
5. Phantom launch bonus: how a 14-day window is checked on Steam. The
   window's dates wait (the owner, 5 December 2026): they depend on when launch is
   and how much hype builds up.
6. Victory characters need new concepts: "Rocky", "The Babe" and a 1980
   goalie break rule 5 (franchise, licensed name, a living player).
7. Chip pack prices and sizes (Release 2). Not a priority yet (the owner,
   5 December 2026): set from research into market prices nearer the time. PROPOSED
   for now (`server/src/stakes.ts`,
   shown in the store marked "free while testing"): 10,000 for $0.99,
   60,000 for $4.99, 130,000 for $9.99, 750,000 for $49.99. The stakes
   above (2,000 to 250,000 buy-ins) are built and easy to change, ids stay.
9. ~~Play statistics on by default?~~ SETTLED (the owner, 5 December 2026): on by
   default, with "Share play statistics" in Settings to turn them off, as
   built. The privacy policy says so; the qualified read of it should still
   check the EU's ePrivacy rules (some readings want opt-in there).
8. ~~The short-stack gap~~ SETTLED (the owner, 5 December 2026): "anyone
   under 2000 can sit down". The minimum buy-in and the top-up are both
   2,000, so a player who cashed out with 1 to 1,999 chips could not sit
   down again until the next window, up to 12 hours. Now, at the smallest
   stake, a wallet short of the buy-in sits down (or buys back in) with
   everything it has; no chips are made (`seatWith` in stakes.ts; live
   since 5 December 2026).
10. ~~Charge a player who goes away?~~ SETTLED (the owner, 2 December
    2026): no fee. A player taken off for being away (or timing out twice)
    loses only the blinds and the hands folded for them, and gets the rest
    back. A fee would mostly punish dropped connections and phone calls,
    and would push people to keep a dead app open rather than leave.

11. ~~How far the Washington block reaches~~ SETTLED (the owner, 3 December
    2026): **chip purchases only.** Washington players keep the campaign and
    free online play with the top-up; the store tells them plainly that chip
    packs are not sold there. The lawyer confirms before Release 2 (the
    alternative was blocking online play too, since their tables hold chips
    others bought). Still build it as a per-region policy
    the server holds (`purchase` or `online`), so the lawyer's answer is a
    setting. The stores only report a country, so the state comes from the
    player's IP address, looked up on the server (a bundled database such
    as MaxMind GeoLite2, no third-party call); a VPN gets round it, and a
    reasonable effort is what is asked. The server tells the client whether
    the store opens (the money is taken before the server sees a purchase,
    so refusing it afterwards means a refund), and refuses to credit a
    purchase from a blocked region as the backstop.

## Risks

- **Population.** Live tables need two humans at once. Heads up and private
  invites first; labelled bots only if queues stay empty.
- **Paid chips and the law.** Purchasable chips have been held a "thing of
  value" in Washington State (the Big Fish Casino case). Lawyer before
  Release 2; Washington geo-blocked (decision 11); adult age ratings on the
  stores.
- **Economy shape.** Chips enter only by top-ups and purchases (no rake).
  9.25M of Fortune skins from free play means other players busting about
  4,600 times; with few players the top tiers will in practice be bought.
- **Workload.** Eight new puppets before launch (five Fortune, three Steam)
  and three platforms of store code.

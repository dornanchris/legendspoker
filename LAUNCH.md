# LAUNCH — the store pages, the forms, and the playtest

Phase G of `ONLINE-PLAN.md`. What is built is in the code; what is here is
copy to paste and forms to fill, all DRAFT for the owner to edit. Every
`[bracketed]` item is the owner's to fill.

## Built for launch

- **Deleting an account in the game** (Apple and Google both require it):
  Settings, Online account, *Delete my online account* (asked twice). The
  server (`server/src/account.ts`, `deleteAccount`) refuses while seated,
  burns the chips, drops the figures, deletes the player's counters, days
  and Steam link and the sign-in itself, and leaves a tombstone so the
  ledger still adds up. The account ID shows there and in the online lobby,
  for support.
- **The public pages** (`server/site/`, Firebase Hosting, deployed with
  `firebase deploy --only hosting` from `server/`): home, privacy policy,
  terms of play, support, and deleting an account without the game (Google
  Play asks for that URL). The admin page moved to `/admin/`. The About
  screen links to them once `SITE_URL` exists (the real project).

## Before any store sees it

1. Fill every highlighted placeholder in `server/site/*.html`: developer
   name, contact email, dates, store links, age ratings. Have the privacy
   policy and terms read by someone qualified for where you publish
   (play statistics are on by default, the owner's call on 5 December 2026: ask
   whether the EU needs them opt-in).
2. The real Firebase project (`ONLINE-PLAN.md`, Phase F's setup), then
   deploy: `cd server && npx firebase deploy` (functions, rules, indexes,
   hosting).
3. The URLs every store asks for: privacy `https://<project>.web.app/privacy.html`,
   support `/support.html`, account deletion `/delete-account.html`.

## Steam

**Store page (draft).**

- *Name:* Legends Poker: Death's Invitational
- *Short description* (300 characters at most):
  > Texas Hold'em against legends of history, myth and literature, dealt by Death himself. Read their tells, earn their respect, and win your way around eight tables to the last hand of all. Then take a seat at play-money tables online.
- *About this game:*
  > Death has sent you an invitation. Eight tables, eight rooms, and around each one sit legends who never shared a century: Lincoln and Washington at the White House, Socrates and the Cyclops in Athens, Blackbeard in the Pirate Cove, Holmes in his own sitting room, Dracula by the fire. Every one of them plays like themselves, and every one of them gives something away, if you are watching.
  >
  > - **Read the table.** Each character has tells, honest ones and decoys. Learn who scratches a beard when they are strong and who only fidgets.
  > - **Earn respect.** Win pots and knock players out, and the table changes what it calls you.
  > - **Win the tour.** Clear the tables, meet the late arrivals, find the secrets, and keep Death's ledger.
  > - **Then play people.** Free play-money tables online for two to five, quick play or private tables with a code. Chips are play money only.
- *Tags:* Card Game, Poker, Casual, Singleplayer, Multiplayer, Strategy, 2D, Cartoon, Historical, Mythology
- *Price:* $4.99. *Languages:* English (interface, text).
- *Requirements (Windows):* Windows 10 64-bit, 4 GB RAM, any GPU with WebGL, 1 GB disk, broadband for online play. (The game is the Electron shell in `desktop/`; a Mac build is the same shell, signed and notarised.)

**Content survey.**

- *Mature content:* none of Valve's categories (no violence, gore or
  sexual content). Say plainly that it is poker with **play money only**:
  no real-money gambling, chips cannot be bought (Release 1) or cashed out.
- **AI-generated content disclosure (required).** Answer truthfully. A
  draft: *"Pre-generated: the character art, room backdrops, map and icons
  were made with AI image tools from our own prompts and then cut, edited
  and animated by hand. Much of the character dialogue was drafted with AI
  assistance and edited by us. No content is generated while the game
  runs."* Adjust it to what the final game contains (the dialogue's human
  edit pass is owed: `CLAUDE.md`, NEXT MILESTONE).

**Screenshots: made.** Six at 1920x1080 in `store/screenshots/` (the White
House, the Pirate Cove, Transylvania, Baker Street, the Station, the tour
map), from the built game: `npm run build:app`, then
`npx electron art-tools/build/store_shots.cjs`. Not in git; regenerate
them after art changes. An online table and the Last Crossing would make
good extras.

**Store art to make (the owner's).** Header capsule 920x430, small
462x174, main 1232x706, vertical 748x896, library capsule 600x900, library
hero 3840x1240, library logo 1280x720 (transparent), optionally a trailer.

**The Steam build.** `npm run desktop:win` (and `desktop:mac`) builds the
game and packs it with electron-builder into `desktop/out/win-unpacked/`
(`Legends Poker.exe` and its files: what a Steam depot uploads; the
game's name and icon on the .exe, not code-signed: Steam does not require
it, Windows SmartScreen only warns outside Steam).
Checked: the Mac build opens and runs. **Steamworks:** `desktop/steam.cjs`
starts steamworks.js when `desktop/steam.json` names the app id, and hands
the page a Web API ticket (identity `legendspoker`) through
`desktop/preload.cjs`; the online lobby sends it once a run to
`claimSteamItems`, which grants the Steam figures when Steam says the
account owns the game. Not yet run against Steam (no app id): try it with
`"appId": 480` (Valve's test app) and the Steam client running, and the
server's `STEAM_APP_ID`/`STEAM_WEB_API_KEY`. Later: Steam achievements
from the ledger's marks, Steam Cloud for the save (desktop/main.cjs writes it
as `save.json` in `com.cddevs.legendspoker` under the system's app data
folder: Windows `%APPDATA%`, a Mac's Application Support; point Auto-Cloud
there). **Steam account link:**
a second computer's lobby offers to switch to the account the Steam account
already plays as; the server mints a custom token for it, which needs the
"Service Account Token Creator" role on the functions' service account.

## Apple App Store

- *Age rating:* the questionnaire's "Simulated Gambling" (frequent) gives
  **17+**. Answer no to real gambling.
- *App Privacy ("nutrition label"):* data **linked to the user, not used
  for tracking**: Identifiers (User ID: the anonymous account ID), Usage
  Data (Product Interaction: the play statistics), User Content (Gameplay
  Content: hands and chips online, and the campaign save's copy kept with
  the account, `server/src/saves.ts`), Contact Info (Name: the first name
  signed with, sent when sitting down online and shown to the other
  players at that table, kept with the seat until they leave, and in the
  campaign save's copy kept with the account; App Functionality). Purposes: App Functionality, Analytics. No tracking; no third-party advertising. **Once account
  linking ships** (built 3 December 2026): Contact Info (Email Address, if a player links Apple
  or Google; App Functionality). **Once the Washington block is built
  (Release 2):** Coarse Location (worked out from the IP address at the chip
  store and not kept; App Functionality).
- *Account deletion:* in the app (Settings), as Apple requires.
- *Sign in with Apple:* **required**, because account linking (ONLINE-PLAN.md,
  the owner's call of 3 December 2026) offers Google; Apple's rule is that a
  third-party login comes with Sign in with Apple (or an equivalent that
  limits data to name and email and lets the email be hidden). Game Center
  alone would not have needed it.
- *Export compliance:* HTTPS only, so `ITSAppUsesNonExemptEncryption` NO.
- *Content bought elsewhere:* the Steam characters show at iOS tables but
  cannot be chosen on iOS. Check the current App Review Guidelines (3.1.3)
  before submitting.

## Google Play

- *New personal developer accounts must run a CLOSED TEST with at least 12
  testers for 14 days before production is allowed.* Plan the playtest's
  stage 2 around it.
- *Content rating (IARC):* answer the simulated-gambling questions
  truthfully; play-money casino games usually rate Teen / PEGI 12 or
  higher, and Google's real-money gambling policy does not apply (no
  real money). Target audience: 18+ (not designed for children).
- *Data safety form:* collected: Personal info / User IDs (the anonymous
  account ID; and Email address once a player links Google or Apple),
  Personal info / Name (the first name signed with, shown to the other
  players at an online table, kept with the seat while seated, and in the
  campaign save's copy kept with the account), and,
  with the Washington block in Release 2, Location / Approximate location
  (from the IP address at the chip store, not kept), App activity (in-app actions: hands played online and
  the campaign save's copy kept with the account; app interactions: the play statistics). Not shared with third parties.
  Encrypted in transit: yes. Users can request deletion: yes, in the app
  and at `/delete-account.html`.
- *Store listing:* the Steam copy above, trimmed (short description 80
  characters: "Hold'em against legends of history and myth, dealt by Death
  himself."). Feature graphic 1024x500, screenshots in landscape.
- The Android icon (legacy, round and adaptive) and splash are Arthur's
  toast, written by `python3 art-tools/build/app_icon.py` beside the iOS ones.

## The staged playtest

Each stage has a way in, a few people, a week or two, and a test to pass
before the next. The admin page's dashboard and alerts are the instrument.

| Stage | Who and how | Pass when |
|---|---|---|
| 0. The room | 2 to 5 friends on one network: `npm run emulators:lan` in server/, phones open the dev build with `?emu=<this computer's address>` | quick play, a private code, a timeout, a disconnect and a rejoin all behave; nobody loses chips they did not lose at the table |
| 1. Internal | 5 to 20 people on the real project: TestFlight internal, Play internal testing, a Steam beta branch or Playtest | a week with no ledger-mismatch or table-failure alert; the daily supply check balanced every day; timeouts under ~3 per 100 hands; the bill per player what `ONLINE-PLAN.md` expects |
| 2. Closed | 12+ on Google Play for 14 days (required), TestFlight external (needs review), Steam keys: 50 to 200 people | the same, at more tables at once; queue waits under a minute at the busy hour; the fraud queue reviewed weekly; feedback read |
| 3. Launch | the stores | |

Ask each tester, briefly: did the campaign's tables feel fair and
readable, which character they remember, did online seating work, did
anything about chips feel wrong, and would they pay $4.99 on Steam.

## After launch (from the roadmap)

Watch the dashboard daily for the first fortnight, the weekly summary
mail after that. The Victory Collection, Father Time, the Hall of Fame and
Release 2's chip packs wait until then (`ONLINE-PLAN.md`).

# What I need from you

A running list, kept while you sleep. The newest items are at the bottom of each section. Tick them off or tell me which to drop. Last checked against git, `BRANCHES.md`, `FIX-LATER.md`, `ONLINE-PLAN.md` and the code itself on 9 December 2026 (the second pass that day: what is left to code, and what is left to decide).

## To settle (yours)

Before the beta:

1. ~~**Push main to GitHub?**~~ Done (your call, 9 December 2026): everything merged since Release 1.1 is on GitHub's `main`. A merge changes only this Mac's `main`; GitHub has it once it is pushed.
2. ~~**`claude/one-voice`**~~ Done: you tested it, merged and pushed 9 December 2026; `test/2026-12-07b` deleted.
3. **The three old GitHub branches:** delete `confident-hamilton` (already in main); `cool-curie` once its rail fix is redone on a branch of its own ("Coding left"); `iphone-setup-testing` (`npm run web` prints the Wi-Fi address a phone should open, 9 lines): take it or delete it.
4. **Who you can be online: the design doc and the build disagree.** The design doc says the legends you beat, and Death once you win, become figures to play as online ("the single-player gauntlet is the unlock engine"). What is built does the opposite: the online figures are the Stranger and the store figures, the legends stay in the campaign (rule 3: they are there to be read), and nothing online reads the campaign save (a save on the device can be edited, so it must never grant anything). Pick one and I will make the design doc and `ONLINE-PLAN.md` say it. If Death should be an online figure (FIX-LATER.md: "rather have them and not need them"), he needs another way to be earned: a condition the server can check, a grant, or the store.
5. **The campaign save following the account** (FIX-LATER.md): unblocked since account linking was built. Before the beta, at launch, or later?
6. **Tells in combinations (rule 2).** The design's real tell model (meaning only in combinations during a hand) was Phase 7, planned on the Rive rig, which is shelved. Today a tell is one signal on 35% of decisions plus noise (CLAUDE.md, "Known gaps"). Keep combinations as a goal on the drawn puppets, or call the current model the game's?
7. **Vite and React** (CLAUDE.md, "Next milestone", asks you to decide): the shell runs well without them. I would settle it as no and take the line out.
8. **The ending's ledger:** `data/story.json` still has Death leave "the ledger on the bench by the door", while Pravuil keeps the books at the finale. Death's ledger, or Pravuil's? (FIX-LATER.md, "The finale's new format".)

Already put off, listed so none is lost: the Phantom's window (decision 5), pack sizes and prices (7), new concepts for the Victory characters (6: "Rocky", "The Babe" and a 1980 goalie all break rule 5), bots in public seats (3: none at launch unless queues stay empty), keeping `act` and `tick` warm (`minInstances`, about $8 a month each) if the playtest finds them slow, Google or Apple sign-in on the Steam build (wait until someone asks), and Apple's rule 3.1.3 on showing the Steam figures at iPhone tables (check before submitting a build with online for review).

## Coding left (mine)

Sorted by what each waits on. None of it is started.

**Ready now (say which):**

- ~~**The iPhone's Xcode steps, written into the project instead.**~~ Done on `claude/xcode-capabilities` (9 December 2026, BRANCHES.md): App Attest (production), Game Center and Sign in with Apple in a new `ios/App/App/App.entitlements`, and Google's URL scheme in `Info.plist`. Your next signed build adds the three capabilities to the App ID (Xcode's automatic signing). Players see nothing new until a sign-in is listed in `READY` (`web/online/keep.ts`). Your console steps stay yours (Apple's Services ID and key, Game Center in App Store Connect).
- **The rail hairline** (FIX-LATER.md, from `origin/claude/cool-curie-2nbhme`'s `web/puppet/stage.ts`): near the table's ends a hairline of rail can show through a forearm. About 15 lines, but it touches every figure, so its own branch and a look at every room.
- **CLAUDE.md's "Next milestone" is out of date:** it still names Phase 4 (a real device; Android "is `npx cap add android`"), but your iPhone has run every build since and Android is scaffolded. Rewrite it as what comes next: the beta.
- **One callout is over the length guide** (FDR's "didn't have a leg to stand on", 81 characters): check:data's only warning.

**Waits on a decision above:**

- The campaign save following the account (5).
- Death, or the beaten legends, as online figures (4).
- Tells in combinations (6).

**Waits on a setup step or a date:**

- **Each sign-in in the apps:** add it to `READY` in `web/online/keep.ts` once its setup is done and tried. The iPhone's three are listed (`claude/xcode-capabilities`, 9 December 2026), to be tried; Android's wait on the Play Console. The Steam build's list is empty too, so it offers no link at all until `'steam'` is added, after the Steam app exists.
- **Steam:** run `claimSteamItems`'s Web API calls against real Steam (written, never run); Steam achievements from the ledger's marks; Steam Cloud pointed at `save.json` (a Steamworks setting, LAUNCH.md).
- **The join page** (`/join/CODE` on the hosting, and the share text pointing at it): waits on the store links. Then, if you want them, share cards for marks and won tables (FIX-LATER.md, "Sharing").
- **The launch switches, one line each, on your word:** `ONLINE_TESTING` out of `server/.env.legends-poker`; `PHANTOM_WINDOW` in `server/src/store.ts` once its dates are set; `ENFORCE_APP_CHECK` in `server/src/appcheck.ts` once the dashboard agrees ("App Check" below); the `noindex` header out of `server/firebase.json`.
- **The old localStorage read in `web/store.ts`:** drop it in a release after 1.1, once players have opened 1.1 once.
- **The five quieter voices and narration** (FIX-LATER.md, "Voices"): a designed voice each and their lines again, on next month's credits or a Pro plan.
- **Re-voicing the lines the dialogue edit pass changes** (`npm run voice -- lines all --go`).
- **The Sign in with Apple button** may need Apple's own style for review: check the guidelines before submitting, then restyle it.

**Release 2 and after launch** (ONLINE-PLAN.md):

- Chip packs paid for (RevenueCat for Apple and Google, Steam's microtransactions by hand), refunds and refund debt, and the fraud review queue in use.
- The Washington block on chip purchases (decision 11): a per-region policy held on the server, the state from the IP address, the store told whether it opens, and a purchase from a blocked region refused as the backstop. Only a comment in `web/screens/online-store.ts` so far.
- The Victory Collection, Father Time, the Hall of Fame and more chip sinks.
- The art leftovers, a pixel or two at table size each (FIX-LATER.md, "Art: redraws" and "Room and puppet leftovers").

## Done overnight (for you to look at)

- **The Steam build packs:** `npm run desktop:win` makes `desktop/out/win-unpacked/` (the folder a Steam depot uploads); `npm run desktop:mac` the Mac app. The Mac build opens and runs here.
- **Steam figures from the Steam build:** with a Steam app id in `desktop/steam.json`, the game gets a Steam ticket and the server grants the Card Shark and the Leprechaun. Untested against real Steam (no app id yet).
- **The Android icon and splash** are now Arthur's toast, like iOS (they were Capacitor's placeholders).
- **The apps' game bundle is minified:** 2.4 MB instead of 5.8, so phones open it faster. I played a staged table with it.
- **Six store screenshots at 1920x1080** in `store/screenshots/`.
- **Steam account linking:** the Steam link that guards the Steam figures is now the account's link too. On a second computer, the lobby offers to switch to the account that Steam account already plays as (nothing is merged). Tested on the emulators.

- **All checks pass:** `npm run check` and every emulator check (`cd server && npm run check:emu`), the new Steam switch included.
- **Account linking is built (3 December 2026), merged into main the same day, deployed to `legends-poker` on 3 December 2026 (with the stakes).** Settings has "Keep your account", and the Online card asks once there is something to lose. Google and Apple linking and the switch to an account a sign-in already has work in the emulators; Game Center, Play Games and the apps' sign-ins wait on your setup and a phone ("Account linking" below).
- **App Check is built (2 December 2026), merged into main, deployed to `legends-poker` on 3 December 2026 (with the stakes), monitoring only.** Once deployed it only *monitors*: it counts which calls come from a genuine copy of the game and refuses nothing. Your steps are in "App Check" below. Two stray events from my testing reached the live project: the iOS simulator and the browser pane each opened the game without `?emu`, so each sent one `session_start`. Today's dashboard counts one iOS player and one web player who were me, and up to two anonymous accounts are mine. They hold no chips.

## Waiting on you to look

- [x] **Committed and merged (2 December 2026):** the work since Phase F is in four commits, the figures branch is merged, and so is GitHub's main (the playtest round, ENGINE_VERSION 16). Pushed since, with Release 1.1's pull request (#12, 6 December), and main pushed again on 9 December 2026.
- [x] **Deployed to `legends-poker` (2 December 2026):** the Firestore rules and indexes, all 22 Cloud Functions and the hosting (https://legends-poker.web.app; the public pages are still drafts, and the whole site says `noindex` to search engines until launch). The game now talks to the real project by default (`?emu` for the local emulators). Checked from outside: the functions want a sign-in, the database refuses strangers, the admin page loads. Not yet tried: a real player at a real table (opening the lobby makes a real anonymous account, so that is yours to do first).
- [ ] **The online round of 2 December 2026, deployed, now on `main`:** Online is a place on the map (the green spade in the Gulf of Guinea) and the dots are bigger; a figure picker with Random before every seat; the chips and cards move again at online tables, and turns are quicker; Share code for private tables; first names at the table (the invitation now asks for a first name only); and, while testing, every figure open and "Add 2,000 chips". The functions are live on `legends-poker` (2 December 2026). Your iPhone and this Mac have the unlocked test build. Merged into `main` with the empty-chairs work. **The Galaxy, from the PC:** `git switch main`, `git pull`, `npm install`, then `npm run android:test` (the unlocked build; plain `npm run android` is the real one), and Run in Android Studio.
- [ ] **Empty chairs (2 December 2026, on `main`, deployed to `legends-poker` on 3 December 2026 with the stakes):** a player whose screen stops checking in for 90 seconds is taken off the table (their turns played for them, their chips back in the wallet), at quick and private tables alike, and there is no "Return to your table" any more: leaving the table screen leaves the table, and opening Online with a seat left from before gives that seat up. Your iPhone's builds since have it; the Galaxy and the desktop app wait on their rebuilds.
- [x] **Stakes, buying back in and buying chips (3 December 2026; merged into main on 5 December, `493dba28`, after you tried it on the iPhone; live on `legends-poker` since 3 December):** the Online card has four stakes (buy-in 2,000 / 10,000 / 50,000 / 250,000, blinds 10/20 to 1,250/2,500, the blinds never go up). Bust out and your seat is held for 60 seconds: buy back in from your wallet, buy chips, or leave. "Buy chips" is on the Online card, in the figure picker and at the table. **No real payment is connected:** while testing is on, a pack is free; with testing off the store says it opens later. To try it: pick 10,000, buy a pack, sit down with a second device, go all in until one of you busts, then buy back in. The Galaxy and the desktop app still have the old build ("Rebuild the apps" below).
- [x] **The Diver (3 December 2026; merged into main on 5 December, `00133394`, after you tried it on the iPhone: picked, played, "yours to keep"; live on `legends-poker` since 5 December):** your four images are a puppet (19 clips) and the testers' figure. Every account dealt into an online hand while testing is on gets it, for good; after launch only its owners see it in the picker. Owning it makes "Keep your account" appear, with the Diver as the reason. To try it: pick the Diver before you sit, play a hand with a second device, and the picker then says "yours to keep". Testing is on there, so every account that plays a hand now gets the Diver; the Galaxy and the desktop app don't have it yet.
- [x] **Decision 10: no fee for going away** (your call, 2 December 2026).
- [ ] **Before launch, turn testing off:** take `ONLINE_TESTING=1` out of `server/.env.legends-poker` and deploy the functions again. That closes the unowned figures and the "Add 2,000 chips" button, and stops the Diver being granted. To keep granting it a while longer on the launch rules (a closed beta, a Steam Playtest), add `BETA_UNTIL=2027-03-01` (any date) to the same file.
- [x] **The Share plugin is synced** into the iOS and Android projects (`@capacitor/share`, 2 December 2026); `npm install` on the PC fetches it.
- [x] **The privacy policy says** that the first name you signed with is shown to the other players at an online table (5 December 2026, merged into main with Release 1.1 on 6 December; the draft only, the hosting not deployed): its own section, a line in the short version, and the campaign paragraph no longer says the name never leaves the device. `LAUNCH.md`'s privacy label and data safety answers now list the name too.
- [ ] **Rebuild the apps** so they talk to the real project: done for your iPhone (the unlocked test build) and the desktop app on the Mac (2 December 2026); Android is next, from the PC (`npm install`, then `npm run android`). Then open Online on two devices and play a hand.
- [ ] **Top-up reminders (5 December 2026, merged into main):** a note on the phone at the next top-up (5 am or 5 pm your time) while your chips are under 2,000; asked once on the Online card the first time you are short, and switched in Settings. No server change: it is in the app, so it needs a new build (your iPhone has it; on the PC `npm install`, then `npm run android`). To try: drop under 2,000 at a table, leave, and the Online card offers it; say yes, allow notifications, close the app, and wait for the next top-up.

## Decisions (each is in `ONLINE-PLAN.md`, "Open decisions")

- [x] **Chip packs stay; Washington is geo-blocked** (your call, 3 December 2026). No ads.
- [x] **Account linking before the beta, asked only when there is something to lose** (your call, 3 December 2026). Game Center, Play Games, Apple, Google, Steam. **Built** (3 December 2026, merged into main and deployed to `legends-poker` the same day): your steps are in "Account linking" below.
- [x] **When to ask to keep the account** (your call, 5 December 2026): only when there is something to lose: chips over the 2,000 top-up (wallet and table), or a figure owned (the Diver first). Hands played no longer count. **Built** and merged into main; live on `legends-poker` since 5 December 2026.
- [x] **A beta tester figure: the Diver**, granted on the server to anyone who plays online while testing is on, kept after launch (3 December 2026). **Built** from your four images, merged into main and live on `legends-poker` since 5 December 2026.
- [x] **11. The Washington block: chip purchases only** (your call, 3 December 2026); the campaign and free online play stay. The gaming lawyer confirms before Release 2.

- [x] **8. The short-stack gap** (your call, 5 December 2026): anyone under 2,000 sits down at the smallest stake (or buys back in) with everything they have; no new chips enter the game. **Built** and merged into main; live on `legends-poker` since 5 December 2026.
- [ ] **7. Chip pack sizes and prices: later** (your call, 5 December 2026): not a priority; set them from research into market prices nearer the time. Placeholders stay in `server/src/stakes.ts`.
- [x] **4. The Fortune and Steam figures** (your call, 5 December 2026): online exclusives, never in the campaign.
- [x] **9. Play statistics** (your call, 5 December 2026): on by default, with the off switch in Settings, as built. The privacy policy says so; the qualified read should still check the EU.
- [ ] **5. The Phantom's launch bonus window: later** (your call, 5 December 2026): it depends on when launch is and how much hype builds up. Until it's set, no one gets the Phantom.
- [x] **1. Top-up times** (your call, 5 December 2026): midnight and noon UTC, as built.
- [x] **The fraud flag's thresholds** (your call, 5 December 2026): kept as built: 10+ hands, 20,000+ chips, 90%+ one way between two accounts raises a flag for a person to look at.

## Accounts and setup (only you can)

- [x] **Voices (done 6 December 2026):** ElevenLabs Creator, its key in `.env`, ffmpeg and the tool are set up, every character is cast, and every line and callout is voiced (`web/voice/`; the game plays them). 30 voices are kept for new takes and for lines the edit pass changes; nine were retired to free slots. Left, in FIX-LATER.md's "Voices": Medusa, Davy Jones, Merlin, Lancelot and Javert say fewer of the plain words ("Fold.", "I call."), and a changed narration line needs a new narration voice. The key can't read the credit balance: check ElevenLabs's usage page before a big run. Walkthrough: `art-tools/voice/README.md`.
- [x] **The Firebase project** (2 December 2026): `legends-poker` on Blaze (billing account "Firebase Payment"), a $25/month budget with alerts at 50/90/100%; Anonymous and Google sign-in (anonymous auto clean-up OFF, users can't delete their own sign-in, `localhost` removed from the authorized domains); Firestore `(default)` in nam5, production mode, daily backups kept 14 days; the web app registered (its config is `REAL_PROJECT` in `web/online/config.ts`); environment type Production. Gemini and Google Analytics off.
- [x] **`firebase login`** (2 December 2026): the CLI is signed in, and Firestore delete protection is on.
- [x] **Identity Platform** (2 December 2026): upgraded (it can't be undone; anonymous players count as monthly active users, free to 49,999, then $0.0025-0.0055 each), anonymous clean-up left OFF. Two-step sign-in by authenticator app (TOTP) is on, set through the config API because the console offers only text messages, which stay off. User activity logging and blocking functions are left off (logging would record every anonymous sign-in at Cloud Logging's prices).
- [ ] **The admin page:** your account has the admin claim (5 December 2026, granted through the Firebase CLI's sign-in: this Mac has no gcloud). No authenticator app any more (your call, 5 December 2026: rely on your Google account): live since 5 December and merged into main with Release 1.1 on 6 December, so signing in with Google is enough (BRANCHES.md's "Admin without a code" is the test). Left: check that your Google account has 2-Step Verification on (myaccount.google.com → Security), since it is now the admin page's only lock. The dashboard there is the game's analytics (daily players by platform, new players, retention, the campaign funnel, play time, the chip economy).
- [ ] **The "Trigger Email from Firestore" extension** with an SMTP sender, and `ADMIN_EMAIL=<you>` in `server/.env`.
- [ ] **A Cloud Billing budget alert** and a Cloud Monitoring alert on function errors.
- [x] **One permission for account switching and linking** (3 December 2026): the functions' service account (the default compute account) has "Service Account Token Creator" on itself, and the IAM Credentials API is on, so the server can sign a player in to their linked account. Steam switching needs it, and so do the apps' linking (`linkToken`) and switching (`switchToken`).
- [ ] **Game Center and Play Games sign-in:** your steps are in "Account linking" below. Apple (in its Apple-platforms-only mode, no keys yet) and Game Center are already on in Firebase (3 December 2026).
- [ ] **Steamworks:** the app ID (put it in `desktop/steam.json`) and the Web API publisher key (for the Steam figures), and the store page (copy in `LAUNCH.md`). To try the Steam ticket before then: `"appId": 480` with the Steam client running.
- [ ] **The public pages' placeholders** in `server/site/*.html` (developer name, contact email, dates, store links, age ratings), and a qualified read of the privacy policy and terms. At launch, take the `X-Robots-Tag: noindex` header out of `server/firebase.json` and deploy the hosting again.
- [ ] **Store listings and forms** (Apple, Google, Steam): `LAUNCH.md` has the answers drafted. Google Play: a closed test with 12+ testers for 14 days before production (new personal accounts).

## App Check (only you can; before launch)

What it is: every call to the server carries a short-lived token that the platform vouches for: App Attest on iPhone, Play Integrity on Android, a token the server mints for the Steam build once Steam says the player owns the game, and reCAPTCHA in a browser. Scripts that copy the public web key (GitHub's alert) can't get one. The server starts in **monitoring** mode: it counts and refuses nothing. The admin page's dashboard says "App Check monitoring" and shows, per platform, how many of the day's players called with a valid token.

- [x] **Deploy it** (done 3 December 2026, with the stakes): `cd server && firebase deploy --only functions --project live`. That adds one function (`appCheckSteam`); the others only gain the count.
- [x] **Register the iOS app in Firebase** (3 December 2026): "Legends Poker iOS", bundle ID `com.cddevs.legendspoker`, Team ID `3UPB73492K`. `ios/App/App/GoogleService-Info.plist` is in place and in the `App` target's resources (project.pbxproj). It holds only public identifiers: commit it.
- [x] **In Xcode:** written into the project instead (`claude/xcode-capabilities`, 9 December 2026): `ios/App/App/App.entitlements` has App Attest, environment `production`. Your next signed build adds the capability to the App ID. DeviceCheck isn't needed: the app needs iOS 15, and App Attest exists from iOS 14.
- [x] **Firebase console → App Check → Apps → the iOS app → App Attest:** registered (3 December 2026).
- [ ] **The Android app's fingerprints.** Registered (3 December 2026): "Legends Poker Android", package `com.cddevs.legendspoker`, with `android/app/google-services.json` in place (commit it). Still to do: in Project settings → the Android app → Add fingerprint, add the SHA-256 of Play's app-signing key (Play Console → App integrity) and of your upload key (add their SHA-1 too, for Google sign-in on Android), then download `google-services.json` again over the old one.
- [ ] **Play Integrity:** in Play Console → App integrity, link the Google Cloud project `legends-poker` to the Play Integrity API. Then Firebase console → App Check → the Android app → Play Integrity → register it. A sideloaded build (not installed from Play) can't pass Play Integrity, so use a debug build for those (below).
- [ ] **The Steam build** has no attestation of its own, so the server mints its tokens after Steam confirms the ticket. It needs three things. First, a second web app in Firebase: done (3 December 2026), "Legends Poker (Steam)", its App ID in `server/.env.legends-poker` as `DESKTOP_FIREBASE_APP_ID`; it takes effect with the next functions deploy. Second, the Steam app ID and Web API key (already on this list). Third, the "Service Account Token Creator" role: done. Until the Steam keys are in place, the Steam build sends no token.
- [ ] **reCAPTCHA Enterprise for browsers: optional for now.** The game isn't on the web, and the admin page only needs it once Authentication enforcement is on (below). When you want it: Google Cloud console → Security → reCAPTCHA → create a key of type Web, score-based (no checkbox), with the domains `legends-poker.web.app` and `legends-poker.firebaseapp.com` (never `localhost`). Register the web app in App Check with that key, and give me the key for `APP_CHECK_WEB_KEY` in `web/online/config.ts`. Use above Google's free monthly quota is charged per assessment; check their pricing page.
- [ ] **Rebuild the apps** with the files in. Both are in now: your iPhone's builds since 3 December carry iOS's; Android's still needs `npm run android` from the PC, and the desktop build waits on the Steam keys. Until an app's file is in place, the build prints "App Check: off in the ios app" (or android); when that line is gone, App Check is on in that app. Without the file the app still runs exactly as before; I checked the iOS build in the simulator.
- [ ] **Debug tokens for test builds** (the simulator, sideloaded Android, `npm run web`, `npm run desktop`). Build with `APPCHECK_DEBUG=1`: on the Mac `APPCHECK_DEBUG=1 npm run ios`, on Windows PowerShell `$env:APPCHECK_DEBUG=1; npm run android`. The debug token appears in Xcode's console, in Android's logcat, or in the browser's or desktop app's developer tools console. Add it in Firebase console → App Check → Apps → that app's ⋮ menu → Manage debug tokens. Never ship a debug build, and delete tokens you no longer use.
- [ ] **When to switch from monitoring to enforcing.** Wait until all three hold:
  1. Every build players use has App Check. Not yet: the iPhone's needs a signed build with the App Attest capability (written in on `claude/xcode-capabilities`), Android its rebuild, the Steam build the Steam keys, and enforcing now would shut them out.
  2. The Steam app exists. Without it, the Steam build can't get tokens.
  3. For a few days, the dashboard's valid-token count for each platform matches its player count.
  For a per-function view, the functions' own logs list every call made without a token: Logs Explorer, `labels."firebase-log-type"="callable-request-verification" jsonPayload.verifications.app="MISSING"`. Best done before the public launch, while nobody is on an old build. Then set `ENFORCE_APP_CHECK = true` in `server/src/appcheck.ts` (one line) and deploy the functions, or tell me to. To back out, set it to false and deploy again. The admin page's functions never enforce.
- [ ] **Firestore and Authentication** have their own switches (Firebase console → App Check → APIs). I haven't flipped either. Firestore: turn it on together with the functions switch, once its metrics there show nearly every request verified. Authentication: optional; it stops scripted anonymous sign-ups at the source. Turn it on only after the reCAPTCHA key is in, because the admin page signs in with Google. Either switch takes up to 15 minutes to apply.
- [ ] **The privacy forms:** check Apple's privacy label and Google's data safety form against Firebase's data disclosure for App Check (App Attest, Play Integrity).

## Account linking (only you can; before the beta)

What it is: a player's online account stays anonymous, and they can link Google, Sign in with Apple, Game Center (iPhone), Play Games (Android) or Steam to it, so a new phone or computer finds their chips and figures again. The game asks only when there is something to lose, and Settings has "Keep your account" always. A sign-in already on another account offers to switch to it, saying what is left behind; nothing is merged. The browser's Google and Apple linking and the switch are tested in the emulators; Game Center, Play Games and everything in the apps only work on a real phone, so they are untested until you try them.

- [x] **Merge and deploy** (merged and deployed 3 December 2026); still to do: rebuild the Android app. It was: `cd server && firebase deploy --only functions --project live` (the `wallet` call now says what is linked and when to ask; two new functions, `linkToken` and `switchToken`). Then rebuild the apps with `npm run ios` and `npm run android`: they run `cap sync`, which adds the sign-in plugin to the Xcode and Android Studio projects.
- [ ] **Google** is already on in Firebase Authentication. For the apps: on Android, add the SHA-1 fingerprints of your debug key, your upload key and Play's app-signing key (Play Console → App integrity) to the Android app in Firebase, then download `google-services.json` again into `android/app/`. On iOS, `GoogleService-Info.plist` is in (3 December 2026): its `REVERSED_CLIENT_ID` is now a URL scheme in `Info.plist` (`claude/xcode-capabilities`, 9 December 2026), so the build no longer prints "Google sign-in: off in the ios app". The button still waits on `READY`.
- [ ] **Sign in with Apple** (needs the $99 Apple Developer account): in the Apple Developer site, Certificates, Identifiers & Profiles: on the App ID `com.cddevs.legendspoker`, tick Sign in with Apple. Make a Services ID (for example `com.cddevs.legendspoker.signin`), tick Sign in with Apple on it, and configure it with the domain `legends-poker.firebaseapp.com` and the return URL `https://legends-poker.firebaseapp.com/__/auth/handler`. Make a Key with Sign in with Apple ticked and download its `.p8` file (once only). Then Firebase console → Authentication → Sign-in method → Apple: enable it, with the Services ID, your Team ID `3UPB73492K`, the Key ID and the `.p8` file's contents. The Xcode capability is written in (`claude/xcode-capabilities`, 9 December 2026). Android signs in with Apple through the same web flow, so this one setup covers it too.
- [ ] **Game Center** (iPhone): in App Store Connect, the app → Services → Game Center: turn it on. The Xcode capability is written in (`claude/xcode-capabilities`, 9 December 2026). Firebase's side is done: the iOS app is registered and Game Center is enabled (3 December 2026).
- [ ] **Play Games** (Android): in Play Console → Play Games Services → Setup and management → Configuration: create the Play Games Services project for the game, using the Google Cloud project `legends-poker`. Add an Android credential (the package `com.cddevs.legendspoker` and its SHA-1s, as for Google) and a Web server credential: choose the OAuth "Web client (auto created by Google Service)" that Firebase made. Publish the Play Games configuration (testers first). Then Firebase console → Authentication → Sign-in method → Play Games: enable it, with that web client's ID and secret (Google Cloud console → APIs & Services → Credentials). Add your Google account as a Play Games tester while it is unpublished.
- [ ] **Hidden in the apps until set up** (your call, 5 December 2026): an app offers a sign-in only once it is listed in `READY` in `web/online/keep.ts`, and with none listed it shows no ask and no Settings entry (so testers are never asked with buttons that fail). The iPhone lists Game Center, Apple and Google since 9 December 2026 (`claude/xcode-capabilities`); Android and Steam are still empty. When you finish a sign-in's setup above, tell me (or add it there yourself, e.g. `ios: ['gamecenter']`) and rebuild that app; then try it as below.
- [ ] **Try it on a phone:** sign in to Game Center (iPhone Settings) or Play Games first. Open Online on the map, add test chips past 2,000, and the card asks to keep the account; or open Settings → Keep your account. Link, then on a second phone (or after deleting and reinstalling the app) sign in the same way: it should offer the first account back. Tell me what each sign-in says if one fails.
- [ ] **The Steam build** offers only Steam (its link is the Steam claim, built before), and not even that until `READY.steam` lists it, after the Steam app exists. Google or Apple on the Steam build would need a sign-in through the system browser; say if you want it.

## Devices and tests (only you can)

- [ ] **Phase A:** install Android Studio; play the campaign on an Android phone, an iPhone and the Steam build; check saves survive a restart.
- [ ] **Phase D:** five people at one online table across Steam, iPhone and Android (needs the Firebase project).
- [ ] **The staged playtest** in `LAUNCH.md`.
- [ ] **The branches to try:** `BRANCHES.md` lists them under "Still to test": the device tests of branches merged before you tried them (Release 1.1's eight, the five of 5 December, and `claude/talk-faces` and `claude/baker-seats`, merged 9 December).

## Art

- [x] **The Diver, the beta testers' figure** (3 December 2026): drawn (your four images) and built.

- [x] **The online figures:** all eight store figures and the Diver are drawn and built (below). New ideas wait on FIX-LATER.md's back burner (the Developer, Liberty, Houdini...).
- [ ] **Steam store art:** header 920x430, small 462x174, main 1232x706, vertical 748x896, library 600x900, hero 3840x1240, logo 1280x720. Google: feature graphic 1024x500.
- [ ] **The human edit pass on the draft dialogue** (owed since before Phase 5).
- [x] **Pravuil at the finale** (your call, 5 December 2026): he never speaks.

## From the online figures session

Branch `claude/strange-margulis-f04c4f`, now in main. **All eight store figures are built**, 19 clips each: Money Bags, Mr. Money, Dr. Diamonds, the Gold Gentleman, the Miser (as a full dragon), the Card Shark, the Leprechaun, the Phantom. Look at them on the bench, `#/puppet/<id>`, from `npm run web`, or in the unlocked test build on your iPhone (Ledger, Your Account, Your figure; then an open table with one opponent).

- Its two leftovers are in FIX-LATER.md's "Room and puppet leftovers" (moved there 9 December 2026): Dr. Diamonds' prompt doesn't match how he was built, and Money Bags' optional one-pose redraw (sheet C cell 2).

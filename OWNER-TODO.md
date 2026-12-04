# What I need from you

A running list, kept while you sleep. The newest items are at the bottom of each section. Tick them off or tell me which to drop.

## Done overnight (for you to look at)

- **The Steam build packs:** `npm run desktop:win` makes `desktop/out/win-unpacked/` (the folder a Steam depot uploads); `npm run desktop:mac` the Mac app. The Mac build opens and runs here.
- **Steam figures from the Steam build:** with a Steam app id in `desktop/steam.json`, the game gets a Steam ticket and the server grants the Card Shark and the Leprechaun. Untested against real Steam (no app id yet).
- **The Android icon and splash** are now Arthur's toast, like iOS (they were Capacitor's placeholders).
- **The apps' game bundle is minified:** 2.4 MB instead of 5.8, so phones open it faster. I played a staged table with it.
- **Six store screenshots at 1920x1080** in `store/screenshots/`.
- **Steam account linking:** the Steam link that guards the Steam figures is now the account's link too. On a second computer, the lobby offers to switch to the account that Steam account already plays as (nothing is merged). Tested on the emulators.

- **All checks pass:** `npm run check` and every emulator check (`cd server && npm run check:emu`), the new Steam switch included.
- **Account linking is built (3 December 2026), merged into main the same day, not deployed.** Settings has "Keep your account", and the Online card asks once there is something to lose. Google and Apple linking and the switch to an account a sign-in already has work in the emulators; Game Center, Play Games and the apps' sign-ins wait on your setup and a phone ("Account linking" below).
- **App Check is built (2 December 2026), on branch `claude/vigilant-mcclintock-6ad7e4`, not merged or deployed.** Once deployed it only *monitors*: it counts which calls come from a genuine copy of the game and refuses nothing. Your steps are in "App Check" below. Two stray events from my testing reached the live project: the iOS simulator and the browser pane each opened the game without `?emu`, so each sent one `session_start`. Today's dashboard counts one iOS player and one web player who were me, and up to two anonymous accounts are mine. They hold no chips.

## Waiting on you to look

- [x] **Committed and merged (2 December 2026):** the work since Phase F is in four commits, the figures branch is merged, and so is GitHub's main (the playtest round, ENGINE_VERSION 16). Nothing is pushed yet: say when to push `online/phase-a-platforms` and open the pull request to main.
- [x] **Deployed to `legends-poker` (2 December 2026):** the Firestore rules and indexes, all 22 Cloud Functions and the hosting (https://legends-poker.web.app; the public pages are still drafts, and the whole site says `noindex` to search engines until launch). The game now talks to the real project by default (`?emu` for the local emulators). Checked from outside: the functions want a sign-in, the database refuses strangers, the admin page loads. Not yet tried: a real player at a real table (opening the lobby makes a real anonymous account, so that is yours to do first).
- [ ] **The online round of 2 December 2026, deployed, now on `main`:** Online is a place on the map (the green spade in the Gulf of Guinea) and the dots are bigger; a figure picker with Random before every seat; the chips and cards move again at online tables, and turns are quicker; Share code for private tables; first names at the table (the invitation now asks for a first name only); and, while testing, every figure open and "Add 2,000 chips". The functions are live on `legends-poker` (2 December 2026). Your iPhone and this Mac have the unlocked test build. Merged into `main` with the empty-chairs work. **The Galaxy, from the PC:** `git switch main`, `git pull`, `npm install`, then `npm run android:test` (the unlocked build; plain `npm run android` is the real one), and Run in Android Studio.
- [ ] **Empty chairs (2 December 2026, on `main`, not deployed yet):** a player whose screen stops checking in for 90 seconds is taken off the table (their turns played for them, their chips back in the wallet), at quick and private tables alike, and there is no "Return to your table" any more: leaving the table screen leaves the table, and opening Online with a seat left from before gives that seat up. Needs a functions deploy to `legends-poker` and new app builds.
- [x] **Decision 10: no fee for going away** (your call, 2 December 2026).
- [ ] **Before launch, turn testing off:** take `ONLINE_TESTING=1` out of `server/.env.legends-poker` and deploy the functions again. That closes the unowned figures and the "Add 2,000 chips" button.
- [x] **The Share plugin is synced** into the iOS and Android projects (`@capacitor/share`, 2 December 2026); `npm install` on the PC fetches it.
- [ ] **The privacy policy should say** that the first name you signed with is shown to the other players at an online table.
- [ ] **Rebuild the apps** so they talk to the real project: done for your iPhone (the unlocked test build) and the desktop app on the Mac (2 December 2026); Android is next, from the PC (`npm install`, then `npm run android`). Then open Online on two devices and play a hand.

## Decisions (each is in `ONLINE-PLAN.md`, "Open decisions")

- [x] **Chip packs stay; Washington is geo-blocked** (your call, 3 December 2026). No ads.
- [x] **Account linking before the beta, asked only when there is something to lose** (your call, 3 December 2026). Game Center, Play Games, Apple, Google, Steam. **Built** (3 December 2026, merged into main the same day, not deployed): your steps are in "Account linking" below.
- [ ] **When to ask to keep the account:** I set the beta figure, any figure owned, 5,000 chips (wallet and table), or 40 online hands, whichever comes first, and never before anything is at stake or once something is linked. "Not now" puts it away until there is more to lose. Keep these, or other numbers? (`KEEP_CHIPS`, `KEEP_HANDS` in `server/src/links.ts`.)
- [x] **A beta tester figure: the Diver**, granted on the server to anyone who plays online while testing is on, kept after launch (3 December 2026). Not built yet; its art is owed (below, Art).
- [x] **11. The Washington block: chip purchases only** (your call, 3 December 2026); the campaign and free online play stay. The gaming lawyer confirms before Release 2.

- [ ] **8. The short-stack gap.** A player leaving a table with 1 to 1,999 chips can't sit again for up to 12 hours. I recommend letting anyone below 2,000 buy in with everything they have (no new chips enter the game).
- [ ] **4. The Fortune and Steam figures:** online only (cheap: no dials or tells), or also playable in the campaign?
- [ ] **9. Play statistics:** on by default with an off switch, or opt-in (some EU readings want opt-in)? The privacy policy has to say which.
- [ ] **5. The Phantom's launch bonus window** (dates). Until it's set, no one gets the Phantom.
- [ ] **1. Top-up times:** 00:00 and 12:00 UTC are built. Keep them?
- [ ] **The fraud flag's thresholds:** 10+ hands, 20,000+ chips, 90%+ one way between two accounts. Keep them?

## Accounts and setup (only you can)

- [ ] **Voices (3 December 2026):** an ElevenLabs account (Starter or up, for commercial use), its API key in the repo's `.env` as `ELEVENLABS_API_KEY=...`, and ffmpeg for the effects (`winget install ffmpeg`). Then cast each character: `npm run voice -- design death`, listen in `art-tools/voice/listen.html`, `npm run voice -- pick death <n>`. Walkthrough: `art-tools/voice/README.md`.
- [x] **The Firebase project** (2 December 2026): `legends-poker` on Blaze (billing account "Firebase Payment"), a $25/month budget with alerts at 50/90/100%; Anonymous and Google sign-in (anonymous auto clean-up OFF, users can't delete their own sign-in, `localhost` removed from the authorized domains); Firestore `(default)` in nam5, production mode, daily backups kept 14 days; the web app registered (its config is `REAL_PROJECT` in `web/online/config.ts`); environment type Production. Gemini and Google Analytics off.
- [x] **`firebase login`** (2 December 2026): the CLI is signed in, and Firestore delete protection is on.
- [x] **Identity Platform** (2 December 2026): upgraded (it can't be undone; anonymous players count as monthly active users, free to 49,999, then $0.0025-0.0055 each), anonymous clean-up left OFF. Two-step sign-in by authenticator app (TOTP) is on, set through the config API because the console offers only text messages, which stay off. User activity logging and blocking functions are left off (logging would record every anonymous sign-in at Cloud Logging's prices).
- [ ] **The admin page:** open https://legends-poker.web.app/admin/ and sign in once with Google (it will say you are not an admin yet), tell me, and I give your account the admin claim; then sign out and in and set up the authenticator app the page offers. The dashboard there is the game's analytics (daily players by platform, new players, retention, the campaign funnel, play time, the chip economy).
- [ ] **The "Trigger Email from Firestore" extension** with an SMTP sender, and `ADMIN_EMAIL=<you>` in `server/.env`.
- [ ] **A Cloud Billing budget alert** and a Cloud Monitoring alert on function errors.
- [x] **One permission for account switching and linking** (3 December 2026): the functions' service account (the default compute account) has "Service Account Token Creator" on itself, and the IAM Credentials API is on, so the server can sign a player in to their linked account. Steam switching needs it, and so do the apps' linking (`linkToken`) and switching (`switchToken`).
- [ ] **Game Center and Play Games sign-in:** your steps are in "Account linking" below. Apple (in its Apple-platforms-only mode, no keys yet) and Game Center are already on in Firebase (3 December 2026).
- [ ] **Steamworks:** the app ID (put it in `desktop/steam.json`) and the Web API publisher key (for the Steam figures), and the store page (copy in `LAUNCH.md`). To try the Steam ticket before then: `"appId": 480` with the Steam client running.
- [ ] **The public pages' placeholders** in `server/site/*.html` (developer name, contact email, dates, store links, age ratings), and a qualified read of the privacy policy and terms. At launch, take the `X-Robots-Tag: noindex` header out of `server/firebase.json` and deploy the hosting again.
- [ ] **Store listings and forms** (Apple, Google, Steam): `LAUNCH.md` has the answers drafted. Google Play: a closed test with 12+ testers for 14 days before production (new personal accounts).

## App Check (only you can; before launch)

What it is: every call to the server carries a short-lived token that the platform vouches for: App Attest on iPhone, Play Integrity on Android, a token the server mints for the Steam build once Steam says the player owns the game, and reCAPTCHA in a browser. Scripts that copy the public web key (GitHub's alert) can't get one. The server starts in **monitoring** mode: it counts and refuses nothing. The admin page's dashboard says "App Check monitoring" and shows, per platform, how many of the day's players called with a valid token.

- [ ] **Deploy it** once the branch is merged: `cd server && firebase deploy --only functions --project live`. That adds one function (`appCheckSteam`); the others only gain the count.
- [x] **Register the iOS app in Firebase** (3 December 2026): "Legends Poker iOS", bundle ID `com.cddevs.legendspoker`, Team ID `3UPB73492K`. `ios/App/App/GoogleService-Info.plist` is in place and in the `App` target's resources (project.pbxproj). It holds only public identifiers: commit it.
- [ ] **In Xcode:** Signing & Capabilities → + Capability → App Attest. In the `App.entitlements` file it creates, set the App Attest environment to `production`. DeviceCheck isn't needed: the app needs iOS 15, and App Attest exists from iOS 14.
- [x] **Firebase console → App Check → Apps → the iOS app → App Attest:** registered (3 December 2026).
- [ ] **The Android app's fingerprints.** Registered (3 December 2026): "Legends Poker Android", package `com.cddevs.legendspoker`, with `android/app/google-services.json` in place (commit it). Still to do: in Project settings → the Android app → Add fingerprint, add the SHA-256 of Play's app-signing key (Play Console → App integrity) and of your upload key (add their SHA-1 too, for Google sign-in on Android), then download `google-services.json` again over the old one.
- [ ] **Play Integrity:** in Play Console → App integrity, link the Google Cloud project `legends-poker` to the Play Integrity API. Then Firebase console → App Check → the Android app → Play Integrity → register it. A sideloaded build (not installed from Play) can't pass Play Integrity, so use a debug build for those (below).
- [ ] **The Steam build** has no attestation of its own, so the server mints its tokens after Steam confirms the ticket. It needs three things. First, a second web app in Firebase: done (3 December 2026), "Legends Poker (Steam)", its App ID in `server/.env.legends-poker` as `DESKTOP_FIREBASE_APP_ID`; it takes effect with the next functions deploy. Second, the Steam app ID and Web API key (already on this list). Third, the "Service Account Token Creator" role: done. Until the Steam keys are in place, the Steam build sends no token.
- [ ] **reCAPTCHA Enterprise for browsers: optional for now.** The game isn't on the web, and the admin page only needs it once Authentication enforcement is on (below). When you want it: Google Cloud console → Security → reCAPTCHA → create a key of type Web, score-based (no checkbox), with the domains `legends-poker.web.app` and `legends-poker.firebaseapp.com` (never `localhost`). Register the web app in App Check with that key, and give me the key for `APP_CHECK_WEB_KEY` in `web/online/config.ts`. Use above Google's free monthly quota is charged per assessment; check their pricing page.
- [ ] **Rebuild the apps** once the files are in: `npm run ios`, `npm run android`, the desktop build. Until an app's file is in place, the build prints "App Check: off in the ios app" (or android); when that line is gone, App Check is on in that app. Without the file the app still runs exactly as before; I checked the iOS build in the simulator.
- [ ] **Debug tokens for test builds** (the simulator, sideloaded Android, `npm run web`, `npm run desktop`). Build with `APPCHECK_DEBUG=1`: on the Mac `APPCHECK_DEBUG=1 npm run ios`, on Windows PowerShell `$env:APPCHECK_DEBUG=1; npm run android`. The debug token appears in Xcode's console, in Android's logcat, or in the browser's or desktop app's developer tools console. Add it in Firebase console → App Check → Apps → that app's ⋮ menu → Manage debug tokens. Never ship a debug build, and delete tokens you no longer use.
- [ ] **When to switch from monitoring to enforcing.** Wait until all three hold:
  1. Every build players use has App Check. Your current iPhone and Mac builds don't, and enforcing would shut them out.
  2. The Steam app exists. Without it, the Steam build can't get tokens.
  3. For a few days, the dashboard's valid-token count for each platform matches its player count.
  For a per-function view, the functions' own logs list every call made without a token: Logs Explorer, `labels."firebase-log-type"="callable-request-verification" jsonPayload.verifications.app="MISSING"`. Best done before the public launch, while nobody is on an old build. Then set `ENFORCE_APP_CHECK = true` in `server/src/appcheck.ts` (one line) and deploy the functions, or tell me to. To back out, set it to false and deploy again. The admin page's functions never enforce.
- [ ] **Firestore and Authentication** have their own switches (Firebase console → App Check → APIs). I haven't flipped either. Firestore: turn it on together with the functions switch, once its metrics there show nearly every request verified. Authentication: optional; it stops scripted anonymous sign-ups at the source. Turn it on only after the reCAPTCHA key is in, because the admin page signs in with Google. Either switch takes up to 15 minutes to apply.
- [ ] **The privacy forms:** check Apple's privacy label and Google's data safety form against Firebase's data disclosure for App Check (App Attest, Play Integrity).

## Account linking (only you can; before the beta)

What it is: a player's online account stays anonymous, and they can link Google, Sign in with Apple, Game Center (iPhone), Play Games (Android) or Steam to it, so a new phone or computer finds their chips and figures again. The game asks only when there is something to lose, and Settings has "Keep your account" always. A sign-in already on another account offers to switch to it, saying what is left behind; nothing is merged. The browser's Google and Apple linking and the switch are tested in the emulators; Game Center, Play Games and everything in the apps only work on a real phone, so they are untested until you try them.

- [ ] **Merge and deploy:** once the branch is merged, `cd server && firebase deploy --only functions --project live` (the `wallet` call now says what is linked and when to ask; two new functions, `linkToken` and `switchToken`). Then rebuild the apps with `npm run ios` and `npm run android`: they run `cap sync`, which adds the sign-in plugin to the Xcode and Android Studio projects.
- [ ] **Google** is already on in Firebase Authentication. For the apps: on Android, add the SHA-1 fingerprints of your debug key, your upload key and Play's app-signing key (Play Console → App integrity) to the Android app in Firebase, then download `google-services.json` again into `android/app/`. On iOS, `GoogleService-Info.plist` is in (3 December 2026): copy its `REVERSED_CLIENT_ID` into Xcode: the `App` target → Info → URL Types → + → URL Schemes. Until that is there the iPhone build leaves the Google button out (the build prints "Google sign-in: off in the ios app").
- [ ] **Sign in with Apple** (needs the $99 Apple Developer account): in the Apple Developer site, Certificates, Identifiers & Profiles: on the App ID `com.cddevs.legendspoker`, tick Sign in with Apple. Make a Services ID (for example `com.cddevs.legendspoker.signin`), tick Sign in with Apple on it, and configure it with the domain `legends-poker.firebaseapp.com` and the return URL `https://legends-poker.firebaseapp.com/__/auth/handler`. Make a Key with Sign in with Apple ticked and download its `.p8` file (once only). Then Firebase console → Authentication → Sign-in method → Apple: enable it, with the Services ID, your Team ID `3UPB73492K`, the Key ID and the `.p8` file's contents. In Xcode: Signing & Capabilities → + Capability → Sign in with Apple. Android signs in with Apple through the same web flow, so this one setup covers it too.
- [ ] **Game Center** (iPhone): in App Store Connect, the app → Services → Game Center: turn it on. In Xcode: Signing & Capabilities → + Capability → Game Center. Firebase's side is done: the iOS app is registered and Game Center is enabled (3 December 2026).
- [ ] **Play Games** (Android): in Play Console → Play Games Services → Setup and management → Configuration: create the Play Games Services project for the game, using the Google Cloud project `legends-poker`. Add an Android credential (the package `com.cddevs.legendspoker` and its SHA-1s, as for Google) and a Web server credential: choose the OAuth "Web client (auto created by Google Service)" that Firebase made. Publish the Play Games configuration (testers first). Then Firebase console → Authentication → Sign-in method → Play Games: enable it, with that web client's ID and secret (Google Cloud console → APIs & Services → Credentials). Add your Google account as a Play Games tester while it is unpublished.
- [ ] **Try it on a phone:** sign in to Game Center (iPhone Settings) or Play Games first. Open Online on the map, add test chips past 5,000, and the card asks to keep the account; or open Settings → Keep your account. Link, then on a second phone (or after deleting and reinstalling the app) sign in the same way: it should offer the first account back. Tell me what each sign-in says if one fails.
- [ ] **The Steam build** offers only Steam for now (its link is the Steam claim, built before). Google or Apple on the Steam build would need a sign-in through the system browser; say if you want it.

## Devices and tests (only you can)

- [ ] **Phase A:** install Android Studio; play the campaign on an Android phone, an iPhone and the Steam build; check saves survive a restart.
- [ ] **Phase D:** five people at one online table across Steam, iPhone and Android (needs the Firebase project).
- [ ] **The staged playtest** in `LAUNCH.md`.

## Art

- [ ] **The Diver, the beta testers' figure** (3 December 2026): its four prompts are in `art-tools/diver_parts/POSES.md` (also in `ONLINE-CHARACTER-PROMPTS.md`). One fresh ChatGPT chat, the Stranger's sheets attached as it says; save the results in `art-tools/diver_parts/sources/`. Then I build it.

- [ ] **The online figures still to draw:** check the figures session's list below; it knows which images have arrived.
- [ ] **Steam store art:** header 920x430, small 462x174, main 1232x706, vertical 748x896, library 600x900, hero 3840x1240, logo 1280x720. Google: feature graphic 1024x500.
- [ ] **The human edit pass on the draft dialogue** (owed since before Phase 5).

## From the online figures session

Branch `claude/strange-margulis-f04c4f`, now merged into `online/phase-a-platforms`. **All eight store figures are built and committed there**, 19 clips each: Money Bags, Mr. Money, Dr. Diamonds, the Gold Gentleman, the Miser (as a full dragon), the Card Shark, the Leprechaun, the Phantom. Look at them on the bench, `#/puppet/<id>`, from `npm run web` on that branch, or in the unlocked test build on your iPhone (Ledger, Your Account, Your figure; then an open table with one opponent).

- [ ] **Dr. Diamonds' prompt doesn't match how he was built** (only matters if he is ever redrawn): he stays the crystal-headed doctor you kept, not the prompt's tailcoat (`art-tools/prompts/online_cast.py`). The Miser's and the Phantom's prompts now match their builds.
- [ ] **Optional redraw, Money Bags:** sheet C cell 2 (patting the bag) was cropped by its cell, so his coat's back ends in a straight line. One redrawn pose would fix it (FIX-LATER.md).

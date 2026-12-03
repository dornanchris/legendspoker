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

- [ ] **8. The short-stack gap.** A player leaving a table with 1 to 1,999 chips can't sit again for up to 12 hours. I recommend letting anyone below 2,000 buy in with everything they have (no new chips enter the game).
- [ ] **4. The Fortune and Steam figures:** online only (cheap: no dials or tells), or also playable in the campaign?
- [ ] **9. Play statistics:** on by default with an off switch, or opt-in (some EU readings want opt-in)? The privacy policy has to say which.
- [ ] **5. The Phantom's launch bonus window** (dates). Until it's set, no one gets the Phantom.
- [ ] **1. Top-up times:** 00:00 and 12:00 UTC are built. Keep them?
- [ ] **The fraud flag's thresholds:** 10+ hands, 20,000+ chips, 90%+ one way between two accounts. Keep them?

## Accounts and setup (only you can)

- [x] **The Firebase project** (2 December 2026): `legends-poker` on Blaze (billing account "Firebase Payment"), a $25/month budget with alerts at 50/90/100%; Anonymous and Google sign-in (anonymous auto clean-up OFF, users can't delete their own sign-in, `localhost` removed from the authorized domains); Firestore `(default)` in nam5, production mode, daily backups kept 14 days; the web app registered (its config is `REAL_PROJECT` in `web/online/config.ts`); environment type Production. Gemini and Google Analytics off.
- [x] **`firebase login`** (2 December 2026): the CLI is signed in, and Firestore delete protection is on.
- [x] **Identity Platform** (2 December 2026): upgraded (it can't be undone; anonymous players count as monthly active users, free to 49,999, then $0.0025-0.0055 each), anonymous clean-up left OFF. Two-step sign-in by authenticator app (TOTP) is on, set through the config API because the console offers only text messages, which stay off. User activity logging and blocking functions are left off (logging would record every anonymous sign-in at Cloud Logging's prices).
- [ ] **The admin page:** open https://legends-poker.web.app/admin/ and sign in once with Google (it will say you are not an admin yet), tell me, and I give your account the admin claim; then sign out and in and set up the authenticator app the page offers. The dashboard there is the game's analytics (daily players by platform, new players, retention, the campaign funnel, play time, the chip economy).
- [ ] **The "Trigger Email from Firestore" extension** with an SMTP sender, and `ADMIN_EMAIL=<you>` in `server/.env`.
- [ ] **A Cloud Billing budget alert** and a Cloud Monitoring alert on function errors.
- [ ] **One permission for Steam account switching:** give the Cloud Functions' service account the "Service Account Token Creator" role (Google Cloud console, IAM), so the server can sign the player in to their linked account.
- [ ] **Game Center and Play Games sign-in (Phase B):** these need a native sign-in plugin in the iOS and Android apps and each store's setup, and only work on a device. Say if you want me to add the plugin so you can test it on your phone.
- [ ] **Steamworks:** the app ID (put it in `desktop/steam.json`) and the Web API publisher key (for the Steam figures), and the store page (copy in `LAUNCH.md`). To try the Steam ticket before then: `"appId": 480` with the Steam client running.
- [ ] **The public pages' placeholders** in `server/site/*.html` (developer name, contact email, dates, store links, age ratings), and a qualified read of the privacy policy and terms. At launch, take the `X-Robots-Tag: noindex` header out of `server/firebase.json` and deploy the hosting again.
- [ ] **Store listings and forms** (Apple, Google, Steam): `LAUNCH.md` has the answers drafted. Google Play: a closed test with 12+ testers for 14 days before production (new personal accounts).

## Devices and tests (only you can)

- [ ] **Phase A:** install Android Studio; play the campaign on an Android phone, an iPhone and the Steam build; check saves survive a restart.
- [ ] **Phase D:** five people at one online table across Steam, iPhone and Android (needs the Firebase project).
- [ ] **The staged playtest** in `LAUNCH.md`.

## Art

- [ ] **The online figures still to draw:** check the figures session's list below; it knows which images have arrived.
- [ ] **Steam store art:** header 920x430, small 462x174, main 1232x706, vertical 748x896, library 600x900, hero 3840x1240, logo 1280x720. Google: feature graphic 1024x500.
- [ ] **The human edit pass on the draft dialogue** (owed since before Phase 5).

## From the online figures session

Branch `claude/strange-margulis-f04c4f`, now merged into `online/phase-a-platforms`. **All eight store figures are built and committed there**, 19 clips each: Money Bags, Mr. Money, Dr. Diamonds, the Gold Gentleman, the Miser (as a full dragon), the Card Shark, the Leprechaun, the Phantom. Look at them on the bench, `#/puppet/<id>`, from `npm run web` on that branch, or in the unlocked test build on your iPhone (Ledger, Your Account, Your figure; then an open table with one opponent).

- [ ] **Dr. Diamonds' prompt doesn't match how he was built** (only matters if he is ever redrawn): he stays the crystal-headed doctor you kept, not the prompt's tailcoat (`art-tools/prompts/online_cast.py`). The Miser's and the Phantom's prompts now match their builds.
- [ ] **Optional redraw, Money Bags:** sheet C cell 2 (patting the bag) was cropped by its cell, so his coat's back ends in a straight line. One redrawn pose would fix it (FIX-LATER.md).

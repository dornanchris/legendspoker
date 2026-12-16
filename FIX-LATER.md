# FIX-LATER.md — the list we come back to

The owner's way of working: "make the next characters as we need them, then
go back and fix the ones". This is where "the ones" are kept, so nothing is
lost between threads. Add to it; strike an item through (or delete it) once it
is done, and say so in the commit.

## Art: redraws

- **The gothic style, from Transylvania on** (the owner: "Gothic Style yes").
  Transylvania and the Station are drawn in it (the Headless Horseman's
  approved sheet is the style image; ART-PIPELINE.md). Already built in the
  flat cartoon, to redraw in it later:
  - ~~**Van Helsing**~~ DONE: redrawn gothic and built (his old sheets are in
    `sources/old_style/`). His face sheet drew two eye pieces without his
    spectacles, so he has no narrowed or wide eyes and no brows: redraw the
    face sheet only if he looks stiff.
  - ~~**The Wolf Man**~~ DONE: redrawn gothic and built.
  - ~~**The Cheshire Cat**~~ DONE: redrawn gothic and built (old sheets in
    `sources/old_style/`); he sits well enough beside Baker Street's flat
    three. Left: where a leg crosses the drawn rail, a few frames keep small
    bites in the far leg or a thin sliver of rail (his rim light and the rail
    are the same orange; `cheshire_cat_parts/README.md`).
- ~~**Reactions for the rest of the cast**~~ DONE: every puppet has the big
  win and the crushing loss (reactions sheet E, `build/reactions_sheet.py`,
  `build/rail_clean.py`, `build/reactions.py`; ART-PIPELINE.md). Left, a pixel or
  two at table size: hairlines of the drawn rail's dark edge inside the prop boxes
  (Nemo's pearl, Holmes's pipe), a nick in Medusa's lower bracelet, a sliver under
  Scipio's elephant; Teddy's older frames (`bet` and others) still have small bites
  at the shoulders (his suit is the wood's colour).
- **Unwanted colours at the table** (the owner, playing: the Green Knight, both
  looks, and specks in Lancelot's hair). Done for those three: the felt and rail
  tests keep the Knight's gold (`green_knight_parts/README.md`), and
  `build/paper_flecks.py` colours over the sheet's white caught in hair. Left:
  bigger pockets of paper between the holly's twigs (over 120 px, so the fleck
  pass leaves them), a few small orange stubs where a frame meets the drawn rail
  at its ends, a nub of outline by the Knight's far rest gauntlet.
  **The cast-wide `--dry` was run and looked at (do NOT apply it as it is):**
  it would flag 45 of 46 puppets, and what it flags is mostly drawn light,
  not paper: Blackbeard's beard gloss, Arthur's chainmail tops, Lincoln's
  white chip inserts, Loki's grey robe and the white of one eye, the Grey's
  whole grey skin (and so the Robot, the AI, the Martian, Pravuil). Its
  "half paper" class (any neutral grey, min > 55, spread < 14) and its "hair"
  ring test only hold for the Knight and Lancelot. Real paper seen on the
  way: a white fringe down Blackbeard's forearm in `win_big` / `lose_big`,
  a white streak between Lincoln's fingers in `win_big`. Fix those by hand
  (or with a tool that looks only for a 1-2 px white rim on the silhouette)
  if they show at the table.
- **Heads, what is left** (checked frame by frame on the bench, December
  2026; the rest heads of both Green Knights, Lincoln's mouths and the
  millisecond a head jumped off its frame are fixed):
  - **Lincoln:** on five frames that carry his moving head (`all_in`, `bet`,
    `collect`, `lean_back`, `peek`) the frame's own drawn beard reaches lower
    than the master's, so it shows below a thin seam (two beards, a pixel or
    two at table size). The frame needs its leftover beard painted out down to
    the collar, or the master's beard cut longer. His `look_at_you` head's
    beard ends in a slightly square edge, and a dotted white rim of paper runs
    along the back of his hair in the master and most frames.
  - **The Green Knight:** the seam across his shoulders at rest, the square
    hole at the far shoulder in `talk` and the paper in the holly are fixed
    (branch `claude/knight-seams`, from confident-hamilton's helm cut and
    cool-curie's holly clean-up). Left: in `talk` (helmed) a faint straight
    line crosses his cape where the moving helm meets the drawing, as it did
    before, fainter now; when the bareheaded look looks at you, a faint dark
    box shows left of his hair (the body where the resting head was cut
    out); and the bare holly's top-left leaf has a pinhole where its white
    fleck was (it joins the paper through the grey outline).
    Not ported: cool-curie's rail hairline fix in `web/puppet/stage.ts`
    (fef744d: the table covers a figure only below both its own line and the
    rim, as web/puppet/README.md says; main clips at the figure's line only,
    so near the table's ends a hairline of rail can show through a forearm).
    It touches every figure, so it wants its own branch and a look at all of
    them; `claude/cool-curie-2nbhme` stays until then.
- **More drawn poses, less rigging** (the owner: "lean into the stop motion
  stuff a bit more"). When a gesture looks stiff as a tweened arm, the fix is
  another whole-figure drawing, not another bone.
- **IK arms (rigging-parts sheets)** for everyone but Washington, as each
  character comes up for a fix. Teddy's can come from his six Rive sheets
  (`art-tools/roosevelt_parts/sources/rive_*.png`).
- **JFK's and Loki's sheets drew a little more painted** than the presidents'
  cartoon (soft shading). They read fine at the table; redraw only if they
  stand out in play.

## Keeping the campaign save safe (the owner, 3 December 2026: "so an update doesn't kill progress")

The save was one JSON string in the web view's localStorage (`web/store.ts`),
and that is fragile in ways a player would only find out by losing it:
- ~~**The origin is not pinned.**~~ DONE (`claude/save-safe`): the `server`
  block in capacitor.config.json pins `capacitor://localhost` on iOS and
  `https://localhost` on Android, Capacitor 8.5.3's own defaults (checked in
  its source; no build ever set another), so the old web view copy stays
  readable whatever a later Capacitor defaults to. Never change that block.
- ~~**The phone may clear it.**~~ DONE (`claude/save-safe`): the apps keep the
  save in `@capacitor/preferences` (UserDefaults / SharedPreferences). The
  first launch with no save there brings the localStorage copy across, once,
  and leaves it untouched as a fallback for a version (drop that read in a
  later release). Boot waits for the save before the title.
- ~~**The desktop save is keyed to the app's name.**~~ DONE
  (`claude/save-safe`): the desktop app writes `save.json` through the
  preload bridge, in `com.cddevs.legendspoker` under the system's app data
  folder (desktop/main.cjs), migrated from localStorage the same way. Steam
  Cloud can sync that folder (LAUNCH.md).
- **The save follows the account, at launch** (the owner, 9 December 2026;
  account linking is built; ONLINE-PLAN.md): a small document per account,
  written at a table's end, offered back on a new device ("Keep this device's
  save or the account's?"). Online it only opens the purchase of a beaten
  legend, never a free grant.

## Sharing (waits on the store links)

The share sheet for table codes is built (`shareCode()`), but its text assumes
the friend already has the game. Once the App Store and Play links exist: a
join page on the hosting (`/join/CODE`: the code, the store buttons, and on a
phone that has the game, the app opened at that table), and the share text
pointing at it. Then user-initiated shares, never automatic: a mark as a
picture card (`mark-art.ts` already draws one per mark; the mark's name and
Death's line, never its condition), and a won table or a funny loss from the
curtain call. Drafted lines are in the 3 December 2026 thread: "I've a table
and an empty chair. Death is dealing."; "Entered in Death's ledger: The
Return Blow."; "I beat Lincoln at his own table. Death made a note of it."

## Online figures, back burner (the owner, 3 December 2026)

Ideas kept, nothing drawn: **the Developer** (the owner in a hoodie and
glasses, worn only by the admin account); **Liberty** for a July 4th
giveaway (draw the 1886 statue, never the Las Vegas replica); **Houdini** for
Halloween (he died on one; a real person, so a likeness question like JFK's);
the beta shortlist's runners-up, the Ferryman (classical Charon: old,
bearded, a felt cap and a lantern, NOT hooded, NOT Death's colours), the
Fool (tarot card 0), the Plague Doctor, the Coal Miner and his canary, and
Johnny Appleseed. A dated giveaway reuses the beta figure's grant (a figure
granted on the server within a date window). **Anubis and Pandora** are for
the next game. Not KISS (their face paints are trademarks, rule 5).

## Online (when it is designed)

- **Death and the Stranger as online avatars** (the owner: "I would much rather
  have them and not need them"; the design doc: beating the game unlocks Death
  as a playable avatar; the owner, 9 December 2026: like every legend, he is
  bought online for a few chips once knocked out in the campaign, at the
  finale). Prompts written: `art-tools/death_avatar_parts/POSES.md`
  (three-quarter, any chair, from his dealer sheet, no deck) and
  `art-tools/avatar_parts/POSES.md` (the Stranger, redone in the later tables'
  style, hands empty). Rule 3: an online avatar's moves have ZERO correlation
  with its cards, so sheet C of each is cosmetic loops only (LOOP), and the game
  side (which clips play online, and when) waits for online's design.
  **The Stranger's sheets are drawn** (`art-tools/avatar_parts/sources/`:
  the character sheet, poses A, B (and an alternate B) and C); its puppet is
  not built. **Its accent is the player's to choose** (the owner: free, so
  avatars differ a little until others are unlocked): the scarf, hat band
  and glove cuffs are drawn teal, hue 175-202, apart from the blue rim light
  and the felt, so `art-tools/avatar_parts/accent.py` recolours them by hue
  (teal, crimson, gold, violet, ivory, emerald; `accents.png`). At build
  time, bake a mask of those pixels per image and tint it at runtime, or
  bake one set per accent: online's design decides which. **Both are now
  built** for the finale (`stranger`, `death_player`), the Stranger with baked
  masks tinted at load; online decides which clips play, and when.

## Account linking leftovers (built 3 December 2026)

- **The Sign in with Apple button** is a plain black button in the game's
  type; App Review may ask for Apple's own button style (its logo and
  wording). Check the current Human Interface Guidelines before submitting.
- **The Steam build links only Steam.** Google or Apple there would need a
  sign-in through the system browser (Electron cannot keep a popup's
  sign-in safely); wait until someone asks.
- **"Not now" is one setting per copy of the game**, not per account: two
  accounts on one device (`?player=2` while testing) share it. Harmless for
  players, who have one account a device.
- ~~**Deleting the online account in Settings**~~ DONE (5 December 2026,
  `claude/delete-ask`): it asks twice in the game's own `ask()` panel, as the
  linking dialogs do; no browser `confirm()`/`prompt()` is left in the game.

## The finale's new format (the owner's call; the design doc has it)

- **DONE:** Pravuil, Death as a player and the Stranger are built; the Last
  Crossing is restaged (the Stranger left in the player's colour, Death right,
  Pravuil dealing); the entrance, the room, the bust and ending stage
  directions and the ending's first line reworded; Death introduces him
  ("Pravuil keeps the books. Someone has to witness this."). The ferryman stays
  out on the river.
- **Settled (5 December 2026, the owner): Pravuil never speaks.** The dealer's speech
  bubble stays unused at the finale; Death's lines show in his seat's bubble.
  **Settled (9 December 2026, the owner):** the ledger on the bench by the
  door is Death's own, as the ending text has it (Pravuil's book goes with
  him). Nothing changes.
- **Pravuil's rest head** keeps a faint grey edge along the hair inside the
  halo (`angel_parts/halo.py` clears the sheet's white disc); invisible at
  table size.

## Voices (the owner, 6 December 2026: "Make a note of it")

- **Five characters are quieter than the rest.** Medusa, Davy Jones, Merlin,
  Lancelot and Javert have every line and callout voiced, but not the plain
  words (`data/basic.json`: "Fold.", "I call."), apart from the few they
  already said word for word: their voices were retired (deleted on
  ElevenLabs to free a slot) before the plain words were written. Stand-in
  clones of their own clips worked for Washington, JFK, Leonidas and the
  Cyclops, then ElevenLabs asked to verify Medusa's (by reading aloud: not
  ours to do) and blocked the next ("may violate our Terms of Service"), so
  cloning stopped. The owner: leave them for now. The fix is a new designed
  voice for each and every one of their lines voiced again in it (about
  5,000 characters each): next month's credits, or a Pro plan.
- **Narration's voice was retired** for the stand-ins' slot (its 11 lines
  are voiced). A changed narration line needs a new narration voice.
- **The 29 voices held** are kept for new takes and for lines the dialogue
  edit pass changes. Before voicing anything for a retired character, say
  so: it waits on a new voice (art-tools/voice/README.md).

## Room and puppet leftovers (the last build)

- ~~**The Card Shark never blinks**~~ DONE (5 December 2026,
  `claude/card-shark-blink`): a blink made from its own head, the Grey's way
  (`card_shark_parts/eyes.py`: the lid half down and shut), every 2.4-5.8 s.
  Money Bags and Dr. Diamonds still have no eyes to blink.
- **Money Bags:** sheet C cell 2 (patting the bag) was cropped by its cell, so
  the coat's back is cut straight down at the left in the drawing itself; a
  redraw of that one pose, or a coat edge painted in. In bet, all in and the
  big win its coat's tails reach a little below the table line at the sides
  (frames are drawn over the table).
- **Dr. Diamonds' prompt doesn't match how he was built** (only matters if he
  is ever redrawn): he stays the crystal-headed doctor the owner kept, not the
  prompt's tailcoat (`art-tools/prompts/online_cast.py`). The Miser's and the
  Phantom's prompts match their builds.
- **The Stranger:** its big win (and, less, its bet and all in) keeps an arc of
  the drawn rail's brown below the table line, drawn over the table.

- **The Phoenix:** a sliver of the drawn rail by its near wing at rest; its
  knocked-out flame is cut straight a little below the table line; its open
  beak is clipped by the head's outline (it reads as a little open).
- **The Pyre's, the Last Crossing's and the Hall's pieces** (the nest, ash,
  dawn sky; the lamp, rain, boat, door): the Pyre's nest now smoulders (the
  sheet's three nests' fire only, cut by `room_web.py`'s `bright` with a blue
  ceiling, `keep_box` and `feather`, flickering over the backdrop's own nest).
  Tried and left: the whole altar pasted over the backdrop's (another angle,
  and its smoke cannot be cut from the white). The rest is unused, each
  pieces.json says why: the Last Crossing's window, door and boat pieces are
  drawn at other sizes and its lamp stands on the felt (drawn behind the
  table); the Hall of Doors has no pieces sheet. The rooms read without them.

## The table screen (from the owner's screenshots)

- **The Station's ceiling lens** (fixed in code, December 2026): the backdrop
  drew its socket at the very top of the picture, and a phone held sideways or
  a wide window cuts that off (`crop`), so the open lens never showed on the
  iPhone. The lens is now `hang` (pieces.json, room_web.py): where the ceiling
  is cut, it comes down to the top of what shows, over what is left of its
  socket. A redrawn plate with the socket lower would still be the cleaner
  fix, if the owner ever redraws the Station.
- **The Station's wall lamps** sit at 23% and 77% across (the prompt asked 27%
  and 73%), glowing just beside the end seats' heads. They read; nudge only if
  they distract.
- **The Grey's rest pose keeps two short stubs of the drawn rail's outline** by
  its near elbow and far wrist, lying on the felt, and a soft smear where the
  sheet's white was cut from between its arms and torso (just above the table
  line). Small at table size; tighten its forearm polygons if they show.
- **The Martian's tentacles lie behind its name plate** at seat 2 (it sits low:
  its sheets put the table line high). Fine in play; move the plate only if it
  hides a tell.
- **The AI's tells are the lens only**: nothing on the ceiling plays while it
  watches without a chair (its tells fire once it sits). The sheet's half and
  narrowed lens pieces are cut but unused; the "lights dim" tell dims the lens,
  not the room's lamps (the stage dims only loop pieces, and the Station has none).

- **A wide screen cuts off the player's own seat:** the plate at the left
  edge and the hole cards at the bottom (seen at the Pirate Cove). Not
  reproduced at 1280x720 through 2560x1080, 21:9 or a 915x412 phone; what
  was found and fixed is a wide PHONE (900 px or more across) opening the
  log beside the table, which took a third of the felt (now a drawer at any
  phone height). If it shows again, a screenshot with the window size.
- ~~**A bet's chip pile lands beside or over the board**~~ DONE: moved out
  toward its own side, never past its own plate (`clearUnder`, table.ts).
- ~~**Death's dealt cards fly over his own "DEATH deals" plate**~~ DONE: they
  leave from just under it.
- ~~**Tell and idle text overlaps the name plates.**~~ DONE: a two-line band
  under each plate, as wide as the neighbours' plates allow; the bet below it.
- ~~From CLAUDE.md's staged-table gaps~~ DONE: bubbles no longer overlap; one
  deal clip a hand (no card held up after the deal); a window narrower than
  16:9 carries the ceiling up into the dark; the top bar grows with the
  screen; Reduce motion shows every bubble. Left: Death's `thumb` frame is a
  card in his hand for a moment before the first flight.

## Game and words (other threads)

- ~~**Jekyll and Hyde take Frankenstein's Monster's seat at Transylvania**~~
  DONE (ENGINE_VERSION 13; CLAUDE.md has how). Settled as proposed: ranks
  only, the hand that beat him whoever played it, and only a LATER win (the
  knockout itself never counts). Jekyll's exit line that hinted at the
  return ("If a small man in my coat...") is cut: the return is a pure
  surprise with a secret mark, "The Other Half" (the owner, 5 December
  2026). Hyde's sheets drew him
  Jekyll's size (built at 0.88). Jekyll's B5 decoy drew one hairy hand
  (it gives the tell away a little; reroll if it shows in play). The rules
  as asked:
  - **One seat, two men, 50/50 per sitting:** each sitting deals either Dr.
    Jekyll or Mr. Hyde in seat 2 (seat 4 since ENGINE_VERSION 20). Pick it from the sitting's seed so a resume
    replays the same man (never from the live game RNG after the deal starts).
  - **The return is a trigger, not a timer:** once Dracula has arrived and
    Jekyll/Hyde has been knocked out, the OTHER one comes back into an empty
    chair when the player wins a pot holding the same two ranks as the hand
    that knocked him out (knocked out by pocket aces: win again with pocket
    aces). An Arrival like JFK's `onHumanWin`. Open questions for that thread:
    ranks only or suits too (ranks: "pocket aces" is a rank pair); and what
    counts when an AI, not the player, knocked him out (proposed: the same
    ranks either way, the hand that beat him).
  - Two character files (two dial sets: Jekyll tight and apologetic, Hyde
    reckless and aggressive, the design doc's runner-up), the Monster's
    dialogue replaced, an ENGINE_VERSION bump (a table's cast), a check script
    like `check:visitor` that forces the return.
- ~~**How the player gets called names**~~ DONE (the owner, December 2026):
  the player is "Stranger" at every tier, their banner keeps the name they
  signed, nobody says it, and a tier is announced only by its first line (no
  toast). The earned names are gone from data and code; `wh_p0_03` now reads
  "someone who has read about poker".
- ~~**Holmes's deerstalker as an earned skin**~~ DONE: the mark "The
  Deerstalker" (beat him heads up once he is already beaten), then he wears it
  (`LOOKS` in `web/puppet/cast.ts`; `npm run check:look`).
- **The human edit pass on the draft dialogue** (CLAUDE.md, owed before
  Phase 5).
- **Loki in an empty chair, while someone is due it** (the owner, with the
  empty-chair summon, ENGINE_VERSION 17): for now he does not appear at all
  while anyone is due a chair (a champion still to come, a triggered return);
  the owner liked that it keeps him rare. The idea for later, if it is worth
  it: he sits anyway, and the newcomer bumps him ("You're in my seat"; the
  Green Knight's return throwing him out), his chips changing hands. Asked
  again on 5 December 2026: not now, he stays rare (the owner).
- ~~**The six-seven scenes on a resume**~~ DONE (5 December 2026): a reload
  at the guest's question, or after a banishment before the player has acted
  again, plays the scene's lines again (`scene` in web/screens/table.ts).

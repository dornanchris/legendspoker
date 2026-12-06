# NEXT — what is left, in one place

The short list after the art build. Details live where each item points;
this file only gathers them. Strike an item through when it is done.

**Read PLAYTEST.md first** (October 2026): a full playthrough, what it fixed
(Death as a final boss, tells on a share of decisions, mouths that move) and a
ranked list of what to change next (talk gestures redrawn with the moving
head, voice "barks", stage directions acted out, repetition, sitting length,
the Phoenix).

## Words

1. ~~**Showdown puns for the rest of the tour.**~~ DONE (draft, like the
   rest): every speaking character has `win` / `lose`, `reraised`, hand
   lines where one fits, and `beat_` lines for their tablemates and the
   champions they meet again. For the edit pass: the Lancelot/Guinevere
   hints, Hyde's cane, the Pope's "Lucrezia ... goes through husbands",
   Dracula's "That makes twenty-four, Caesar".
2. **The human edit pass on the draft dialogue** (owed before Phase 5;
   CLAUDE.md "All content is draft", with the facts flagged to spot-check).
3. **How the player gets called names** (FIX-LATER.md, "Game and words"):
   the earned names by tier, and `wh_p0_03`, the one line that genders the
   player.
4. **The finale's open question** (FIX-LATER.md, "The finale's new format"):
   the ending keeps "the ledger on the bench by the door" as Death's own.
   Settled on 5 December 2026: Pravuil never speaks (the owner).
5. ~~**Jekyll's exit line**~~ DONE (the owner, 5 December 2026): the hint
   is cut; the return stays a pure surprise with a secret mark, "The Other
   Half".

## Game

6. ~~**Holmes's deerstalker as an earned look**~~ DONE: the mark "The
   Deerstalker" (beat him heads up once he is already beaten); then he wears
   it at every table. The owner may want a different rule for "unlocked"
   (here: beaten before the sitting began).
7. ~~**The staged table's gaps**~~ DONE: overlapping bubbles, the deal clip,
   the top bar, tells over the plates, bets on the board, the narrow
   window's dark band. Left: "a wide screen cuts off the player's seat" was
   not reproduced (FIX-LATER.md says what was tried).
8. ~~**"Reduce motion" hides the older speech bubbles**~~ DONE: every bubble
   is up on a timer as well as its animation.
8a. **A bonus mark for an open table played heads up** (the owner: "this
   will be a bonus achievement later"). Open tables now let the player pick
   one to four opponents (web/screens/open.ts); the mark and its condition
   (data/marks.json, src/marks.ts) are owed.

## Art

9. **Unwanted colours, cast-wide** (FIX-LATER.md): the Green Knight and
   Lancelot are cleaned. The cast-wide `paper_flecks.py --dry` was run and
   looked at: it would paint over drawn highlights (gloss, chainmail, chip
   inserts, grey skin), so it was NOT applied; FIX-LATER.md lists what it
   gets wrong and the two real cases found. Small leftovers per puppet are
   listed there too (holly paper, rail stubs, the Phoenix's rail sliver,
   Pravuil's halo edge, the Grey's rail stubs).
10. **The unused room pieces**: the Pyre's nest now smoulders (its embers);
    the rest of the Pyre's, the Last Crossing's and the Hall's pieces stay
    unused (FIX-LATER.md says why: other sizes and angles, smoke on white).
11. **IK arms** for anyone past Washington, each from a rigging-parts sheet,
    only where a drawn pose will not do (the owner: more drawn poses, less
    rigging).

## Online (when it is designed)

12. **Death and the Stranger as online avatars**: both puppets are built for
    the finale; online decides which clips play (rule 3: cosmetic loops only,
    zero correlation with the cards).

## Platform: Phase 4

13. **Capacitor + a real device** (Android first: the dev machine is
    Windows). Decide whether Vite/React still earn their place. The exit test
    is the owner's: the game on a phone in landscape with one sound on a
    button press, the safe areas and the audio unlock checked on hardware.

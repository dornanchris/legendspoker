# The Phantom of the Opera

The Steam launch bonus figure (`server/src/catalog.ts`: `steam_bonus`, worn on
the Steam build only; who gets it waits on `PHANTOM_WINDOW`, ONLINE-PLAN.md open
decision 5): an online avatar, never at the campaign's tables. Leroux's Phantom
(1910, public domain), in the look the owner chose from ChatGPT's first character
sheet: an ivory full-face mask (not the musical's half mask) with amber eyes, long
dark wavy hair, a flat-crowned wide-brimmed black hat, a black cloak lined in red
with a gold chain between two clasps, a black frock coat, a pale gold brocade
waistcoat, a white cravat and white gloves, no ring. Sheets in `sources/` from
`POSES.md` (the owner's four images): the character sheet, poses A (actions), B
(beats) and C (cosmetic loops). Puppet `phantom` (`web/art/phantom/`,
`#/puppet/phantom`, 19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/phantom_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/phantom_parts phantom 215
    python3 art-tools/build/rig_from_spec.py art-tools/phantom_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/phantom_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py phantom
    python3 art-tools/phantom_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py phantom
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did; sheet C's six
  loops are its `fidgets`. `avatar` in anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (the hat, the
  mask, the hair, cut above the collar); the mask never moves, so it nods to
  talk. The character sheet's heads, hat and mask pieces are unused. **No
  accent.**
- **The Stranger's rig, measured again** (table line 386, the drawn rail's top).
- **Placement.** The felt's corners sit identically in every cell, so x is the
  table's for the leans (all in, the big win, the crushing loss, heads up) and
  where the torso match and the cape's two gold clasps agree for the rest. y is
  the felt's top, or the torso match where that is lower.
- **Filters:** the Stranger's, without `rail_holes` (it took the coat's dark red
  near the line) and with `no_wood` for `wood_rows_only` (the cape's red is the
  wood's colour, and the wood test bit it at the line). `"line_warm": "any"`
  (added to pose_rig.py for him): nothing he wears below the line is warm (cream
  gloves, black sleeves), so there everything clearly warmer than green goes,
  the drawn rail and the cape's red hem with it, and the dark-outline rule takes
  the black coat that hung past the line: only gloves, cuffs and a little
  sleeve stay.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's courtly bow), heads_up, talk, win_small (a nod), and the loops cloak,
mask, conduct, cravat, bow, glance (fidgets, each held 2.5 s).

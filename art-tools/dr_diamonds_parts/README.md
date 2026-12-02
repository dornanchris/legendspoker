# Dr. Diamonds

A Fortune skin (1,000,000 chips; `server/src/catalog.ts`): an online avatar,
never at the campaign's tables. As drawn (the owner's four images): a cut-diamond
head with glowing eyes and a doctor's head mirror, a pale doctor's coat, a
stethoscope, a dark tie and waistcoat, a diamond lapel pin, crystal hands.
(POSES.md asked for a tailcoat and a white bow tie; the generator drew a
doctor, the same in all four sheets, and the owner kept him as drawn, 1
December.) Sheets in
`sources/`: the character sheet, poses A (actions), B (beats), C (cosmetic
loops). Puppet `dr_diamonds` (`web/art/dr_diamonds/`, `#/puppet/dr_diamonds`,
19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/dr_diamonds_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/dr_diamonds_parts dr_diamonds 180
    python3 art-tools/build/rig_from_spec.py art-tools/dr_diamonds_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/dr_diamonds_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py dr_diamonds
    python3 art-tools/dr_diamonds_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py dr_diamonds
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did; sheet C's six
  loops are its `fidgets`. `avatar` in anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (the diamond and
  the head mirror, down to the chin's point). The character sheet draws eye and
  chin pieces; they are unused (a crystal that does not move; it talks with a
  nod). **No accent:** fixed colours.
- **The Stranger's rig, measured again** (table line 383; Money Bags' way).
- **Placement:** every cell's felt panel is in the same place, and the torso
  match was led astray by the stethoscope (it moves from pose to pose), so x is
  the felt corner's and y the drawn felt's top edge: every frame's coat reaches
  the table line.
- **Filters:** the Stranger's, plus `keep_white` over the head's zone and
  `white_ring` (added to pose_rig.py for this kit): the glowing eyes and the
  crystal's highlight facets are the paper's white, and the trapped-paper rule
  took them; with `white_ring` only white ringed by the dark outline is paper.
  Every frame keeps its `biggest` piece (dashes of the drawn rail's outline lay
  loose below the line).
- **Quirks in the drawings:** sheet A cells 3 and 6 have white motion strokes
  on the felt (gone with the felt). Little of the drawn rail's dark brown stays
  as a shadow under a hand here and there.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's lean back), heads_up, talk, win_small (a nod), and the loops facets,
pin, tie, flex, cuff, settle (fidgets, each held 2.5 s).

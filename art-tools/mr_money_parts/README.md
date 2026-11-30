# Mr. Money

A Fortune skin (500,000 chips; `server/src/catalog.ts`): an online avatar,
never at the campaign's tables. A dapper gentleman in a green suit and bowler
printed with banknotes, a gold monocle on a chain, a waxed moustache, a gold
watch chain, orange skin. Sheets in `sources/` from `POSES.md` (the owner's
images): the character sheet, poses A (actions) and B (beats). **Sheet C (the
cosmetic loops) is not drawn yet** (OWNER-TODO). Puppet `mr_money`
(`web/art/mr_money/`, `#/puppet/mr_money`, 14 clips for now).

    python3 art-tools/build/pose_boxes.py art-tools/mr_money_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/mr_money_parts mr_money 200
    python3 art-tools/build/rig_from_spec.py art-tools/mr_money_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/mr_money_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py mr_money
    python3 art-tools/mr_money_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py mr_money
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **When sheet C arrives:** save it as `sources/poses_c.png`, run pose_boxes
  (it keeps no regs: copy A's and B's back from git), place C1-C6 (below), add
  them to rig_spec.json's `frames` and `what` (the loops: polish the monocle,
  smooth the moustache, the bow tie, the pocket watch, a cuff, a glance), point
  `lost_pot` at one of them, and in clips.py replace the two stand-ins with
  `frame(...)` clips and the six loops as `fidgets`.
- **Stand-ins until then:** `lost_pot` is a sigh (the head dips) and the one
  fidget, `look`, a glance up, both from the rest pose's own head.
- **No tells (rule 3):** it acts out only what the player did. `avatar` in
  anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (the bowler, the
  monocle, the moustache, cut above the collar); it nods to talk. The character
  sheet's eye, mouth and monocle pieces are front-on, unused. **No accent.**
- **The Stranger's rig, measured again** (table line 382, the drawn rail's top).
- **Placement.** The felt reaches both sides of every cell, so it gives no x.
  Upright poses: x where the torso match, the shirt front and the first vest
  button agree (within 3 px). The leans (bet, all in, heads up) keep the lean
  the drawing has: x from the table, which sits identically in every cell
  (the torso match cancels the lean). y is the felt's top or the torso match,
  whichever is lower, then moved so the waistcoat reaches the line: four cells
  draw a taller rail, so placed by the felt their coat stopped 11-16 px short.
- **Filters:** his suit is green (27% of it passes the plain felt test), so
  `"felt_green": 40`. His skin is orange like the rail, but bluer: `"rail_blue":
  22` (shaded skin reaches 31, the rail stays under 12). `line_warm` with that
  blue limit clears the drawn rail below the line and keeps his hands; it also
  drops the felt's dark green shadow there (added to pose_rig.py for him). The
  usual rail filters (`drop_rail`, `rail_holes`) took the shaded halves of the
  watch chain's beads, which are the rail's orange, so they are off. `no_wood`.
- **Cut by hand** (`except`): in the all in, the rail's outline beside the near
  hand and the back of his coat hanging past the line.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, heads_up,
talk, win_small (a nod), and the stand-ins lost_pot and look.

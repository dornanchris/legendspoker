# The Gold Gentleman

A Fortune skin (2,500,000 chips; `server/src/catalog.ts`): an online avatar,
never at the campaign's tables. An old gentleman all in gold, top hat to
gloves: white hair and moustache, pince-nez, a ruby at his cravat. Sheets in
`sources/` from `POSES.md` (the owner's images): poses A (actions), B (beats)
and C (cosmetic loops; the character sheet is not in, and the build doesn't
need it). Puppet `gold_gentleman` (`web/art/gold_gentleman/`,
`#/puppet/gold_gentleman`, 19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/gold_gentleman_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/gold_gentleman_parts gold_gentleman 210
    python3 art-tools/build/rig_from_spec.py art-tools/gold_gentleman_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/gold_gentleman_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py gold_gentleman
    python3 art-tools/gold_gentleman_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py gold_gentleman
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did; sheet C's six
  loops are its `fidgets`. `avatar` in anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (the top hat, the
  hair, the moustache, cut above the collar); it nods to talk. **No accent.**
- **The Stranger's rig, measured again** (table line 386, the drawn rail's top).
- **Placement.** x from the ruby brooch (the only red on him) where it agrees
  with the torso match; the all in from the table (it leans). y so that each
  coat meets the line: these drawings hang the coat 8-17 px past their own
  drawn rail, so placed by the felt it lay over the table. Sheet C (the
  owner's second drawing of it, 1 December; the first drew the table about 20
  px lower against him) is placed by the ruby, which here agrees with the felt
  within a few px, so the loops' heads sit where the rest pose's is.
- **Filters:** everything on him is gold, and the shading of his coat and
  gloves passes the rail's red test. `line_warm: "rail"` (added to pose_rig.py
  for him) takes, below the line, only what passes the rail's own test with
  blue under 10 (`rail_blue`; the rail is (186, 84, 0)); the glove shading it
  takes too is enclosed by the glove and comes back with hole-filling (frames,
  and now arm assets). The usual rail filters are off (they took his coat's
  shading near the line). `no_wood`.
- **Cut by hand** (`except`): a stub of the drawn rail's left end, a little
  bluer than the limit, stuck to the back of his coat in most frames. Sheet C's
  coat overhangs its drawn rail as sheets A and B do, and its rail is a little
  bluer than the limit, so each C frame has a polygon under the table line that
  takes everything but the resting gloves and cuffs.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's lean back), heads_up, talk, win_small (a nod), and the loops
moustache, pince_nez, ruby, lapel, tip, settle (fidgets, each held 2.5 s).

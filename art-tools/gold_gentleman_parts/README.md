# The Gold Gentleman

A Fortune skin (2,500,000 chips; `server/src/catalog.ts`): an online avatar,
never at the campaign's tables. An old gentleman all in gold, top hat to
gloves: white hair and moustache, pince-nez, a ruby at his cravat. Sheets in
`sources/` from `POSES.md` (the owner's images): poses A (actions) and B
(beats). **Sheet C (the cosmetic loops) and the character sheet are not in
yet** (OWNER-TODO; the build doesn't need the character sheet). Puppet
`gold_gentleman` (`web/art/gold_gentleman/`, `#/puppet/gold_gentleman`, 14
clips for now).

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

- **When sheet C arrives:** as Mr. Money's README says (save it as
  `sources/poses_c.png`, place C1-C6, add them to `frames` and `what`, point
  `lost_pot` at one, swap the stand-ins in clips.py for `frame(...)` clips and
  the six loops as `fidgets`). His loops: the moustache twirl, the pince-nez,
  the ruby pin, the gold lapel, the hat tip, leaning back.
- **Stand-ins until then:** `lost_pot` is a sigh (the head dips) and the one
  fidget, `look`, a glance up, both from the rest pose's own head.
- **No tells (rule 3).** `avatar` in anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (the top hat, the
  hair, the moustache, cut above the collar); it nods to talk. **No accent.**
- **The Stranger's rig, measured again** (table line 386, the drawn rail's top).
- **Placement.** x from the ruby brooch (the only red on him) where it agrees
  with the torso match; the all in from the table (it leans). y so that each
  coat meets the line: these drawings hang the coat 8-17 px past their own
  drawn rail, so placed by the felt it lay over the table.
- **Filters:** everything on him is gold, and the shading of his coat and
  gloves passes the rail's red test. `line_warm: "rail"` (added to pose_rig.py
  for him) takes, below the line, only what passes the rail's own test with
  blue under 10 (`rail_blue`; the rail is (186, 84, 0)); the glove shading it
  takes too is enclosed by the glove and comes back with hole-filling (frames,
  and now arm assets). The usual rail filters are off (they took his coat's
  shading near the line). `no_wood`.
- **Cut by hand** (`except`): a stub of the drawn rail's left end, a little
  bluer than the limit, stuck to the back of his coat in eight frames.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, heads_up,
talk, win_small (a nod), and the stand-ins lost_pot and look.

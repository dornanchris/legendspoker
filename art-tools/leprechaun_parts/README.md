# The Leprechaun

A Steam figure (`server/src/catalog.ts`: owned with the Steam game, worn on the
Steam build only): an online avatar, never at the campaign's tables. An old
leprechaun: a dark green coat with brass buttons, a cocked hat with a shamrock,
a white beard and pointed ears, a red waistcoat and a leather apron. Sheets in
`sources/` from `POSES.md` (the owner's four images): the character sheet, poses
A (actions), B (beats) and C (cosmetic loops). Puppet `leprechaun`
(`web/art/leprechaun/`, `#/puppet/leprechaun`, 19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/leprechaun_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/leprechaun_parts leprechaun 245
    python3 art-tools/build/rig_from_spec.py art-tools/leprechaun_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/leprechaun_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py leprechaun
    python3 art-tools/leprechaun_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py leprechaun
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did; sheet C's six
  loops are its `fidgets`. `avatar` in anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (the hat, the ear,
  the beard down to its point, cut at 240); it nods to talk. **No accent.**
- **The Stranger's rig, measured again** (table line 337, the drawn rail's top;
  his cells are shorter than the others', starting lower on the sheet).
- **Placement.** Sheet B is drawn about 6% bigger (scale 1.06; B1, B2 and B6
  agree on it with low error). Upright poses by the torso match, the leans
  (bet, all in, heads up) by the table, which keeps the lean the drawing has.
  The big win is placed by the table too: he is drawn hunched with glee, his
  head down at the rest pose's chin and the hat popping off above, where it sat.
  Its flying hat and motion strokes are kept by a `marks` polygon, and this kit's
  `frame_margin` is 100 so the hat fits. Every coat meets the line.
- **Filters:** `"felt_green": 40` (his coat is dark green), `no_wood`. Below the
  line only hands and forearms should show, but his shaded skin, (148, 82, 47),
  is as orange and as low in blue as the drawn rail's pale highlight. So
  `"line_warm": "skin"` (added to pose_rig.py for him): below the line warm
  colour with blue under 100 goes unless it lies within 8 px of lit skin (red
  over 228, blue over 85; the rail's highlight is darker), and it is applied
  again after hole-filling, which had put back the rail its outline enclosed.
- **Cut by hand** (`except`): bits of the rail's far end beside the near sleeve,
  drops of the apron under the coat, and in frames with no hand on the felt (the
  big win, the crushing loss, the beard, the apron) everything below the line on
  the free side.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's beard stroke, considering), heads_up, talk, win_small (a nod), and
the loops hat_tip, beard, button, nose, apron, glance (fidgets, each held 2.5 s).

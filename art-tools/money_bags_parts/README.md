# Money Bags

The first Fortune skin (250,000 chips; `server/src/catalog.ts`): an online
avatar, never at the campaign's tables. The Stranger's silhouette made rich:
a money-green hat with a gold dollar buckle, a money-green coat lined with
invented banknotes, a gold scarf, dark green gloves, a money bag at the belt,
and under the brim a shadow with two gold glints. Sheets in `sources/` from
`POSES.md` (the owner's four images, in the order they were made): the
character sheet, poses A (actions), B (beats) and C (cosmetic loops). Puppet
`money_bags` (`web/art/money_bags/`, `#/puppet/money_bags`, 19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/money_bags_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/money_bags_parts money_bags 210
    python3 art-tools/build/rig_from_spec.py art-tools/money_bags_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/money_bags_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py money_bags
    python3 art-tools/money_bags_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py money_bags
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did (their actions,
  the win and loss beats); sheet C's six loops are its `fidgets`. `avatar` in
  anim.json: no character file, no cues (check:data and the audit know).
- **No face:** the master is the rest pose's own hat and shadow, no face
  layers; it never blinks, and it talks with a nod (the Stranger's way).
- **No accent:** its colours are fixed, so no masks (the Stranger's teal is the
  player's colour; this skin is the player's choice instead).
- **The Stranger's rig, measured again.** Drawn over the Stranger's poses, but
  not exactly: a little bigger, its rail lower (table line 378, the Stranger's
  360). The arms, head polygon and neck are this drawing's own (rig_spec.json).
- **Placement.** x from the gold trim (lapels, scarf, buttons) matched against
  the rest pose's at scale 1.0; the money bag moves from pose to pose, so the
  plain torso match was thrown off by it. y from the drawn felt's top edge,
  never higher than the torso match put it: sheets B and C draw the figure
  higher against its table, and placed by the torso alone seven frames stopped
  12-40 px short of the table line (the room showed under the coat, and the
  drawn rail above the line escaped the rail filters). Now every frame's coat
  reaches the line. All in keeps its felt corner placement (its coat reaches
  well past the line).
- **The felt:** the coat's dark green passes the plain felt test, and sheet C's
  felt is yellower than A's and B's, so `"felt_green": 50` (felt only where
  green is 50 over red; added to pose_rig.py for this kit). `no_wood` (no chair;
  the bag's `$` and the belt buckle are the wood's brown) and no `rail_holes`
  (it ran after the hole fill and bit the bag's shading out). Two crumbs of the
  drawn rail past the far cuff are cut by hand (`except` on fold and bet).
- **Quirks in the drawings:** sheet A cells 3 and 6 have white motion strokes on
  the felt (gone with the felt: `felt_lines`). The bag sits in different places
  from pose to pose (fine for whole-figure frames). Sheet B cell 2 (show) has
  the bag behind the open palm. **Sheet C cell 2 (pat the bag) was cropped by
  its cell:** the coat's back is cut straight down at the left in the drawing
  itself (FIX-LATER.md). In bet, all in and the big win the coat's tails reach
  a little below the table line at the sides, as the Stranger's do.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's lean back), heads_up, talk, win_small (a nod), and the loops tip,
pat_bag, scarf, settle, cuff, glance (fidgets, each held 2.5 s).

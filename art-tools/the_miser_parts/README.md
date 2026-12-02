# The Miser

The top Fortune skin (5,000,000 chips; `server/src/catalog.ts`): an online
avatar, never at the campaign's tables. A full dragon (the owner's redesign,
1 December; the half dragon was dropped): olive scales, long curved horns, a
grey beard, yellow eyes, a patched brown coat and grey scarf over a gold-scaled
waistcoat, a ring of old keys on a cord, scaled fingerless gloves with the claws
out. Sheets in `sources/` (the owner's four images): the character sheet, poses
A (actions), B (beats) and C (cosmetic loops). `POSES.md` and
`poses_spec.json` still describe the old half dragon until the main checkout's
prompt generator is rewritten. Puppet `the_miser` (`web/art/the_miser/`,
`#/puppet/the_miser`, 19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/the_miser_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/the_miser_parts the_miser 250
    python3 art-tools/build/rig_from_spec.py art-tools/the_miser_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/the_miser_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py the_miser
    python3 art-tools/the_miser_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py the_miser
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did; sheet C's six
  loops are its `fidgets`, named for what is drawn: steepled claws, counting on
  his claws, a curl of smoke, dangling the keys, brooding, a sneer. `avatar` in
  anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (horns, snout,
  beard, cut above the scarf); it nods to talk. **No accent.**
- **The Stranger's rig, measured again** (table line 382, the drawn rail's top).
- **Placement.** Upright poses by the torso match where the gold waistcoat
  agrees; the leans and five doubtful poses (all in, the big win, two loops and
  the brood) by the table, whose felt sits the same in every cell.
- **Filters:** his coat is the rail's brown and his claws a pale tan, so
  `"line_warm": "red"` (added to pose_rig.py for him): below the line only the
  rail's red-orange goes (red at least 1.5 times green; his lit claws are
  (131, 107, 66), the rail (217, 128, 46)). `no_wood`. The big win's and the
  smoke loop's smoke puffs are kept by `marks` polygons.
- **Cut by hand** (`except`): bits of the drawn rail's outline beside the
  hands, and in frames with no hand on the felt (the big win, steepled, counting)
  everything below the line.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's brood), heads_up, talk, win_small (a nod), and the loops steeple,
count, smoke, keys, brood, sneer (fidgets, each held 2.5 s).

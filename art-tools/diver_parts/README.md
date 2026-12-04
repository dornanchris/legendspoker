# The Diver

The beta testers' figure (`server/src/catalog.ts`: `beta_tester`, source
`beta`, unlisted; granted by `server/src/beta.ts`, never sold): an online
avatar, never at the campaign's tables. A Victorian deep-sea diver in the 1840s
standard dress: a round copper helmet with brass fittings, a dark front window
with two small lights in it and no face (a likeness of no one), a canvas suit
with brown straps, dark rubber cuffs, bare hands, the air hose over his
shoulder. Sheets in `sources/` from `POSES.md` (the owner's four images, 3
December 2026): the character sheet, poses A (actions), B (beats) and C
(cosmetic loops). Puppet `diver` (`web/art/diver/`, `#/puppet/diver`, 19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/diver_parts
    python3 art-tools/build/corner_regs.py art-tools/diver_parts --green
    python3 art-tools/build/own_master.py art-tools/diver_parts diver 215
    python3 art-tools/build/rig_from_spec.py art-tools/diver_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/diver_parts/pose_rig.json
    python3 art-tools/build/paper_flecks.py diver
    python3 art-tools/build/frames_sheet.py diver
    python3 art-tools/diver_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py diver
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did; sheet C's six
  loops are its `fidgets`. `avatar` in anim.json: no character file, no cues.
- **No face layers:** the master is the rest pose's own head (the helmet and
  its fittings, cut above the corselet); the window never changes, so it nods
  to talk, as the Green Knight's helm does. The character sheet's helmets and
  window pieces are unused. **No accent.**
- **The Stranger's rig, measured again** (table line 378, the drawn rail's
  top). Placement by the felt's bottom-left corner (`corner_regs.py --green`:
  the sheets' felt is plain green).
- **Filters:** the Phantom's, but `"line_warm": "red"` with `"rail_blue": 46`:
  his bare hands are nearly the rail's orange, and only blue tells them apart
  (skin at least 48, the rail at most 44).
- **The paper inside the hose loop:** the rest pose encloses the sheet's white
  between the hose and the helmet. `"body_white": 200` (added to pose_rig.py
  for him) makes it see-through in the body, as frames already do;
  `"trapped_min": 80` keeps the window's white highlights (about 55 px) in the
  frames, and the master keeps its own (`keep_white`, with `drop_white` over
  the hose loop). The bet pose's scrap of paper between strap and sleeve is
  filled (`inpaint`), and `paper_flecks.py` takes the flecks round the loop.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's knock on the helmet), heads_up, talk, win_small (a nod), and the
loops wipe, valve, knock, wingnut, hose, glance (fidgets, each held 2.5 s).

# The Card Shark

A Steam figure (`server/src/catalog.ts`: owned with the Steam game, worn on the
Steam build only): an online avatar, never at the campaign's tables. A grey-blue
shark gambler, a cardsharp of the old riverboats: a green eyeshade, a cream
shirt with red sleeve garters, a striped waistcoat, a red tie. Sheets in
`sources/` from `POSES.md` (the owner's four images): the character sheet, poses
A (actions), B (beats) and C (cosmetic loops). Puppet `card_shark`
(`web/art/card_shark/`, `#/puppet/card_shark`, 19 clips).

    python3 art-tools/build/pose_boxes.py art-tools/card_shark_parts
    (poses_found.json's regs are set by hand: see below)
    python3 art-tools/build/own_master.py art-tools/card_shark_parts card_shark 205
    python3 art-tools/card_shark_parts/eyes.py
    python3 art-tools/build/rig_from_spec.py art-tools/card_shark_parts/rig_spec.json
    python3 art-tools/pose_rig.py art-tools/card_shark_parts/pose_rig.json
    python3 art-tools/build/frames_sheet.py card_shark
    python3 art-tools/card_shark_parts/clips.py
    python3 art-tools/build/win_small.py; python3 art-tools/build/fallback_clips.py
    python3 art-tools/build/tell_hold.py; python3 art-tools/build/life.py
    python3 art-tools/web_half.py card_shark
    (portrait.webp: art-tools/build/portraits.py's recipe, run for this puppet)

- **No tells (rule 3):** it acts out only what the player did; sheet C's six
  loops are its `fidgets`. `avatar` in anim.json: no character file, no cues.
- **A blink, and no other face layers:** the master is the rest pose's own
  head (the shark's head, the eyeshade and the fin behind it, cut above the
  collar); it nods to talk. The character sheet draws eye pieces, unused: they
  are front-on, and the head is three-quarter. So `eyes.py` makes the blink
  from the master itself, the Grey's way: the black ball painted out with the
  skin round it (the shaded skin above the lid's line, the cheek below), the
  lid's edge a dark line; shut, it runs corner to corner and joins the two
  lash strokes the drawing already has. 41 half down, 42 shut; blinks at
  JFK's and Loki's pace (`clips.py`). **No accent:** fixed colours.
- **The Stranger's rig, measured again** (table line 362, the drawn rail's top).
- **Placement.** The felt reaches both sides of every cell, so it gives no x.
  x is the agreement of a torso match, the tie knot's centre and a tie-and-vest
  match (the vest's stripes alone alias by one stripe). y is the torso match,
  or the felt's top where that puts the figure lower (Money Bags' rule: the
  coat reaches the line). Sheet C draws its table 11-19 px lower against the
  figure, so placed by the torso its waistcoat hangs past the line; placed by
  the felt the shark would jump up for every fidget. It is placed by the torso,
  and `line_warm` cuts what hangs below the line.
- **`line_warm`** (added to pose_rig.py for this kit): frames are drawn over the
  table, so below the table line only forearms and hands should stay. Below the
  line, warm brown and orange go (the drawn rail, and the waistcoat the table
  hides), and the dark there that outlines no sleeve or hand (the rail's
  outline, the stripes' darkest). The rest arms get the same. It replaces the
  rail filters the other figures use: the waistcoat's stripes are the rail's
  colours, so `drop_rail` bit holes in it, `rail_holes` ate its lower 30 px and
  the wood test took its dark stripes.
- **The felt:** the eyeshade's green passes the plain felt test, so
  `"felt_green": 50`. `no_wood` (no chair). No `keep_white`: the teeth are
  cream, not the paper's white, and the eye's highlight is too small to be
  taken for trapped paper.
- **Cut by hand** (`except`): an arc of the rail's outline beside the near hand
  in the all in, a crumb of rail under the talk frame's near sleeve, and a strip
  of the waistcoat's edge with its rim light hanging under the big win.
- **Quirks in the drawings:** sheet A cells 3 and 6 have white motion strokes
  on the felt (gone with the felt). Sheet C cell 5 (rolls his shoulders) has
  motion marks at the shoulders, dropped as thin lines.

Clips: peek, check, call, bet, fold, all_in, show, win_big, lose_big, lost_pot
(sheet C's shrug), heads_up, talk, win_small (a nod), and the loops visor,
garter, tie, grin, shoulders, glance (fidgets, each held 2.5 s).
